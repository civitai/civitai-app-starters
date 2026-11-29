import type { ViewerInfo } from '../core/handshake.js';
import { ApiError, type Http } from '../http/index.js';
import type { Scope } from '../session/index.js';
import {
  createDocumentStorage,
  parentOfKey,
  StorageError,
  type DocumentStorage,
  type ExtendedCollection,
  type StorageCollection,
} from './index.js';
import { createModerationClient, REPORTS_PATH, type ModerationClient } from './moderation.js';

/**
 * The document store for a DEV-TUNNEL PREVIEW: the host marked the frame
 * `storageMode: 'local-preview'` (a preview has no server-side storage namespace,
 * by design), so `app.storage.collection(name)` is served by an in-memory store
 * in this tab instead of `/api/v1/blocks/storage/…`.
 *
 * That store is `createFakeStorage` — the real client over a seam that enforces
 * the server's rules — loaded with a dynamic `import()`, so it is a separate
 * chunk that an app outside a preview never downloads. It never receives the
 * site HTTP client, so no request can reach a real route by construction.
 *
 * The collections come from the app's LOCAL manifest, the one being previewed,
 * never from the server. With none available, every call fails with a local
 * error instead of falling through to the real routes or to a permissive store.
 */

/**
 * Where `@civitai/app-sdk/vite` puts the local manifest's `scopes` and `storage`
 * in a DEV SERVER page (never in a build). Spelled again, on purpose, in
 * `packages/civitai-app-sdk/src/vite/index.ts`; the two copies are pinned equal by
 * `tests/guards/local-preview-manifest-global.test.mjs`.
 */
export const LOCAL_PREVIEW_MANIFEST_GLOBAL = '__CIVITAI_LOCAL_PREVIEW_MANIFEST__';

/**
 * The scopes the local document store serves: the two the server's document
 * store checks (`fake.ts` enforces the same pair). A preview token never
 * carries them and no grant can add them, so `requestGrants` treats them as
 * held in a local preview instead of asking the host.
 */
export const LOCAL_PREVIEW_STORAGE_SCOPES: ReadonlySet<Scope> = new Set<Scope>([
  'apps:storage',
  'apps:storage:publish',
]);

/** What a local preview reads from the manifest: the scopes it declares and its `storage` block. */
export interface LocalPreviewManifest {
  scopes?: readonly string[];
  storage?: unknown;
}

/** The manifest the dev server injected, if any. */
export function readInjectedManifest(): LocalPreviewManifest | undefined {
  const value = (globalThis as Record<string, unknown>)[LOCAL_PREVIEW_MANIFEST_GLOBAL];
  return value != null && typeof value === 'object' && !Array.isArray(value)
    ? (value as LocalPreviewManifest)
    : undefined;
}

const NO_MANIFEST =
  "local preview storage: the host marked this frame `storageMode: 'local-preview'` (a dev-tunnel preview, " +
  'which has no server-side storage), and no block.manifest.json reached @civitai/sdk to say which ' +
  'collections exist. Add `blockManifestPlugin()` from `@civitai/app-sdk/vite` to vite.config and run the ' +
  'Vite dev server, with the @civitai/app-sdk release that includes the local-preview manifest injection or ' +
  'later — the plugin does not inject it before that release, and a `^0.x` range never moves to a newer ' +
  'minor, so raise the pin by hand. Nothing was sent to the server.';

/**
 * The status of every local error (`local_preview_no_manifest`,
 * `local_preview_invalid_manifest`, `local_preview_unavailable`). A missing or
 * unservable manifest is a SETUP mistake that no wait fixes, so it must not be a status `isTransient`
 * (`src/http/retry.ts`) reads as retryable — that is every 5xx and 429. 404 is
 * the status the server gives the nearest case it has, `collection_not_declared`:
 * with no usable manifest, no collection is declared. `get` still rejects (it
 * reads only the code `not_found` as "no document"), and the `code` tells them
 * apart. A store that failed to load is not retried either: a reload is the fix,
 * and the message says so.
 */
export const LOCAL_PREVIEW_ERROR_STATUS = 404;

/** A preview's document store and the report API over the same in-memory store. */
export interface LocalPreviewStorage {
  storage: DocumentStorage;
  moderation: ModerationClient;
}

/**
 * Builds the preview's document store, and `app.moderation` over the same store: a report in a
 * preview files against the tab's documents and is never sent. Never throws: a missing or
 * unusable manifest, or a local store that fails to load, yields a store whose every call
 * rejects, so storage cannot stop the rest of the app from starting.
 */
export async function createLocalPreviewStorage(
  manifest: LocalPreviewManifest | undefined,
  viewer: ViewerInfo | null,
): Promise<LocalPreviewStorage> {
  if (manifest === undefined) return refusingStorage('local_preview_no_manifest', NO_MANIFEST);
  let createFakeStorage: typeof import('./fake.js').createFakeStorage;
  try {
    ({ createFakeStorage } = await import('./fake.js'));
  } catch (error) {
    return refusingStorage(
      'local_preview_unavailable',
      `local preview storage: the local store could not be loaded — ${(error as Error)?.message ?? String(error)}. ` +
        'Reload the preview. Nothing was sent to the server.',
    );
  }
  // MODEL-VERSION OWNERSHIP IS NOT CHECKED LOCALLY. The server checks a write's
  // `ownedModelVersions` fields against the model versions the writer really
  // owns; the local store knows of none, and would refuse every such write the
  // server accepts. So every well-formed id a write carries is added to the
  // viewer's `modelVersions` — the fake's own seam, read per call — before the
  // write reaches it. Malformed values are still refused, as the server refuses them.
  const owned: number[] = [];
  const localViewer =
    viewer === null
      ? null
      : {
          username: viewer.username ?? `user-${viewer.id}`,
          get modelVersions(): readonly number[] {
            return owned;
          },
        };
  try {
    const fake = createFakeStorage({
      manifest: { scopes: manifest.scopes, storage: manifest.storage },
      // Latched at init, like the mode: a sign-in remounts the frame.
      viewer: localViewer,
      // A preview is a development namespace: on the server its viewer-keyed collections are
      // always open, and the fake's defaults (open, keys derivable) already say so. The report
      // API is served, so the app's report path runs in the tab; on civitai.com it is per-app.
      reports: true,
      // Extensions ON, so an author previews the merge path: `extended()` passes its info gate,
      // and its base read is then refused `import_dev_token` like every import in a preview. A
      // collection declaring `extends` is served as plain private storage whatever this says.
      extensions: true,
    });
    const http: Http = (method, path, opts) => {
      // An import travels in the query on a storage route, and in the BODY of a report.
      const from = opts?.query?.from ?? (path === REPORTS_PATH ? bodyFrom(opts?.body) : undefined);
      if (from !== undefined && from !== null) return Promise.reject(importRefusal(String(from)));
      collectIds(opts?.body, owned);
      return fake.http(method, path, opts);
    };
    return { storage: createDocumentStorage(http), moderation: createModerationClient(http) };
  } catch (error) {
    return refusingStorage(
      'local_preview_invalid_manifest',
      `local preview storage: block.manifest.json declares storage the local preview store cannot serve — ` +
        `${(error as Error).message}. Nothing was sent to the server.`,
    );
  }
}

/**
 * A call through an import (`collection(name, { from })`) in a preview. The local store has
 * no other apps, and the server would not serve one either: a preview's token is a dev
 * token, which the server refuses for every import (403 `not_eligible`,
 * `details.reason: 'import_dev_token'`). So this answers with that refusal, its code and
 * reason exactly, rather than pretending — an app branches on it once for both. Nothing is
 * sent anywhere. To exercise a fork reading its parent, use `createFakeStorage` with
 * `sources` (`@civitai/sdk/testing`).
 */
function importRefusal(from: string): ApiError {
  const message =
    `local preview storage: a dev-tunnel preview cannot reach another app's data (\`from: ${JSON.stringify(from)}\`) — ` +
    "the server refuses a development token's import, and the local store has no other apps. Test the import with " +
    "createFakeStorage({ sources }) from '@civitai/sdk/testing'. Nothing was sent to the server.";
  const details = { reason: 'import_dev_token' };
  return new ApiError(403, message, { code: 'not_eligible', message, error: message, details });
}

/** Every integer a write body carries that could be a model version id. */
function collectIds(value: unknown, into: number[]): void {
  if (typeof value === 'number') {
    if (Number.isInteger(value) && value >= 1 && !into.includes(value)) into.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectIds(item, into);
  } else if (value !== null && typeof value === 'object') {
    for (const item of Object.values(value)) collectIds(item, into);
  }
}

const bodyFrom = (body: unknown): unknown =>
  body !== null && typeof body === 'object' ? (body as { from?: unknown }).from : undefined;

/** A store that refuses every call with one LOCAL, non-retryable error. */
function refusingStorage(code: string, message: string): LocalPreviewStorage {
  const refuse = (): Promise<never> =>
    Promise.reject(
      new StorageError(LOCAL_PREVIEW_ERROR_STATUS, code, message, { code, message, error: message }),
    );
  // Every method of `StorageCollection`, so `satisfies` fails the build if one is added.
  const collection = {
    get: refuse,
    getMany: refuse,
    put: refuse,
    create: refuse,
    delete: refuse,
    list: refuse,
    getMine: refuse,
    putMine: refuse,
    deleteMine: refuse,
    // Pure: it reads the key and sends nothing, so it works without a store.
    parentOf: parentOfKey,
  } satisfies Record<keyof StorageCollection, (...args: never[]) => unknown>;
  // Every method of `ExtendedCollection`, likewise.
  const extended = {
    get: refuse,
    list: refuse,
    putExtension: refuse,
    deleteExtension: refuse,
    orphans: refuse,
  } satisfies Record<keyof ExtendedCollection, (...args: never[]) => unknown>;
  return {
    storage: {
      collection: <T extends object>() => collection as unknown as StorageCollection<T>,
      info: refuse,
      extended: <Base extends object, Ext extends object>() => extended as unknown as ExtendedCollection<Base, Ext>,
    },
    moderation: { report: refuse },
  };
}
