import { describe, expect, it } from 'vitest';

import {
  createDocumentStorage,
  StorageError,
  storageImportRefusal,
  type ExtendedDocument,
  type StorageDocument,
} from '../../src/doc-store/index.js';
import { ApiError, type Http, type RequestOptions } from '../../src/http/index.js';
import { createFakeStorage, type FakeStorageOptions } from '../../src/testing.js';

/**
 * EXTENSIONS merged on read: `app.storage.extended<Base, Ext>(name)` (portable data P4b). An
 * extension is a private collection of THIS app whose key `k` extends the base app's key `k`,
 * read as the same viewer; the merge runs in the client over `collection(name)` and
 * `collection(base, { from })`, and the fake (`extensions: true`) serves both halves with the
 * server's rules, including the import checks.
 *
 * Fixtures are pairwise distinct: the base app and this app have different blockIds and
 * collection names; every base and extension value is a string or number no other fixture
 * holds; and the one field both sides carry (`shared`) holds a different value on each side,
 * so the precedence assertion can only pass one way.
 */

const BASE_APP = 'ledger-app';
const EXT_APP = 'annot-app';

const BASE_MANIFEST = {
  scopes: ['apps:storage'],
  storage: { collections: { entries: { visibility: 'private' } } },
};

const EXT_MANIFEST = {
  scopes: ['apps:storage', 'apps:storage:import'],
  storage: {
    imports: [{ from: BASE_APP, collections: ['entries'], access: 'read' }],
    collections: {
      notes: {
        visibility: 'private',
        extends: { from: BASE_APP, collection: 'entries' },
        indexes: { stars: 'number' },
      },
      scratch: { visibility: 'private' },
    },
  },
};

type Base = { title: string; shared?: string };
type Ext = { stars: number; shared?: string };

function pair(extra: Partial<FakeStorageOptions> = {}) {
  return createFakeStorage({
    manifest: EXT_MANIFEST,
    blockId: EXT_APP,
    viewer: { username: 'alice' },
    sources: { [BASE_APP]: { manifest: BASE_MANIFEST } },
    extensions: true,
    ...extra,
  });
}

/** The base app's own client for the default viewer: seeds and deletes the base documents. */
const baseOf = (fake: ReturnType<typeof pair>, viewer?: { username: string }) =>
  fake.as({ app: BASE_APP, ...(viewer ? { viewer } : {}) }).storage.collection<Base>('entries');

const refusal = async (p: Promise<unknown>): Promise<StorageError> => {
  const outcome = await p.then(
    () => new Error('expected a refusal'),
    (e: unknown) => e,
  );
  expect(outcome).toBeInstanceOf(StorageError);
  return outcome as StorageError;
};

const shape = (d: ExtendedDocument<Base, Ext>) => ({
  key: d.key,
  data: d.data,
  base: d.base.data,
  extension: d.extension === null ? null : d.extension.data,
});

/** The requests that reached the base app (an import carries `from`). */
const baseCalls = (fake: ReturnType<typeof pair>) => fake.calls.filter((c) => c.query.from === BASE_APP);

describe('extended(): the merge (design §5)', () => {
  it('precedence: the BASE wins a field both carry, and both raw documents are returned', async () => {
    const fake = pair();
    await baseOf(fake).put('k-alpha', { title: 'Ledger row alpha', shared: 'base-value-7' });
    await fake.storage.collection<Ext>('notes').put('k-alpha', { stars: 4, shared: 'ext-value-3' });

    const doc = await fake.storage.extended<Base, Ext>('notes').get('k-alpha');

    expect(doc === null ? null : shape(doc)).toEqual({
      key: 'k-alpha',
      data: { stars: 4, shared: 'base-value-7', title: 'Ledger row alpha' },
      base: { title: 'Ledger row alpha', shared: 'base-value-7' },
      extension: { stars: 4, shared: 'ext-value-3' },
    });
  });

  it('extension missing: the base alone, extension null', async () => {
    const fake = pair();
    await baseOf(fake).put('k-bravo', { title: 'Ledger row bravo' });

    const doc = await fake.storage.extended<Base, Ext>('notes').get('k-bravo');

    expect(doc === null ? null : shape(doc)).toEqual({
      key: 'k-bravo',
      data: { title: 'Ledger row bravo' },
      base: { title: 'Ledger row bravo' },
      extension: null,
    });
  });

  it('extension deleted: the base alone again, and nothing was written to the base app', async () => {
    const fake = pair();
    const merged = fake.storage.extended<Base, Ext>('notes');
    await baseOf(fake).put('k-charlie', { title: 'Ledger row charlie' });
    await merged.putExtension('k-charlie', { stars: 2 });
    expect((await merged.get('k-charlie'))?.extension?.data).toEqual({ stars: 2 });

    expect(await merged.deleteExtension('k-charlie')).toEqual({ deleted: true });

    expect((await merged.get('k-charlie'))?.extension).toBeNull();
    // `putExtension` / `deleteExtension` write this app only: no write ever carried `from`.
    expect(baseCalls(fake).filter((c) => c.method !== 'GET' && !c.path.includes('_get'))).toEqual([]);
  });

  it('base deleted: the merged record disappears, the extension is an orphan, still stored and deletable', async () => {
    const fake = pair();
    const merged = fake.storage.extended<Base, Ext>('notes');
    await baseOf(fake).put('k-delta', { title: 'Ledger row delta' });
    await baseOf(fake).put('k-echo', { title: 'Ledger row echo' });
    await merged.putExtension('k-delta', { stars: 5 });
    await merged.putExtension('k-echo', { stars: 1 });

    await baseOf(fake).delete('k-delta');

    expect(await merged.get('k-delta')).toBeNull();
    expect((await merged.list()).items.map((d) => d.key)).toEqual(['k-echo']);
    const orphans = await merged.orphans();
    expect([orphans.items.map((d) => [d.key, d.data]), orphans.nextCursor]).toEqual([[['k-delta', { stars: 5 }]], null]);
    // Still in this app's raw collection (and its quota) until this app deletes it.
    expect((await fake.storage.collection<Ext>('notes').get('k-delta'))?.data).toEqual({ stars: 5 });
    expect(await merged.deleteExtension('k-delta')).toEqual({ deleted: true });
    expect((await merged.orphans()).items).toEqual([]);
  });

  it.each([
    [
      'consent withdrawn (no import grant)',
      { importGrants: {} },
      { kind: 'import_consent', scope: 'apps:storage:import', from: BASE_APP },
    ],
    [
      'the base app no longer approved',
      { sources: { [BASE_APP]: { manifest: BASE_MANIFEST, status: 'unpublished' } } },
      { kind: 'not_eligible', reason: 'source_not_approved' },
    ],
  ] as const)('refusal (%s): every merged read rejects with the StorageImportRefusal; the raw collection still reads', async (_label, extra, expected) => {
    const fake = pair(extra as Partial<FakeStorageOptions>);
    await fake.storage.collection<Ext>('notes').put('k-foxtrot', { stars: 3 });
    const merged = fake.storage.extended<Base, Ext>('notes');

    for (const call of [
      () => merged.get('k-foxtrot'),
      () => merged.list(),
      () => merged.list({ drive: 'extension' }),
      () => merged.orphans(),
    ]) {
      expect(storageImportRefusal(await refusal(call()))).toEqual(expected);
    }
    expect((await fake.storage.collection<Ext>('notes').get('k-foxtrot'))?.data).toEqual({ stars: 3 });
  });

  it('base-driven paging: the base pages as it would alone; extension gaps never shift a page', async () => {
    const fake = pair();
    const merged = fake.storage.extended<Base, Ext>('notes');
    for (const key of ['p-01', 'p-02', 'p-03', 'p-04', 'p-05']) await baseOf(fake).put(key, { title: `Row ${key}` });
    // Extensions on two of five only, neither on a page boundary's first key.
    await merged.putExtension('p-02', { stars: 6 });
    await merged.putExtension('p-05', { stars: 9 });

    const pages: [string, number | null][][] = [];
    let cursor: string | undefined;
    let last: string | null = null;
    do {
      const page = await merged.list({ limit: 2, ...(cursor ? { cursor } : {}) });
      pages.push(page.items.map((d) => [d.key, d.extension?.data.stars ?? null]));
      last = page.nextCursor;
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);

    expect(pages).toEqual([
      [
        ['p-01', null],
        ['p-02', 6],
      ],
      [
        ['p-03', null],
        ['p-04', null],
      ],
      [['p-05', 9]],
    ]);
    expect(last).toBeNull();
  });

  it("extension-driven paging: this app's collection drives; a page drops what has no base, so it can be short or empty, while nextCursor leads on", async () => {
    const fake = pair();
    const merged = fake.storage.extended<Base, Ext>('notes');
    // Bases for two of five extension keys only.
    await baseOf(fake).put('x-02', { title: 'Row x-02' });
    await baseOf(fake).put('x-05', { title: 'Row x-05' });
    for (const [key, stars] of [
      ['x-01', 11],
      ['x-02', 12],
      ['x-03', 13],
      ['x-04', 14],
      ['x-05', 15],
    ] as const) {
      await merged.putExtension(key, { stars });
    }

    const pages: { keys: string[]; more: boolean }[] = [];
    let cursor: string | undefined;
    do {
      const page = await merged.list({ drive: 'extension', limit: 2, ...(cursor ? { cursor } : {}) });
      pages.push({ keys: page.items.map((d) => `${d.key}:${d.data.title}:${d.data.stars}`), more: page.nextCursor !== null });
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);

    expect(pages).toEqual([
      { keys: ['x-02:Row x-02:12'], more: true },
      { keys: [], more: true },
      { keys: ['x-05:Row x-05:15'], more: false },
    ]);
  });

  it("extension-driven: `where` and `sort` run on this app's own indexes", async () => {
    const fake = pair();
    const merged = fake.storage.extended<Base, Ext>('notes');
    for (const key of ['w-01', 'w-02', 'w-03']) await baseOf(fake).put(key, { title: `Row ${key}` });
    await merged.putExtension('w-01', { stars: 21 });
    await merged.putExtension('w-02', { stars: 22 });
    await merged.putExtension('w-03', { stars: 21 });

    const page = await merged.list({ drive: 'extension', where: { stars: 21 } });

    expect([page.items.map((d) => d.key).sort(), page.nextCursor]).toEqual([['w-01', 'w-03'], null]);
  });

  it('isolation: two viewers with the same key each see only their own base and extension', async () => {
    const fake = pair();
    const bob = { username: 'bob' };
    await baseOf(fake).put('k-golf', { title: 'Alice row' });
    await baseOf(fake, bob).put('k-golf', { title: 'Bob row' });
    await fake.storage.extended<Base, Ext>('notes').putExtension('k-golf', { stars: 31 });

    const asBob = fake.as({ viewer: bob }).storage.extended<Base, Ext>('notes');
    const doc = await asBob.get('k-golf');

    expect(doc === null ? null : shape(doc)).toEqual({
      key: 'k-golf',
      data: { title: 'Bob row' },
      base: { title: 'Bob row' },
      extension: null,
    });
  });
});

describe('extended(): the info gate, signed-out viewers, rollback (design §8.3)', () => {
  it('a collection info lists WITHOUT extends: extensions_not_supported (404), and the base is never read', async () => {
    const fake = pair();

    const error = await refusal(fake.storage.extended('scratch').get('k-hotel'));

    expect([error.status, error.code, error.details]).toEqual([404, 'extensions_not_supported', { collection: 'scratch' }]);
    expect(baseCalls(fake)).toEqual([]);
  });

  it('a collection info does not list: collection_not_declared (404)', async () => {
    const fake = pair();

    const error = await refusal(fake.storage.extended('missing_one').list());

    expect([error.status, error.code, error.details]).toEqual([404, 'collection_not_declared', { collection: 'missing_one' }]);
  });

  it('rollback: a civitai.com whose info stops naming extends refuses every call extensions_not_supported; the raw collection still serves', async () => {
    const fake = pair();
    await fake.storage.collection<Ext>('notes').put('k-india', { stars: 41 });
    // The same server, with `extends` gone from its info reply: a server switched off, or one before it sent it.
    const rolledBack = (async (method: string, path: string, opts: RequestOptions = {}) => {
      const reply = (await fake.http(method, path, opts)) as Record<string, unknown>;
      if (path !== 'blocks/storage') return reply;
      const collections = Object.fromEntries(
        Object.entries(reply.collections as Record<string, Record<string, unknown>>).map(([name, decl]) => {
          const { extends: _gone, ...rest } = decl;
          return [name, rest];
        }),
      );
      return { ...reply, collections };
    }) as Http;
    const storage = createDocumentStorage(rolledBack);
    const merged = storage.extended<Base, Ext>('notes');

    for (const call of [
      () => merged.get('k-india'),
      () => merged.list(),
      () => merged.list({ drive: 'extension' }),
      () => merged.orphans(),
      () => merged.putExtension('k-india', { stars: 42 }),
      () => merged.deleteExtension('k-india'),
    ]) {
      const error = await refusal(call());
      expect([error.status, error.code]).toEqual([404, 'extensions_not_supported']);
    }
    expect((await storage.collection<Ext>('notes').get('k-india'))?.data).toEqual({ stars: 41 });
  });

  it('a signed-out viewer: sign_in_required (401, reason extension_sign_in_required), before any data call', async () => {
    const fake = pair();
    const before = fake.calls.length;

    const error = await refusal(fake.as({ viewer: null }).storage.extended('notes').get('k-juliet'));

    expect([error.status, error.code, error.details]).toEqual([
      401,
      'sign_in_required',
      { reason: 'extension_sign_in_required', collection: 'notes' },
    ]);
    // Only the info request was sent.
    expect(fake.calls.slice(before).map((c) => `${c.method} ${c.path}`)).toEqual(['GET blocks/storage']);
  });

  it('info is read once per handle; a refused info is not remembered', async () => {
    const fake = pair();
    await baseOf(fake).put('k-kilo', { title: 'Row kilo' });
    let failNext = true;
    const flaky: Http = async (method: string, path: string, opts: RequestOptions = {}) => {
      if (path === 'blocks/storage' && failNext) {
        failNext = false;
        throw new ApiError(503, 'unavailable', { code: 'service_unavailable', message: 'unavailable', error: 'unavailable' });
      }
      return fake.http(method, path, opts);
    };
    const merged = createDocumentStorage(flaky).extended<Base, Ext>('notes');
    const before = fake.calls.length;

    expect((await refusal(merged.get('k-kilo'))).code).toBe('service_unavailable');
    await merged.get('k-kilo');
    await merged.list();

    expect(fake.calls.slice(before).filter((c) => c.path === 'blocks/storage')).toHaveLength(1);
  });

  it('a malformed extends in info is an error, never a guess', async () => {
    const http = (async (_method: string, path: string) => {
      if (path === 'blocks/storage') {
        return { collections: { notes: { kind: 'docs', visibility: 'private', indexes: {}, showAuthor: false, extends: 'ledger-app' } }, limits: {}, usage: {} };
      }
      throw new Error(`unexpected ${path}`);
    }) as Http;

    await expect(createDocumentStorage(http).extended('notes').get('k-lima')).rejects.toThrow(
      'storage notes.extended: info carried a malformed `extends`',
    );
  });
});

describe('extended(): concurrency and error order', () => {
  it("concurrent first calls share one info read, and one caller's abort fails only that caller", async () => {
    const fake = pair();
    await baseOf(fake).put('k-papa', { title: 'Row papa' });
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    let infos = 0;
    const slowInfo = (async (method: string, path: string, opts: RequestOptions = {}) => {
      if (path === 'blocks/storage') {
        infos += 1;
        await held;
      }
      return fake.http(method, path, opts);
    }) as Http;
    const merged = createDocumentStorage(slowInfo).extended<Base, Ext>('notes');
    const leaving = new AbortController();

    const a = merged.get('k-papa', { signal: leaving.signal }).then(
      () => 'resolved',
      (e: unknown) => (e as Error).name,
    );
    const b = merged.get('k-papa');
    leaving.abort();
    release();

    expect(await a).toBe('AbortError');
    expect((await b)?.data).toEqual({ title: 'Row papa' });
    expect(infos).toBe(1);
  });

  it("the BASE's refusal wins when both reads fail, even when this app's read fails first", async () => {
    const info = {
      collections: { notes: { kind: 'docs', visibility: 'private', indexes: {}, showAuthor: false, extends: { from: BASE_APP, collection: 'entries' } } },
      limits: {},
      usage: {},
    };
    const http = (async (_method: string, path: string, opts: RequestOptions = {}) => {
      if (path === 'blocks/storage') return info;
      if (opts.query?.from === BASE_APP) {
        await new Promise((r) => setTimeout(r, 20));
        throw new ApiError(403, 'no grant', {
          code: 'consent_required',
          message: 'no grant',
          error: 'no grant',
          details: { scope: 'apps:storage:import', from: BASE_APP },
        });
      }
      throw new ApiError(500, 'own read failed', { code: 'internal_error', message: 'own read failed', error: 'own read failed' });
    }) as Http;

    const error = await refusal(createDocumentStorage(http).extended<Base, Ext>('notes').get('k-quebec'));

    expect([error.code, storageImportRefusal(error)]).toEqual([
      'consent_required',
      { kind: 'import_consent', scope: 'apps:storage:import', from: BASE_APP },
    ]);
  });
});

describe('extended(): routing', () => {
  it('service mode: the extension goes to the app-data service, the base to the site through the import', async () => {
    const sent: string[] = [];
    const doc = (key: string, data: object): Record<string, unknown> => ({
      key,
      data,
      version: 1,
      createdAt: '2026-11-03T00:00:00.000Z',
      updatedAt: '2026-11-03T00:00:00.000Z',
      author: { kind: 'user', isViewer: true },
    });
    const site = (async (method: string, path: string, opts: RequestOptions = {}) => {
      sent.push(`site ${method} ${path} ${JSON.stringify(opts.query ?? {})}`);
      return doc('k-mike', { title: 'Site row' });
    }) as Http;
    const service = (async (method: string, path: string, opts: RequestOptions = {}) => {
      sent.push(`service ${method} ${path} ${JSON.stringify(opts.query ?? {})}`);
      if (path.endsWith('/info')) {
        return {
          collections: { notes: { kind: 'docs', visibility: 'private', indexes: {}, showAuthor: false, extends: { from: BASE_APP, collection: 'entries' } } },
          limits: {},
          usage: {},
        };
      }
      return { source: 'live', item: { key: 'k-mike', data: { stars: 51 } } };
    }) as Http;
    const storage = createDocumentStorage(site, { service: { http: service, slug: EXT_APP } });

    const merged = await storage.extended<Base, Ext>('notes').get('k-mike');

    expect(merged?.data).toEqual({ stars: 51, title: 'Site row' });
    expect(sent.sort()).toEqual([
      `service GET v1/apps/${EXT_APP}/collections/notes/records/k-mike {}`,
      `service GET v1/apps/${EXT_APP}/info {}`,
      `site GET blocks/storage/entries/k-mike {"from":"${BASE_APP}"}`,
    ]);
  });
});

describe('createFakeStorage: extensions', () => {
  it('switch OFF (the default, and the rollback): the collection serves as plain private storage, info names no base, extended() refuses', async () => {
    const fake = createFakeStorage({
      manifest: EXT_MANIFEST,
      blockId: EXT_APP,
      viewer: { username: 'alice' },
      sources: { [BASE_APP]: { manifest: BASE_MANIFEST } },
    });
    const notes = fake.storage.collection<Ext>('notes');

    expect((await notes.put('k-oscar', { stars: 61 })).data).toEqual({ stars: 61 });
    expect((await notes.get('k-oscar'))?.data).toEqual({ stars: 61 });
    const info = await fake.storage.info();
    expect(info.collections.notes).toEqual({ kind: 'docs', visibility: 'private', indexes: { stars: 'number' }, showAuthor: false });
    const error = await refusal(fake.storage.extended<Base, Ext>('notes').get('k-oscar'));
    expect([error.status, error.code, error.details]).toEqual([404, 'extensions_not_supported', { collection: 'notes' }]);
  });

  it.each([
    [
      'readwrite import',
      { ...EXT_MANIFEST.storage, imports: [{ from: BASE_APP, collections: ['entries'], access: 'readwrite' }] },
      'storage.collections.notes.extends names "ledger-app", which storage.imports declares with access "readwrite" — an extension never writes its base, so import it with access "read"',
    ],
    [
      'no covering import',
      { ...EXT_MANIFEST.storage, imports: [{ from: BASE_APP, collections: ['other_coll'], access: 'read' }] },
      'storage.collections.notes.extends names "ledger-app" collection "entries", which no entry of storage.imports covers — import it with access "read"',
    ],
    [
      'a shared collection',
      { ...EXT_MANIFEST.storage, collections: { notes: { visibility: 'shared', write: 'own', extends: { from: BASE_APP, collection: 'entries' } } } },
      'storage.collections.notes.extends applies only to a private collection of kind "docs" without keyedBy — an extension holds the viewer\'s own documents under the base collection\'s keys',
    ],
  ])('refuses %s with the server parser text', (_label, storage, text) => {
    expect(() =>
      createFakeStorage({
        manifest: { scopes: EXT_MANIFEST.scopes, storage },
        blockId: EXT_APP,
        sources: { [BASE_APP]: { manifest: BASE_MANIFEST } },
        extensions: true,
      }),
    ).toThrow(`createFakeStorage: cannot serve this storage declaration:\n- ${text}`);
  });

  it("info names an extension's base, and no extends key on any other collection", async () => {
    const info = await pair().storage.info();

    expect([info.collections.notes, Object.keys(info.collections.scratch!).sort()]).toEqual([
      { kind: 'docs', visibility: 'private', indexes: { stars: 'number' }, showAuthor: false, extends: { from: BASE_APP, collection: 'entries' } },
      ['indexes', 'kind', 'showAuthor', 'visibility'],
    ]);
  });
});

// Keep the type import used: a merged document's raw halves are ordinary documents.
export type _RawHalves = [StorageDocument<Base>, StorageDocument<Ext>];
