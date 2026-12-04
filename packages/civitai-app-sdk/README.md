# `@civitai/app-sdk`

Shared OAuth + orchestrator glue for building third-party [Civitai](https://civitai.com) apps. Used internally by every starter in [`civitai/civitai-app-starters`](https://github.com/civitai/civitai-app-starters), and publishable for direct use in your own app.

> **Building a block app (an app that runs inside civitai.com)? Start from
> [`@civitai/sdk`](https://www.npmjs.com/package/@civitai/sdk).** The three
> packages are layers over one host contract, and all three are supported:
>
> - **`@civitai/sdk`** is the client new block apps start on: `initialize()`,
>   then `app.workflows`, `app.storage`, `app.site` and `app.host`.
> - **`@civitai/app-sdk/blocks`** (this package) is the contract itself: the
>   workflow body types, the manifest types and the host message shapes.
> - **[`@civitai/blocks-react`](https://www.npmjs.com/package/@civitai/blocks-react)**
>   is the React hook binding over that same contract.

This package is **runtime-agnostic** — Node 20+ APIs only. There is no Next.js, SvelteKit, or Express coupling. Each starter writes a ~30-line framework adapter that calls into these primitives.

## Install

```bash
pnpm add @civitai/app-sdk
```

## What it does

| Surface | Why it exists |
|---|---|
| `oauth/*` — `generatePkce`, `buildAuthorizeUrl`, `exchangeCode`, `refreshToken`, `revokeToken`, `fetchMe` | The Civitai OAuth flow (Authorization Code + PKCE S256), as a set of stateless functions you call from your server-side handlers. |
| `scopes/*` — `TokenScope`, `TokenScopePresets`, `bitmaskFromScopes`, `scopesFromBitmask`, `hasScope`, `getScopeLabel` | Civitai scopes are stored as bitmasks. These helpers let you compose scope sets from named flags rather than magic numbers. |
| `cookies/*` — `sealCookie`, `unsealCookie`, `buildSetCookieHeader`, `readCookie` | AES-256-GCM authenticated cookie crypto. Use to seal a session blob (refresh token, expiry, scope) into an `httpOnly` cookie with zero external session store. |
| `orchestrator/*` — `createOrchestratorClient`, `estimateWorkflow`, `submitWorkflow`, `getWorkflow`, `pollWorkflow`, `buildTextToImageBody`, `buildImageGenBody`, `buildWorkflowBody`, `WORKFLOW_STEP_TYPES`, `IMAGE_GEN_ENGINES`, `isTerminal`, `extractImageUrls`, `OrchestratorError`, `OrchestratorLogger`, `WorkflowSnapshot`, `GenerateInput`, `ImageGenInput`, `WorkflowStepType`, `ImageGenEngine`, `DEFAULT_MODEL_AIR` | Orchestrator workflow glue — types, body builders, raw HTTP, and long-poll helper. Client + server safe (fetch-only). `estimateWorkflow` calls `?whatif=true` to preview Buzz cost without spending. `pollWorkflow` long-polls to terminal status. `WORKFLOW_STEP_TYPES` is the catalog of every step `$type` the orchestrator accepts. |
| `orchestrator/steps` — `WorkflowStepTemplates`, `WorkflowStepTemplateFor`, `WorkflowStepInputFor`, `AnyWorkflowStepTemplate`, `TypedWorkflowTemplate` | **Type-only** subpath (0 runtime bytes) keying the orchestrator's generated workflow-step shapes from `@civitai/client` by wire `$type`, so apps compose real step bodies against generated types instead of hand-maintained copies. Requires the optional peer `@civitai/client@beta`, which is frozen (renamed upstream; see "Installing the peer"). Type surface only — it grants no submit permission; see "Typed step shapes" below. |
| `blocks/*` — `BlockManifestError`, `BLOCK_SCOPES`, `BLOCK_SCOPE_PATTERN`, `isMessage`, types (`BlockManifestV1`, `BlockContext`, `BlockToken`, `BlockSettings`, `ViewerInfo`, `ThemeInfo`, `BlockWorkflowSnapshot`, `BlockInitPayload`, `ParentToBlockMessage`, `BlockToParentMessage`, …) | Framework-agnostic contract for [Civitai Apps](https://github.com/civitai/civitai-app-starters/blob/main/docs/build-your-first-app-block.md). Ships a byte-identical copy of the server-published canonical JSON Schema (draft 2020-12, https://civitai.com/schemas/app-block/v1.json) at the `./schemas/app-block/v1.json` subpath for offline validation; a CI drift-check keeps it in sync. Runtime-agnostic and **zero runtime dependencies** — no React, no DOM types, nothing in your install graph. Hooks and the iframe transport live in a separate package. |
| `manifest/*` — `defineBlock`, `SCHEMA_DIVERGENCES`, `KNOWN_GAPS` (**Node only**) | Build-time manifest validation. `defineBlock(config)` compiles the vendored canonical schema with [Ajv](https://ajv.js.org) and validates a `BlockManifestV1` against it, so authoring mistakes surface in `pnpm dev` instead of at `civitai app validate`/submit. It is **derived from the schema, not a hand-written mirror of it** — that mirror is what produced [#330](https://github.com/civitai/civitai-app-starters/issues/330). Needs `node:fs` and the optional peer `ajv`, which is why it is not on the browser-facing `./blocks` surface. |
| `vite/*` — `blockManifestPlugin` (**Node only**) | A Vite plugin wrapping `defineBlock`, firing from `configResolved` — the one hook Vite calls on both the dev-server and the build path. Every block scaffold registers it, so `pnpm dev`, `pnpm dev:harness` and `pnpm build` all fail on a bad manifest with the offending field path. On the dev server only, it also exposes the manifest's `scopes` + `storage` to `@civitai/sdk` for a dev-tunnel local preview. Optional peers: `ajv` (runtime) and `vite` (types only). |
| `save-zip/*` — `validateSaveZip`, `verifySaveZipInflate`, `looksLikeSaveZip`, `SAVE_ZIP_MAX_BYTES`, `SAVE_ZIP_LIMITS`, `SAVE_ZIP_ALLOWED_EXTENSIONS`, the `SAVE_ZIP_*_ERROR` strings | The `.zip` validator behind `SAVE_IMAGE { bytes }` — the ONE copy: the civitai.com host runs it before it starts a download, and `@civitai/blocks-react`'s `createMockHost` imports it, so a block's tests accept and refuse the zips production does. Structure (local headers, central directory and EOCD laid end to end, cross-checked), entry names and types, declared sizes, then an inflate check (`DecompressionStream`). The rules an app author needs are in `@civitai/blocks-react`'s README under `useSaveImage()`. Dependency-free, browser and Node. |
| `save-model3d/*` — `looksLikeSaveModel3d`, `isValidSaveModel3d`, `SAVE_MODEL3D_MAX_BYTES`, `SAVE_MODEL3D_MAX_JSON_CHUNK_BYTES`, `SAVE_MODEL3D_EXTENSION`, `SaveModel3dType` | The binary glTF (`.glb`) / binary FBX (`.fbx`) check behind `SAVE_IMAGE { bytes }` — the ONE copy, shared by the civitai.com host and `createMockHost` like `save-zip`. A prefix test that picks the per-file cap (`SAVE_MODEL3D_MAX_BYTES`), then a strict structural check (a GLB's declared length and chunks fill the buffer exactly; an FBX's top-level records reach the null record with at most a footer after it). The rules an app author needs are in `@civitai/blocks-react`'s README under `useSaveImage()`. Dependency-free, browser and Node. |

## Entry points, and what the root barrel is

The root — `import … from '@civitai/app-sdk'` — is **exactly the union of four subpaths**: `@civitai/app-sdk/oauth`, `/scopes`, `/cookies` and `/orchestrator`. All of each, and nothing else. Import from the root when you want the OAuth-app surface in one specifier; import a subpath when you want only that slice. The two are the same symbols either way, which is asserted in both directions by `test/export-surface.test.ts` — the root cannot quietly gain a symbol none of those four exports, or miss one they do.

The other seven subpaths are **deliberately not on the root**, each for a concrete cost it would push onto every consumer:

| Subpath | Why it is not on the root |
|---|---|
| `@civitai/app-sdk/blocks` | Importing it runs `/safe-storage` for its side effect, and it is the Civitai-Apps contract — a disjoint audience from OAuth apps. |
| `@civitai/app-sdk/safe-storage` | Its purpose *is* the module side effect. A side effect on the root barrel is not something a consumer can opt out of. |
| `@civitai/app-sdk/orchestrator/steps` | Type-only, and its declarations name `@civitai/client` — an **optional** peer that the root would make mandatory for everyone. |
| `@civitai/app-sdk/manifest` | **Node only** — needs `node:fs` and the optional peer `ajv`. |
| `@civitai/app-sdk/vite` | **Node only** — optional peers `ajv` (runtime) and `vite` (types). |
| `@civitai/app-sdk/save-zip` | The host's `SAVE_IMAGE` zip validator, shared by the civitai.com host and `@civitai/blocks-react`'s `createMockHost`. An OAuth app never needs it. |
| `@civitai/app-sdk/save-model3d` | The host's `SAVE_IMAGE` binary glTF / FBX check, shared the same way. An OAuth app never needs it. |

> One name is declared twice on purpose: `BuzzAccountType` is the full set of Civitai Buzz pools on the root and `/oauth`, and a narrower three-pool union on `/blocks` — a block can neither prefer nor read the others. Same name, two subpaths, two types; the divergence is pinned rather than merged.

## Subpath imports

```ts
// The OAuth-app surface, also available whole from the root specifier:
import { buildAuthorizeUrl, exchangeCode, type OAuthTokens } from '@civitai/app-sdk/oauth';
import { TokenScope, bitmaskFromScopes } from '@civitai/app-sdk/scopes';
import { sealCookie, unsealCookie } from '@civitai/app-sdk/cookies';
import { submitWorkflow, WORKFLOW_STEP_TYPES } from '@civitai/app-sdk/orchestrator';
// The Civitai Apps contract (a different audience — see above):
import { BLOCK_SCOPES, isSignedIn } from '@civitai/app-sdk/blocks';
// Build-time manifest validation (NODE ONLY — needs the optional peer `ajv`).
// Most projects want the Vite plugin below rather than calling this directly:
import { defineBlock } from '@civitai/app-sdk/manifest';
// The same gate as a Vite plugin (NODE ONLY — optional peers `ajv` + `vite`):
import { blockManifestPlugin } from '@civitai/app-sdk/vite';
// Type-only: the orchestrator's generated per-step shapes. Needs the optional
// (frozen) peer `@civitai/client@beta` — see "Typed step shapes" below:
import type { TypedWorkflowTemplate } from '@civitai/app-sdk/orchestrator/steps';
// Opaque-origin storage shim — see "Web storage in a block" below:
import '@civitai/app-sdk/safe-storage';
// JSON Schema for the manifest, e.g. for IDE validation:
import manifestSchema from '@civitai/app-sdk/schemas/app-block/v1.json' with { type: 'json' };
```

## Civitai Apps contract (`@civitai/app-sdk/blocks`)

> Building a **Civitai App** (an iframe-embedded UI on a civitai.com page)? This
> subpath is the framework-agnostic contract — manifest types, scope strings and
> the `postMessage` protocol. (The `defineBlock` validator moved to the node-only
> [`@civitai/app-sdk/manifest`](#defineblock-validator-rules) subpath; `./blocks`
> keeps zero runtime dependencies.) The React hooks + transport that consume it
> live in
> [`@civitai/blocks-react`](https://www.npmjs.com/package/@civitai/blocks-react).
> Start from the runnable [examples](https://github.com/civitai/civitai-app-starters/tree/main/starters/examples).
>
> This is distinct from the OAuth flow above: a *block* runs inside civitai.com
> and gets a short-lived block-scoped JWT handed to it; an *app* (the OAuth
> starters) runs on your own domain and does the Authorization-Code dance.

### The transport / message contract

A block runs in a sandboxed iframe. The host (civitai.com) and the block speak
over `window.postMessage({ type, payload }, targetOrigin)`, discriminated by
`type`. Both unions are exported from `@civitai/app-sdk/blocks`, and their
source is the list — it is not copied here, so it cannot fall behind:

- **parent → block**: `ParentToBlockMessage` (`ParentToBlockMessageType` is its
  `type` union), in
  [`src/blocks/messages.ts`](https://github.com/civitai/civitai-app-starters/blob/main/packages/civitai-app-sdk/src/blocks/messages.ts).
- **block → parent**: `BlockToParentMessage` (`BlockToParentMessageType`), in the
  same file; `BLOCK_TO_PARENT_MESSAGE_TYPES` is the same set as a runtime array.

The app generator **subqueue** pair — `QUERY_APP_WORKFLOWS` →
`APP_WORKFLOWS_RESULT` and `CANCEL_APP_WORKFLOW` → `CANCEL_APP_WORKFLOW_RESULT` —
lets an app read + cancel its **own** tag-scoped generations (the `AppWorkflow`
projection: `workflowId`, `status`, `images[]`, `cost`, `createdAt`). The host
forces the per-app tag filter off the block token, so a block only ever sees the
queue it produced. Mirrors civitai/civitai PR #3164; the `@civitai/blocks-react`
`useAppWorkflows()` hook wraps both.

`PERSIST_GENERATION_SOURCE` → `GENERATION_SOURCE_PERSISTED` saves ONE of those
outputs as a **private, scanned generation source** for the next generation.
The request is `{ requestId, workflowId, imageIndex }` (the output's POSITION in
the workflow's `outputs`, not an index into `images`; never a url) and the reply carries `result`, a
`BlockPersistedGenerationSource` (`{ url, width, height, imageId, ready }`), or a
free-text `error`. The image is private to the viewer and not on the app's
shared grid, and there is no confirm dialog. The host waits up to about thirty
seconds for the scan; `ready: false` means it is still pending, and a generation using the
source is refused with `source-scan-pending` until it finishes. `url` / `width` /
`height` are a `BlockGenerationSourceImageInfo`, so they go into a
`sourceImages` entry (a `textToImage` source image is refused with
`source-scan-pending` too). It is idempotent per (viewer, app, `workflowId`,
`imageIndex`): asking again returns the same image with its current `ready`.
Full-page app hosts only: the iframe/slot host, review mode, a block that is not
ready yet and App Assistant dev-tunnel previews all reply with an `error`. The
`@civitai/blocks-react` `usePersistGenerationSource()` hook wraps it; its README
section lists the size and rate limits:

```ts
import type { BlockPersistedGenerationSource, WorkflowBody } from '@civitai/app-sdk/blocks';

declare const src: BlockPersistedGenerationSource; // from persist({ workflowId, imageIndex: 0 })
declare const modelId: number, modelVersionId: number;

const next: WorkflowBody = {
  kind: 'textToImage',
  modelId,
  modelVersionId,
  params: { prompt: 'the same fox, in snow' },
  sourceImages: [{ url: src.url, width: src.width, height: src.height }],
};
// If `src.ready` was false, submitting `next` can fail with errorCode
// 'source-scan-pending' (nothing is reserved); retry it later.
```

`isMessage(data, 'BLOCK_INIT')` is a **discriminator-only** narrowing helper — it
checks `data.type`, NOT the payload shape. Anything crossing the iframe trust
boundary must be payload-validated at the boundary (the React transport does this
for you).

### `BLOCK_INIT` — the first message

The host waits for the iframe `load` event AND a minted token, then posts:

```ts
interface BlockInitPayload {
  blockInstanceId: string;
  blockId: string;
  appId: string;                       // the OauthClient (app) this block belongs to
  token: WrappedToken;                 // { raw, scopes[], expiresAt (ISO), buzzBudget? }
  context: BlockContext;               // { slotId, … } — narrow to ModelSlotContext
  settings: BlockSettings;             // { publisherSettings, userSettings }
  viewer: ViewerInfo | null;           // null = anonymous — gate with isSignedIn(viewer)
  theme: 'light' | 'dark';
  renderMode: 'iframe' | 'inline';
}
```

`token.buzzBudget` is only present when the manifest declares `ai:write:budgeted`.
`expiresAt` is an ISO string on the wire; the React transport rehydrates it to a
`Date`.

### Primitives

| Export | What |
|---|---|
| `BLOCK_SCOPES` / `BLOCK_SCOPE_PATTERN` | Every known block scope string (the authoritative enum the canonical schema validates `scopes` against) + the `domain:verb:target` format-helper regex. Read the current set from `BLOCK_SCOPES` itself — scopes are added and retired, so no count is quoted here. A scope is valid only if it's a member of `BLOCK_SCOPES`, matching the [canonical schema](https://civitai.com/schemas/app-block/v1.json). |
| `isMessage(data, type)` | Discriminator-only message narrowing (see above). |
| `isModelSlotContext(ctx)` / `isPageSlotContext(ctx)` | Runtime narrowing for the `slotId`-discriminated `BlockContext` union. Real checks on a value that crossed a `postMessage` boundary — they verify every field they assert, not just `slotId`. |
| `fetchNestedDocument(opts)` | Embed one of your OWN bundled documents as an iframe `srcdoc`, because a nested `<iframe src>` of your own content **cannot load** — see [Nested documents](#nested-documents) below. `NestedDocumentError` carries a `.code` of `'invalid-url' \| 'http-error' \| 'network-error'`. |
| `isSignedIn(viewer)` | **The sign-in gate.** `isSignedIn(useBlockContext().viewer)` — do not open-code it as `viewer !== null` or `viewer?.signedIn === true`. Which of those is correct has already changed once with the host contract, and this is the one place it is decided. It reads neither `viewer.id` nor `viewer.username` (both `@deprecated`), so nothing written through it changes when those are removed. Need the identity rather than the presence? `useViewer()` — scope-gated and audited per call. |
| types | `BlockManifestV1`, `ManifestSettings` (+ field types), `BlockContext`, `ModelSlotContext`, `BlockCheckpointInfo`, `ShowcaseImage`, `BlockToken`, `WrappedToken`, `BlockSettings`, `ViewerInfo`, `Theme`, `WorkflowBody`, `BlockTextToImageParams`, `WorkflowBodyCustomComfy` (+ its two arms `WorkflowBodyCustomComfyRecipe` / `WorkflowBodyCustomComfyInline`, and `InlineComfyNode`), `WorkflowBodyStep` / `WorkflowBodyPassThroughStep` (the two arms of `kind: 'step'`), `WorkflowBodyTraining` (+ `AiToolkitTrainingParams`, `BlockTrainingQuote`, `BlockTrainingDatasetItem`, `BlockTrainingDataImage`, `BlockTrainingDataUploadResult`, `BlockRunTrainingHostError` and the `BLOCK_TRAINING_*` bounds), `WorkflowBodyWorkflow` (+ `WorkflowBodyWorkflowStep`, `WorkflowStepRef`, `WithWorkflowStepRefs`, `BlockWorkflowStepSnapshot` and `BLOCK_WORKFLOW_MAX_STEPS`), `BlockStepQuote` / `BlockRunConfirmedStepHostError` (+ `BLOCK_CONFIRMED_STEP_MAX_BUZZ_PER_JOB`, `BLOCK_STEP_QUOTE_ID_REGEX`), `BlockModel3dOutput`, `BlockWorkflowSnapshot` (+ `BlockWorkflowEta`, `BlockWorkflowStepQueue` and `KnownBlockWorkflowQueueSupport` — queue position, ETA and progress, see below; + `BlockWorkflowOutput`, `BlockWorkflowAvailableOutput`, `BlockWorkflowRestrictedOutput`, `KnownBlockWorkflowOutputRating` and `KnownBlockWorkflowRestrictionReason` — restricted outputs, see below), `BlockOutputUnlockResult` / `KnownBlockOutputUnlockOutcome` (unlocking a restricted output; `useOutputUnlock` in `@civitai/blocks-react`), `WorkflowStatus`, `BlockInitPayload`, `ParentToBlockMessage`, `BlockToParentMessage`. |

**Restricted outputs.** `outputs` on a workflow snapshot (and on each of its
`steps`, and on an `AppWorkflow` row) lists every available output in order, with
**restricted** outputs kept in position. An entry is either `{ url, nsfwLevel? }`
(load it; `nsfwLevel` is `'pg' | 'pg13' | 'r' | 'x' | 'xxx'`, absent while
unrated) or `{ restricted: true, reason }`. A restricted entry has **no url**:
show a locked state and do not try to fetch it. `reason: 'pool'` means the Buzz
that paid does not include mature content for this viewer and the output is above
PG-13. `'ceiling'` means it is above the viewer's own browsing level, capped by
your app's maturity ceiling, or above a cap the host put on the request. A
restricted output is not in `imageUrls` (nor `AppWorkflow.images`), so those
lists can be shorter than `outputs` and are
**not for indexing**: `imageIndexes` (publish, post) and `imageIndex` (persist)
are **positions in `outputs`**, which never move when a rating lands late, and
naming a restricted position is refused with `output N is restricted`. Two more
entry shapes carry no url and keep their slot: `{ pending: true }` (not rated yet;
the snapshot then carries `ratingPending: true`, so read it again) and
`{ blocked: true }` (blocked by moderation). With `@civitai/blocks-react`, a
malformed entry reaches you as `{ restricted: true, reason: 'ceiling' }` in its own
slot (`@civitai/sdk` does not validate replies). ⚠️ **Migration:** an app that built
`imageIndexes` from `images` positions (`images.map((_, i) => i)`) now names a
different output whenever an earlier one is restricted, pending or blocked — build
them from `outputs` positions, or omit `imageIndexes`. An older host sends no
`outputs`:

```ts
import type { BlockWorkflowOutput, BlockWorkflowSnapshot } from '@civitai/app-sdk/blocks';

function tiles(snapshot: BlockWorkflowSnapshot): Array<{ src: string } | { locked: string }> {
  const outputs: BlockWorkflowOutput[] =
    snapshot.outputs ?? (snapshot.imageUrls ?? []).map((url) => ({ url }));
  return outputs.map((out) => {
    if (out.restricted === true) return { locked: out.reason };
    if (out.pending === true) return { locked: 'still processing' };
    if (out.blocked === true) return { locked: 'not available' };
    return { src: out.url };
  });
}
```

**Queue position, ETA and progress.** A non-terminal workflow snapshot from a
poll can carry `eta`, a summary of the step that is queued or running now, for
every kind of workflow. Each entry of `steps` can carry `queue` (only while that
step is queued), `progress`, `startedAt` and `completedAt`. All of them are
optional, and **absent means the same as `null`**: the host omits a field with
nothing to report. A terminal snapshot has no `eta`, nor does a host that
predates the field. A poll the host could not serve (rate-limited) answers
`{ workflowId, status: 'processing', throttled: true }`: not a real update, and
`@civitai/blocks-react`'s `watch` skips it. A throttled answer to a cancel means
the cancel was not issued: `useBuzzWorkflow().cancel()` rejects with
`WorkflowCancelNotIssuedError`; retry it. `progress` is a fraction from 0 to 1, reported only for image and
video generation steps. `queuedAhead` / `precedingJobs` count the jobs ahead in
the queue; while a step is queued they refresh at most once per held poll
(about every 15 s), since a held poll does not wake on queue drift. Every time
is an ISO-8601 string and an estimate. `support` is `'available' |
'unavailable' | 'unsupported'` or a value added later (`'unavailable'` means no
capacity right now):

```ts
import type { BlockWorkflowSnapshot } from '@civitai/app-sdk/blocks';

function etaLine(snapshot: BlockWorkflowSnapshot): string | null {
  const eta = snapshot.eta;
  if (!eta) return null; // terminal, or nothing queued or running
  if (eta.progress !== null) return eta.progress.toLocaleString(undefined, { style: 'percent' });
  const at = eta.startsAt
    ? new Date(eta.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;
  return `${eta.queuedAhead ?? '?'} ahead${at ? `, starts ~${at}` : ''}`;
}
```

`WorkflowBody`'s `customComfy` member is a discriminated union on `mode`, mirroring
the host's `blockCustomComfyMemberSchema`. Narrow on the VALUE (`body.mode === 'inline'`),
never on the presence of a `mode` key — the recipe arm may carry `mode: 'recipe'` as an
own key:

- **`WorkflowBodyCustomComfyRecipe`** (the default; `mode` omitted or `'recipe'`) — names a
  server-registered, code-reviewed recipe. A body written before the inline arm existed
  omits `mode` entirely and still lands here, unchanged.
- **`WorkflowBodyCustomComfyInline`** (`mode: 'inline'`) — the block ships the ComfyUI graph
  itself as `workflow`, with a declared `resources` AIR manifest and a `maxBuzz` ceiling
  that is **also the step timeout in seconds**. Server-side this arm is **page-token-only**,
  and code review is replaced by three fail-closed gates (AIR containment, entitlement, and a
  moderation sweep over every string leaf in the graph). 🔴 It is **not** app-developer-only —
  this line said it was, and nothing on either `customComfy` arm checks app-developer status,
  so an ordinary viewer of your published block can reach it. `WorkflowBodyCustomComfyInline`'s
  doc comment enumerates the refusals that DO run. A registered recipe is how you get a
  reviewed graph you do not have to ship in the body, not a way onto a surface inline cannot
  reach.

`WorkflowBody`'s `step` member is likewise a union of two arms, mirroring the host's
`blockStepMemberSchema`. Here the discriminator is the **presence of `step`**, so narrow with
`'$type' in body` (or `body.step === undefined`) — `kind === 'step'` alone leaves both arms:

- **`WorkflowBodyStep`** (`step` PRESENT) — names a **registered** step id (`'convert-image'`,
  `'chat-completion'`, …). The wire enum is derived from the host's step registry, so an
  unregistered id is rejected fail-closed at the schema, and `params` are validated by that
  step's own `.strict()` schema.
  An estimate the host has no price quote for fails with no `cost` and `snapshot.errorCode`
  `step_quote_rejected` (refused; the same body will fail again), `step_quote_unavailable` (no
  usable answer; the one a retry can clear) or `step_quote_unpriced` (an answer without a price).
  The submit is unchanged. An older host prices that estimate at the step's declared estimate.
- **`WorkflowBodyPassThroughStep`** (`step` ABSENT) — names an **orchestrator `$type`** directly
  and the host forwards `input` unmodified. There is no registry lookup, no param schema, no
  prompt audit and no AIR scan; what bounds it is a denylist of platform-internal `$type`s
  (scanners, moderation classifiers, hashing/model ingestion, web egress), a 64-character
  `$type` cap, a 256 KB `input` cap, and the spend reservation. **Unlike the inline arm, `maxBuzz`
  is not always the timeout here**: on both `estimate` and `submit` the host asks the orchestrator
  for a `whatif` quote of the step. **Quoted** → it reserves `max(maxBuzz, quote)`, gated against
  the token's per-call budget (`token.buzzBudget`: a platform default when the manifest declares
  none, clamped to a platform cap — current values in the
  [limits table](https://developer.civitai.com/apps/guide/text-to-image.md#limits-table) — so the
  reservation can exceed the 1–250 `maxBuzz` range), and stamps **no** step timeout.
  **Unquoted** → `maxBuzz` is both the reservation and the step timeout in seconds; the timeout
  bounds wall-clock time, and spend only for a step billed by compute time — a step priced per
  unit can bill above `maxBuzz`. `estimate` returns the reservation as `cost.total`; it is not a
  guaranteed maximum. The quote itself is `cost.quoted` (`null` when unquoted, absent from an
  older host) — show that as the price, since `total` can sit at `maxBuzz` above it. Full rules:
  `WorkflowBodyPassThroughStep.maxBuzz` and `BlockWorkflowSnapshot.cost.quoted`.

  `training` and `imageResourceTraining` are **not** on that denylist — the host allows them on
  this arm by an explicit operator decision. They get no special treatment: the quoted/unquoted
  rules above apply to them as to any other `$type`. Whether a given training input is quoted,
  and at what price, is the orchestrator's answer — read it from `estimate` before submitting.
  The trained checkpoint is not part of the block contract (an older
  host may still leak checkpoint urls into `imageUrls` / `stepOutputs` — a host defect, never
  something to build on); a host that supports it reports the trained epochs on
  `snapshot.trainedEpochs` (and on each `AppWorkflow` row of the app-queue read) without the
  checkpoint, and the viewer publishes
  one by being navigated (`useCivitaiNavigate`, `scope: 'site'`) to Civitai's own model wizard at
  `models/train/from-orchestrator?workflowId=<id>&epoch=<n>`. `snapshot.publishedModel` (and
  `AppWorkflow.publishedModel`) then reports the resulting model. These fields are absent on hosts
  that predate them.

```ts
import type { WorkflowBody } from '@civitai/app-sdk/blocks';

// Pass-through: note there is NO `step` key.
const body: WorkflowBody = {
  kind: 'step',
  $type: 'imageBackgroundRemoval',
  input: { image: imageUrl },
  maxBuzz: 10,
};
```

**Choosing the Buzz pool.** Both step arms, and a `kind: 'workflow'` body (once for the whole
workflow, never per step), take an optional `accountType` (`'blue' | 'green' | 'yellow'`), as a
`textToImage` body does. The host tries that pool first and keeps the app's other allowed pools
as fallback — an SFW app may spend `blue` and `green`, a mature app `blue` and `yellow`. A pool
outside that set is refused on the estimate and the submit alike; omit the field for the
default order, blue first. A pick does **not** guarantee an unrestricted output: when the picked
pool runs out the fallback pays, and a fallback to `blue` can still leave a mature output
restricted. On a confirmed step, `accountType` is part of the quoted body — submit with the pool
you estimated with. **Release order: host first** — civitai/civitai must accept the field
(civitai/civitai#8985) before an app sends it, because a host that predates it refuses the whole
body as an unknown key. Leaving it out works on every host.

**Above the per-call budget: a confirmed step.** A pass-through job the per-call budget refuses
can still run when the **viewer confirms its exact price** in Civitai's own dialog
(civitai/civitai#5786). When the orchestrator quotes a **fixed** price (positive, not variable
or metered) above the token's per-call budget and at most `BLOCK_CONFIRMED_STEP_MAX_BUZZ_PER_JOB`
(5,000), the `estimate` reply carries `snapshot.stepQuote` (`quoteId`, `total`, `stepType`,
`expiresAt`). Send the same body back with that `quoteId` on the `RUN_CONFIRMED_STEP` bridge
(`CONFIRMED_STEP_RESULT`); a `quoteId` body sent as an ordinary submit is refused. A quote is
single-use and expires after 15 minutes. Only a **single** estimate carries `stepQuote` — a
batch estimate stores nothing, so its cells never do. Where a quote would be granted, the
estimate **fails instead** (`{ workflowId: 'failed', status: 'failed', error }`) for a training
`$type` in any casing (`a training step type cannot run as a confirmed step — use kind:'training'`) and for an
`input` that is not plain JSON (`a confirmed step needs plain JSON input (objects, arrays,
strings, finite numbers, booleans, null) — <path> is <what>`; the suffix varies, so match on
the text before the dash). Each confirmation is its own job, so a
`submission-unconfirmed` result — the outcome is unknown — must never be retried automatically:
a retry is a new, separately charged job. Page apps only, `ai:write:budgeted`, behind the host
flag `app-blocks-confirmed-step` (off by default), and refused for development, dev-tunnel and
review tokens — so it is exercised against the mock host, not `dev:live`. Use it through
`@civitai/blocks-react`'s `useRunConfirmedStep()`.

**Over budget: `overBudget` and `budget`.** A pass-through `step` or `kind: 'workflow'` estimate
whose submit is certain to be refused for budget (`insufficient buzz budget`) carries
`snapshot.overBudget: true` and `snapshot.budget`, the limit it was judged against (the
per-call budget for a step, the whole-workflow ceiling for a workflow). It is still a priced
estimate; show it beside the price and do not offer to spend. The fields are omitted when the job
fits, when a `stepQuote` applies, and on hosts that predate civitai/civitai#10971. A page app's
per-call budget comes from its manifest's `page.buzzBudgetPerGen`, clamped to the platform cap
(5,000): declare it well above the largest single job the app submits. A step above that cap, or a
`kind: 'workflow'` above its per-call limit, cannot run from an app whatever the manifest declares.

**3D outputs.** A step that produces 3D models (`polyGen`) still lists every model url in
`snapshot.imageUrls`; `snapshot.model3dOutputs` (and the same field on an `AppWorkflow` row)
labels them. Omitted when there are none.

```ts
import type { BlockModel3dOutput, BlockWorkflowSnapshot } from '@civitai/app-sdk/blocks';

// `format` is the model's file format; `variant` is the output it came from.
function pickModel(
  snapshot: BlockWorkflowSnapshot,
  format: string,
  variant: string,
): BlockModel3dOutput | undefined {
  return snapshot.model3dOutputs?.find((m) => m.format === format && m.variant === variant);
}

const mesh = pickModel(snapshot, 'glb', 'model');
const rigged = pickModel(snapshot, 'fbx', 'riggedFbxModel');
```

`WorkflowBodyTraining` (`kind: 'training'`) is the **quoted** way to train: an ai-toolkit LoRA
run on images the viewer uploaded through the host, mirroring the host's
`blockTrainingBodySchema` (civitai/civitai#5434, #6461). Its dataset is `items: [{ air, caption }]`
(`BlockTrainingDatasetItem`; at most `BLOCK_TRAINING_DATASET_MAX_ITEMS` items and
`BLOCK_TRAINING_CAPTION_MAX_CHARS` caption characters, one blob at most once). There is no `maxBuzz` and no timeout — the
`estimate` reply carries `snapshot.trainingQuote` (`quoteId`, `total`, `imageCount`,
`expiresAt`), and the run starts only through the `RUN_TRAINING` bridge, after the viewer
confirms that price in Civitai's own dialog. A confirmed run may exceed the token's per-call
budget, up to `BLOCK_TRAINING_MAX_BUZZ_PER_RUN` (5,000). Page apps only, `ai:write:budgeted`,
behind the host flag `app-blocks-training-kind` (off by default), and refused from development
and review sessions. The images are uploaded over `OPEN_IMAGE_UPLOAD { purpose: 'trainingData' }`,
which replies `IMAGE_UPLOAD_RESULT { selected: { images: [{ air }] } }`, an AIR reference per image
(`BlockTrainingDataUploadResult`); the host refuses a run whose quote names a blob it did not
upload for the block, with the `BlockRunTrainingHostError` `training data not uploaded here`.
`PREPARE_TRAINING_DATASET` (the server-prepared dataset of civitai/civitai#5438) is removed from
the protocol. Use it through `@civitai/blocks-react`'s `useImageUpload({ purpose: 'trainingData' })`
and `useRunTraining()`.

`WorkflowBodyWorkflow` (`kind: 'workflow'`) submits **several orchestrator steps as one
workflow**, 1 to `BLOCK_WORKFLOW_MAX_STEPS` (8), through the same messages as every other kind.
A value anywhere in a step's `input` may be a `WorkflowStepRef`
(`{ $ref, path, default?, format? }`) naming `'$arguments'`, an **earlier** step's `name`, or an
earlier **unnamed** step by position (`'$0'`). A `name` starts with a lowercase
letter, uses only lowercase letters, digits, `_` and `-`, and is unique (the exact rule is on
`WorkflowBodyWorkflowStep.name`). `suppressOutput: true` marks an intermediate step whose
blobs are not surfaced. There is no `maxBuzz`: the ceiling is the app's per-generation budget × the
number of steps.

```ts
import type { WorkflowBody } from '@civitai/app-sdk/blocks';

const body: WorkflowBody = {
  kind: 'workflow',
  arguments: { prompt: 'a lighthouse at dusk' },
  steps: [
    {
      name: 'draw',
      $type: 'imageGen',
      input: {
        engine: 'google',
        model: 'nano-banana-2',
        prompt: { $ref: '$arguments', path: 'prompt' },
      },
      suppressOutput: true,
    },
    {
      name: 'cutout',
      $type: 'imageBackgroundRemoval',
      input: { image: { $ref: 'draw', path: 'output.images[0].url' } },
    },
  ],
};
```

- 🔴 **The estimate is not a maximum.** The orchestrator re-prices a step once the values it
  references are known and charges the difference.
- **A workflow the host cannot price has no estimate, but its submit still proceeds.** The
  estimate (and a batch-estimate cell) fails with no `cost` and `snapshot.errorCode`
  `workflow_quote_rejected` (the orchestrator refused the body; the same body will fail again),
  `workflow_quote_unavailable` (no usable answer; the one a retry can clear) or
  `workflow_quote_unpriced` (an answer without a price). The submit of the same body is reserved
  at the ceiling above — unless it contains a training step (refused without a quote on both, as
  on the single-step arm) or a `repeat` step at any depth (also refused on both, before any
  reservation, as `workflow_repeat_unbounded`; its `error` states the cause). An older host
  returns the ceiling as the estimate's `cost.total` instead of failing.
- **One author fee per workflow**, on the quoted base, itemised as `cost.authorFee` on the
  estimate. If the workflow bills more, the fee charged is held to the fee shown; a workflow that
  does not succeed has its whole fee reversed, even if earlier steps delivered output.
- **`repeat` over `arguments` only, at most 16 iterations** (`BLOCK_WORKFLOW_REPEAT_MAX_ITERATIONS`,
  nested repeats multiplied): `for.$ref` must be `'$arguments'` and `path` must name an array
  there. A `merge` step's `fields` entries each need a string `$ref` (an earlier step or
  `$arguments`) and a `reduce`. Repeat children appear in `snapshot.steps` as `<name>.<n>`. The
  velocity limit counts one unit per step, and a `repeat` one per iteration.
- `snapshot.steps` reports each step's `status`, `imageUrls`, `output` and `error`. A `failed`
  workflow can still carry `cost.total > 0` and usable `imageUrls`: steps that succeeded before
  the failing one stay charged.
- A refused body carries `snapshot.errorCode`: `workflow_step_denied` (a platform-internal
  `$type`), `workflow_ref_invalid` (a reference to the step itself, a later step, or nothing, or a
  step name that breaks the naming rules, or a malformed `repeat`/`merge`),
  `workflow_repeat_unbounded` (a `repeat` not over an array in `arguments`, or over 16 iterations,
  or a `repeat` with no price quote) or `workflow_too_many_steps`. The single-step pass-through arm refuses `repeat` outright.
- Requires a host that knows the kind; an older host refuses the body.

### `defineBlock` validator rules

**There is no rule list here, and that is the point.** `defineBlock` does not
maintain one: it compiles the vendored copy of the
[canonical schema](https://civitai.com/schemas/app-block/v1.json) with
[Ajv](https://ajv.js.org) and validates against **that**. Every `required`,
`enum`, `pattern`, bound, `additionalProperties` and `allOf` the canonical
expresses is enforced, and moves when the canonical moves. The schema is the
rule list; read it, or read the errors.

That is [#330](https://github.com/civitai/civitai-app-starters/issues/330)'s own
proposed fix. The previous implementation hand-mirrored the schema, and the
mirror diverged exactly as the issue predicted: it required 11 fields where the
canonical requires **five** (`blockId`, `version`, `name`, `contentRating`,
`scopes`), required `appId` — not a canonical property at all — and *required*
the SERVER-OWNED `iframe.src` that `civitai app submit` refuses, so it rejected
every `block.manifest.json` this repo ships.

On top of the schema, `defineBlock` applies exactly five extra rules, each
mirroring a server rejection the canonical states only in **prose**:

| Rule | The canonical prose it mirrors |
|---|---|
| a dev-set **`iframe.src`** is rejected | *"SERVER-OWNED. Do NOT set `iframe.src` — the platform assigns it."* The JSON-Schema `not` is deliberately absent; the top-level `allOf` `$comment` says the platform validator and the Go CLI reject it instead. |
| a dev-set **`trustTier`** is rejected | *"SERVER-OWNED … the platform assigns the trust tier during review."* Same shape. |
| **`iframe.sandbox`** rejects `allow-same-origin` and every `allow-top-navigation*` token | *"Never combine allow-same-origin with allow-scripts."* Top-navigation is refused because a block must route navigation through the `NAVIGATE` postMessage. |
| every **`scopeJustifications`** key must be a scope in `scopes` | *"The requirement is enforced imperatively by the manifest validator (not expressed as JSON-Schema conditionals here)."* |
| **`settings`** is validated against the W3 settings meta-schema | Not in the app-block schema at all — settings are validated server-side by `manifest-settings.meta.schema.ts`. |

Each is **strictly additive**: it can only reject a manifest Ajv accepted, never
relax a canonical rule. `test/manifest/divergences.test.ts` asserts exactly that
per entry — the fixture must be schema-VALID and `defineBlock`-REJECTED — and the
table and the fixture set must be the same set, so a sixth hand-written rule with
no entry fails the suite.

> **Passing is necessary, not sufficient**, and it is **not** a replacement for
> `civitai app validate` (the Go CLI's local pre-check against the same
> canonical). Run that before `civitai app submit`. `KNOWN_GAPS` in
> `src/manifest/defineBlock.ts` names each thing only the server can check —
> including one that cuts the *other* way: the canonical's sandbox description is
> an **allowlist** (*"Unverified tier allows only: allow-scripts, allow-forms"*)
> while the rule above is a denylist, so `allow-popups`, `allow-modals` and
> `allow-downloads` **pass here and may be refused at review**. The tier is
> assigned server-side, so it cannot be enforced locally.

**Where it runs.** Every scaffold that ships a `block.manifest.json`
(`starters/civitai-block-starter` and every `starters/examples/*` app) registers
`blockManifestPlugin` from `@civitai/app-sdk/vite` in its `vite.config.ts`. It
fires from Vite's `configResolved`, the one hook called on both the dev-server
and the build path — so `pnpm dev`, `pnpm dev:harness` and `pnpm build` all fail
loudly on a bad manifest, with the offending field path in the message. Add
`ajv` to your devDependencies (it is an optional peer):

```bash
pnpm add -D ajv
```

```ts
// vite.config.ts — drop this into your existing `defineConfig({ plugins: [...] })`.
import { blockManifestPlugin } from '@civitai/app-sdk/vite';

const plugins = [blockManifestPlugin()];
```

**On the dev server only**, the plugin also puts the manifest's `scopes` and
`storage` on the page (a `<script>` at the end of `index.html`'s `<head>`; `vite build` never
emits it). `@civitai/sdk` reads it in a dev-tunnel preview, where the host marks the
frame `storageMode: 'local-preview'` and `app.storage.collection(name)` is served by
an in-memory store that enforces these declarations — see "In a dev-tunnel preview"
in `@civitai/sdk`'s README. Nothing else of the manifest is exposed. Without the
plugin, a preview's document store refuses every call `local_preview_no_manifest`:
this plugin is the only way the manifest reaches `@civitai/sdk`.

### Web storage in a block (`@civitai/app-sdk/safe-storage`)

A published block is framed at its own origin, `https://<blockId>.civit.ai`
(on its run page, at its version path `/v/<sha>/`), where web storage, IndexedDB and the rest
work normally, scoped to the app
([Frame origin and browser storage](https://developer.civitai.com/apps/guide/concepts#frame-origin)).
Some frames are still sandboxed **without `allow-same-origin`**: an unverified block that
declares an `apps:storage:shared:*` scope, and the frame a moderator reviews a
block in. There the document has an *opaque origin* (`self.origin === 'null'`),
there is no origin to key web storage against, and the platform doesn't hand
back an empty store — merely **reading** the property throws:

```
SecurityError: Failed to read the 'localStorage' property from 'Window':
The document is sandboxed and lacks the 'allow-same-origin' flag.
```

> **The usual guard does not work here.** `typeof localStorage === 'undefined'`
> **also throws** in the sandbox — `typeof` still resolves the property and runs
> the throwing getter; only `typeof` of an *undeclared identifier* is safe.
> `'localStorage' in window` is the check that survives, and it returns `true`:
> the global exists, it's just unreadable.

Guarding your own call sites isn't enough anyway: **any dependency** that
touches storage unguarded takes the app down, and libraries routinely mislabel
the failure — one popular viewer catches the SecurityError and reports "your browser
does not support WebGL", so the app's own fallback never runs and the user
dead-ends on a wrong error message.

So the SDK repairs it for you. Importing `@civitai/app-sdk/blocks` (or
`@civitai/blocks-react`, which imports it) installs a spec-shaped in-memory
`Storage` over `localStorage` / `sessionStorage` — **only** when a real
round-trip probe shows they're unusable. Rules:

- **No-op where storage works.** A healthy `Storage` is never replaced, and its
  contents are never read or written (beyond a probe key it removes).
- **No-op where storage is absent** (Node / SSR / workers). Nothing is
  fabricated, so `typeof localStorage === 'undefined'` feature detection keeps
  working server-side.
- **Idempotent**, and safe to call as often as you like.
- **Never loses readable data.** A store that reads fine but refuses writes (a
  full quota, storage disabled) still gets replaced — writes have to stop
  throwing — but the fallback **inherits its entries first**, so the shim can't
  shadow a live session.
- **Never throws.** It installs at import, so an error escaping it would reject
  `import '@civitai/app-sdk/blocks'` and take the whole block down. Even a
  revoked `Proxy` or a throwing getter sitting on `localStorage` is classified,
  not propagated.
- The fallback is **session-scoped** — nothing survives a reload. That's the
  honest semantic at an opaque origin. Even at a real origin, treat storage as a
  cache (browsers may evict it); use the
  document store (`app.storage.collection(name)` in `@civitai/sdk`) for anything
  durable.

Most apps need to do nothing. Two cases where you reach for it explicitly:

```ts
// 1. A dependency reads storage while its module EVALUATES, and it's imported
//    before anything from the SDK. Import statements are hoisted above every
//    statement, so only another import can win the race — put this first in
//    your entry file.
import '@civitai/app-sdk/safe-storage';
```

```ts
// 2. Right before dynamically importing such a dependency.
import { installSafeStorage } from '@civitai/app-sdk/blocks';

installSafeStorage(); // no-op if already healthy
const { Viewer } = await import(viewerModuleSpecifier);
```

`installSafeStorage(scope?)` returns `{ localStorage, sessionStorage }` — `true`
for each global it actually replaced. `createMemoryStorage()` is exported too,
if you want the standalone `Storage` work-alike.

### Nested documents

🔴 **A nested `<iframe src="…">` pointing at your own bundled content cannot
load, and no manifest change fixes it** — the static host stamps
`frame-ancestors` (Civitai's own sites only) + `X-Frame-Options` on every path
it serves, so a frame whose ancestors include your block's origin, opaque or
real, is refused. The full derivation, the dated external browser matrix (an
observation of the platform — nothing in this repo verifies it) and the known
limits
are in one place: the header of
[`src/blocks/nestedDocument.ts`](src/blocks/nestedDocument.ts).

**Prefer a single-document design.** An engine build (Defold, Unity WebGL,
Phaser) is a `<canvas>` plus a JS loader that normally mounts straight into the
document you hand it, which avoids the whole problem class.

When a separate document is genuinely required, fetch it and inline it as the
iframe's `srcdoc` — that frame (opaque when sandboxed, as below) carries no
response headers of its own:

```ts
import { fetchNestedDocument } from '@civitai/app-sdk/blocks';

const { srcDoc, baseHref } = await fetchNestedDocument({ src: '/game/index.html' });
// baseHref === 'https://<blockId>.civit.ai/game/'
const frame = document.createElement('iframe');
frame.setAttribute('sandbox', 'allow-scripts'); // your own; it does not inherit
frame.srcdoc = srcDoc;
```

The injected `<base href>` is the mechanism: a `srcdoc` document's base URL is
`about:srcdoc`, inheriting yours, so every relative `src=` in the fetched markup
would otherwise resolve to nothing. The base is the directory of the
**response's final URL**, so a redirect is followed rather than resolved one
directory too high. A document that already declares a `<base href>` has that
one resolved against the final URL and replaced — the base the parser uses is
always absolute. It is **not** a de-duplication: markup declaring two
`<base href>` tags comes back with two, the first (the only one a parser
honours) rewritten and the second left inert. Only real markup counts — a
`<base>` or a `<head>` inside a comment or an inline `<script>`/`<style>` body
is ignored, and tag names match case-insensitively.

**The returned string is NOT sanitized**, on purpose — it is your own markup and
scripts, verbatim, and stripping them would remove the thing the nested document
exists to run. Only pass a `src` you control. React callers want
`useNestedDocument()` from
[`@civitai/blocks-react`](../civitai-blocks-react/README.md).

### Can this workflow file run inline? (`checkComfyGraph`)

Almost no posted ComfyUI workflow can run as an inline `customComfy` graph:
they are saved in the editor's UI format, most use custom node packs, and
their loaders name models by local filename. `checkComfyGraph` answers from
the file alone, offline, so an app can disable "Run" and say why before any
Buzz is spent:

```ts
import { checkComfyGraph } from '@civitai/app-sdk/blocks';
import type { BlockResourceFileEntry } from '@civitai/app-sdk/blocks';

function runLabel(entry: BlockResourceFileEntry): string {
  const check = checkComfyGraph(entry);
  if (check.runnable) return 'Run';
  const reason = check.reasons[0]!;
  switch (reason.code) {
    case 'not-api-format':
      return 'Re-export this workflow with "Save (API Format)"';
    case 'custom-nodes':
      return `Needs custom nodes: ${reason.packs.join(', ') || reason.classes.join(', ')}`;
    case 'model-filenames':
      return `Models are named by file, not AIR: ${reason.inputs.map((i) => i.value).join(', ')}`;
    case 'too-many-nodes':
      return `Over ${reason.max} nodes`;
    case 'too-large':
      return `Over ${reason.max} bytes`;
  }
}
```

The reason codes are a closed set, in this order:

| `code` | Fires when | Extra fields |
|---|---|---|
| `not-api-format` | the entry is not ComfyUI API format (`format` is `ui` or `unknown`, or the graph does not have API shape). The next three are then not checked. | `format` |
| `custom-nodes` | a node class is outside the core list (API graphs, and the node lists of UI graphs and their subgraphs) | `classes` (the complete list of offending classes), `packs` (partial: only the `properties.cnr_id` values present on those nodes in the file, so UI graphs only, and a node saved without one adds no pack) |
| `model-filenames` | a loader input (`*_name`, e.g. `ckpt_name`, `unet_name`, `lora_name`, `vae_name`, `clip_name`, `control_net_name`; plus `model_file`, `text_encoder`; plus `name` on `ModelPatchLoader` and `existing_lora` on `TrainLoraNode`) holds a model filename (`.safetensors`, `.ckpt`, `.pt`, `.pth`, `.bin`, `.gguf`, …) rather than an AIR (`urn:air:…`) | `inputs` (`nodeId`, `classType`, `input`, `value`) |
| `too-many-nodes` | more than `BLOCK_INLINE_COMFY_MAX_NODES` (300) nodes | `nodes`, `max` |
| `too-large` | the graph as sent (each node reduced to `class_type` + `inputs`) serializes to more than `BLOCK_INLINE_COMFY_MAX_GRAPH_BYTES` (262144) | `bytes`, `max` |

The core-node list is generated by `scripts/gen-comfy-core-nodes.mjs` from one
pinned ComfyUI commit (recorded in the generated file's header), never edited
by hand: the node classes `nodes.py` registers in `NODE_CLASS_MAPPINGS`, plus
the classes each `comfy_extras` module it loads actually registers (through
`get_node_list` or `NODE_CLASS_MAPPINGS`; a class that is only defined, or
commented out of that list, is not included). Partner API nodes are not in it.

🔴 **The pin is a ComfyUI commit, not the worker's ComfyUI version.** The list
can name classes newer than the ComfyUI the generation worker runs, so a graph
that uses one gets `runnable: true` here and can still fail on the worker. The editor-only classes `Note`, `MarkdownNote`, `Reroute` and
`PrimitiveNode` are allowed in a UI graph, and never appear in an API one.

`runnable: true` means no known blocker was found, not that the job will
succeed: the worker image decides which nodes exist, and the host still runs its
AIR-containment, entitlement and moderation gates on the body you submit.

Before you submit, two host limits this check does not cover (the second only
on one path):
- **Strip per-node extras.** The host's node schema is strict: a node carrying
  anything besides `class_type` and `inputs` (an export's `_meta`, for
  instance) is rejected. `too-large` already measures the graph without them.
- **Calling the REST routes directly caps the whole request at 256 KB of
  UTF-8.** If you call `POST /api/v1/blocks/workflows/estimate` or `/submit`
  yourself with a block token, a larger body is refused with a 413. That body
  holds `resources`, `prompt` and the rest as well as the graph, so a graph
  just under `BLOCK_INLINE_COMFY_MAX_GRAPH_BYTES` can still be refused there.
  A page app using the hooks goes through the host bridge instead, which has
  no such 256 KB request cap; the graph cap itself still applies.

🔴 **A Comfy estimate is a ceiling, never a price.** Estimating a `customComfy`
body returns your `maxBuzz` as `cost.total`, and billing settles to the real GPU
time after the run. Show it as "up to N Buzz".

### Sampler options per model family (`fetchGenerationSamplers`)

`params.sampler` on a `textToImage` body is a free string, and the valid names
depend on the model family: the SD families take `Euler a`, Chroma takes
`Euler`, Anima takes ComfyUI names such as `euler_ancestral`, and Flux.1 takes
no sampler at all. **A name the family does not offer is not refused.** The host
swaps in the family default, so a guessed sampler generates with a different one
and reports no error. Don't copy a list into your app. Read the one the on-site
generator renders:

```ts
import { fetchGenerationSamplers, resolveGenerationSampler } from '@civitai/app-sdk/blocks';

// hostOrigin: useHostOrigin(); token: useBlockToken().raw — any block token works, no scope needed.
const catalog = await fetchGenerationSamplers({ hostOrigin, token });

// checkpoint: the checkpoint you generate against — a model block's
// context.checkpoint (BlockCheckpointInfo), or a page block's Checkpoint pick.
const lookup = resolveGenerationSampler(catalog, {
  baseModel: checkpoint.baseModel,
  modelVersionId: checkpoint.versionId,
});
if (!lookup.known) {
  // The platform has no answer for this model (lookup.reason). Keep a free-text field.
} else if (lookup.sampler === null) {
  // The generator shows no sampler control for this model: send no `sampler`.
} else {
  // A drop-down: lookup.sampler.options ({ value, label }[]), preselect lookup.sampler.default.
}
```

The route is `GET /api/v1/blocks/generation-samplers`. It returns
`{ ecosystems, baseModels }`:

- `ecosystems[key]` is `{ sampler, byModelVersion }`, keyed by ecosystem key.
  `sampler` is `{ options, default }` or `null`. `byModelVersion[versionId]`
  overrides it for model versions that select a different graph variant; today
  that is HiDream Full, which offers `UniPC` while the rest of HiDream has no
  sampler.
- `baseModels[name]` maps a base model name (`SDXL 1.0`, `Flux.1 D`, …) to its
  ecosystem key.

`resolveGenerationSampler` applies them in this order:

1. With `baseModel`, it finds the family, then that family's override for
   `modelVersionId`, and otherwise the family's control. This matches the host,
   which picks the graph by the checkpoint's base model and version.

🔴 **Pass the CHECKPOINT, not a LoRA.** The host keys the sampler on the
checkpoint it generates against. A LoRA pick carries its own `baseModel` and
`versionId`, and a LoRA install's resolved checkpoint can belong to a different
family, so looking up the LoRA can show the wrong list. The host then swaps a
sampler from that list for the checkpoint family's default.
2. With only `modelVersionId`, it uses the override that lists that version.
   A version with no override needs `baseModel`.

An override of `null` means that version has no sampler. It does not fall
through to the family.

🔴 **Unknown is not "no sampler".** A family the platform could not determine
is absent from `ecosystems`, never `null`, and the platform maps no base model
to it. `resolveGenerationSampler` reports that as `{ known: false, reason }`,
and that arm has no `sampler` property, so TypeScript makes you narrow on
`known` first. The reasons are:

- `base-model-not-in-catalog`: the base model is not in `baseModels`. This is
  what a family the platform could not determine looks like, as well as a base
  model the platform does not map at all.
- `family-not-in-catalog`: the base model maps to a family missing from
  `ecosystems`. The platform does not send that combination. You get it when
  `parseGenerationSamplers` dropped a family it could not read, or from a
  catalog you built yourself.
- `base-model-required`: only a version id was given and it has no override.

**On a platform without the route**, `fetchGenerationSamplers` throws
`GenerationSamplersError` with `code: 'unsupported-platform'`, after the host
answers `404`. It never resolves to an empty catalog, which would read as "no
family has a sampler". The other codes are:

- `unauthorized` (`401`/`403`, a bad or expired block token);
- `http-error` (any other non-2xx);
- `invalid-response` (a 2xx that is not the catalog);
- `network-error` (the fetch itself failed).

An abort before the response arrives rejects with the `AbortError`. An abort
while the body is being read surfaces as `invalid-response`.

### Version compatibility

| `@civitai/app-sdk` | adds (blocks surface) |
|---|---|
| `0.87.0` | `fetchGenerationSamplers` / `resolveGenerationSampler` / `parseGenerationSamplers` / `GenerationSamplersError`: the on-site generator's sampler options per model family (needs a platform that serves `GET /api/v1/blocks/generation-samplers`) |
| `0.80.0` | `checkComfyGraph` — pre-spend check that a workflow file can run as an inline `customComfy` graph; `BLOCK_INLINE_COMFY_MAX_NODES` / `BLOCK_INLINE_COMFY_MAX_GRAPH_BYTES` |
| `0.57.0` | `fetchNestedDocument` / `NestedDocumentError` — the `srcdoc` escape hatch for embedding your own bundled documents |
| `0.27.0` | `@civitai/app-sdk/safe-storage` — opaque-origin `localStorage`/`sessionStorage` shim, auto-installed by the `blocks` subpath |
| `0.24.0` | `QUERY_APP_WORKFLOWS` / `CANCEL_APP_WORKFLOW` messages + the `AppWorkflow` type (app generator subqueue, PR #3164) |
| `0.7.0` | `CANCEL_WORKFLOW` / `WORKFLOW_CANCELED` messages (real cancel, gotcha #51) |
| `0.6.0` | `APP_STORAGE_*` messages, `ManifestSettings` types |
| `0.5.0` | settings types, earlier message set |

Pair with `@civitai/blocks-react` at the matching minor (it peer-depends on this
contract). See the blocks-react README's compatibility table.

## Minimal usage example

```ts
import {
  buildAuthorizeUrl, generatePkce, generateState,
  exchangeCode, fetchMe,
  TokenScope, bitmaskFromScopes,
  sealCookie, unsealCookie, buildSetCookieHeader,
  createOrchestratorClient, buildTextToImageBody,
  estimateWorkflow, submitWorkflow, pollWorkflow,
} from '@civitai/app-sdk';

// 1. Kick off OAuth login from your server-side handler
const { verifier, challenge } = generatePkce();
const state = generateState();
const scope = bitmaskFromScopes(['AIServicesWrite', 'BuzzRead', 'UserRead']);

// Persist { verifier, state, scope } against the user's session — e.g. in an
// encrypted cookie sealed with `sealCookie`. Then redirect to:
const authorizeUrl = buildAuthorizeUrl({
  clientId: process.env.CIVITAI_CLIENT_ID!,
  redirectUri: 'https://your-app.com/api/auth/callback/civitai',
  scope,
  state,
  codeChallenge: challenge,
});

// 2. In your callback handler, exchange the code for tokens
const tokens = await exchangeCode({
  clientId: process.env.CIVITAI_CLIENT_ID!,
  clientSecret: process.env.CIVITAI_CLIENT_SECRET, // omit for public clients
  redirectUri: 'https://your-app.com/api/auth/callback/civitai',
  code: codeFromQuery,
  codeVerifier: verifierFromSealedCookie,
  fallbackScope: scope, // used if the response's `scope` is absent or unreadable
});

// 3. Store tokens in an encrypted httpOnly cookie
const sealed = sealCookie(JSON.stringify(tokens), process.env.SESSION_SECRET!);
const setCookie = buildSetCookieHeader('civ_session', sealed, { maxAge: 3600 });

// 4. Use the token to make orchestrator calls
const client = createOrchestratorClient({ accessToken: tokens.access_token });
// fetchMe returns `unknown` — narrow it to the fields you read. Note `/api/v1/me`
// does NOT include Buzz balance; use `fetchBuzzAccount` (needs `BuzzRead`) for that.
const me = (await fetchMe({ accessToken: tokens.access_token })) as { username: string };
console.log(`Hi ${me.username}`);
```

> **Two base URLs.** The OAuth endpoints moved to a standalone auth hub, so
> `buildAuthorizeUrl` / `exchangeCode` / `refreshToken` / `revokeToken` default
> `baseUrl` to `https://auth.civitai.com`, while `fetchMe` (`/api/v1/me`) and
> `fetchBuzzAccount` (buzz tRPC) default to `https://civitai.com`. Pass an
> explicit `baseUrl` to each call only when targeting a local / self-hosted
> instance (e.g. a dev auth hub vs a dev main app).

> **Failed orchestrator calls are logged, and you choose where.** Before it
> throws `OrchestratorError`, `callOrchestrator` (which `estimateWorkflow`,
> `submitWorkflow`, `getWorkflow` and `pollWorkflow` all use) logs one line
> with the method, path, status text and the first 500 characters of the raw response body.
> That body can echo what you submitted, such as the user's prompt. By default
> the line goes to `console.error`. Pass `logger: { error: (...args) => … }` to
> `createOrchestratorClient` to send it to your own logger, or `logger: null`
> to keep it out of your logs entirely. The thrown error still carries `status`
> and `body` either way.

> **`fallbackScope`, and what happens to a `scope` we cannot read.** Civitai's
> token endpoint returns `scope` as a decimal bitmask in a JSON *string*
> (`"scope": "114689"` — see the
> [endpoint reference](https://developer.civitai.com/site/oauth/endpoints)),
> matching the decimal `scope` `buildAuthorizeUrl` puts on the authorize URL,
> and that is what `exchangeCode` / `refreshToken` read. Anything that is not a
> whole number in `[0, 2**31-1]` is **not** used: `Number()` of
> [RFC 6749 §5.1](https://datatracker.ietf.org/doc/html/rfc6749#section-5.1)'s
> space-delimited form is `NaN`, and `NaN & anything` is `0`, so `hasScope()`
> would answer `false` for every scope and tell a user who just consented that
> they granted nothing. A wrong *type* is rejected on the same grounds:
> `Number(['65537'])` is `65537` and `Number(true)` is `1` (i.e.
> `TokenScope.UserRead`), so an un-guarded coercion would invent a
> valid-looking grant rather than fail. Such a value is replaced by
> `fallbackScope` and a warning naming the value received — not an exception,
> which on the token path would turn a degraded-but-working session into a hard
> login failure.
>
> Pass `fallbackScope: REQUESTED_SCOPES` on exchange and
> `fallbackScope: tokens.scope` on refresh — without it, either case resolves to
> `0`, and a caller that persists the whole refreshed token blob would lock the
> user out of features their token still grants. `fallbackScope` must itself be
> a whole number in `[0, 2**31-1]`; `NaN` (what `Number(stored.scope)` gives you
> on a half-populated store — and `??` does not catch it), a negative, a
> fraction or an over-ceiling value is **discarded in favour of `0`** with its
> own warning, rather than being handed back as the scope.
>
> **The two fallback paths are not equally sound.** An **omitted** `scope` is
> not a fault at all: RFC 6749 §5.1/§6 make it optional *precisely when the
> grant matches the request*, so the requested scope is the granted scope and
> `fallbackScope` is exactly right — that path is silent. A **present but
> unreadable** `scope` carries no such guarantee: the server is describing the
> grant in terms this SDK cannot read, and it may be a *reduced* grant, so
> falling back to the requested scope can **over-state** what the user granted.
> All four starters render `scopesFromBitmask(tokens.scope)` to the user as
> "Granted scopes", so the over-statement is user-visible. It is a deliberate
> trade (`0` and a thrown error are both worse here), which is why this path
> always warns — if you gate anything security-relevant on `tokens.scope`,
> treat that warning as "re-authenticate", not as noise.

```ts

// 5. Estimate cost, then submit
const body = buildTextToImageBody({ prompt: 'a fox' }, { tags: ['my-app'] });
const estimate = await estimateWorkflow(client, body);
console.log(`This will cost ${estimate.cost?.total ?? 0} Buzz`);
// ...show to user, get confirmation...
const submitted = await submitWorkflow(client, body);
const finished = await pollWorkflow(client, submitted.id, { timeoutMs: 30_000 });
```

`pollWorkflow` is a real **long poll**: it sends the orchestrator's `?wait=<seconds>` parameter (20s per attempt by default) so the request returns the moment the workflow ends, and re-arms across each 202 until the `timeoutMs` budget runs out. On the budget above that is ~2 requests rather than ~30. Pass `waitSeconds: 0` for the older immediate-read-per-`intervalMs` behaviour, and keep `timeoutMs` under your platform's request budget on serverless (see PORTING.md).

The starters in `civitai/civitai-app-starters` wire this into framework-specific route handlers (Next.js App Router, SvelteKit `+server.ts`, Hono inside a Vite-built PWA). Read those for end-to-end reference implementations.

## Choosing a workflow step type

The orchestrator is a workflow API: each request submits a list of typed steps. `WORKFLOW_STEP_TYPES` is the in-code catalog of every step `$type` it accepts, with a one-line description for each — `textToImage`, `imageGen`, `videoGen`, `comfy`, `customComfy`, `textToSpeech`, `aceStepAudio`, `transcription`, `imageUpscaler` among them (58 in total).

The catalog is pinned to the orchestrator's published OpenAPI spec two ways — an offline unit test against a transcribed copy of the spec's `WorkflowStepTemplate` discriminator mapping, and a CI job (`pnpm check:catalogs`) that re-fetches the live spec and diffs it. If a `$type` is listed here, the orchestrator accepts it.

Find the step you want, then pick a builder:

| Step type | Builder | When |
|---|---|---|
| `textToImage` | `buildTextToImageBody` | Diffusion checkpoints (SDXL / Flux.1 / Pony / SD1.5) via AIR URN |
| `imageGen` | `buildImageGenBody` | Engine-routed image gen — hosted third-party APIs (e.g. Nano Banana, Gemini, GPT-Image, Flux.1 Kontext, Seedream) and self-hosted engines (e.g. SDCpp, Comfy graphs). `IMAGE_GEN_ENGINES` is the authoritative list; this row is illustrative and deliberately not exhaustive. |
| Any other (`videoGen`, `comfy`, `textToSpeech`, `transcription`, …) | `buildWorkflowBody` | Generic single-step envelope — pass `{ $type, input }`, the SDK adds `name`/`timeout` defaults. |

For multi-step workflows, hand-build `{ tags?, steps: [step1, step2, ...] }` — no special envelope work beyond a JSON array.

**Reference-image gen (the Nano Banana / Gemini / Kontext use case):**

```ts
import { buildImageGenBody, estimateWorkflow, submitWorkflow } from '@civitai/app-sdk/orchestrator';

const body = buildImageGenBody({
  engine: 'google',
  model: 'nano-banana-2',
  prompt: 'turn this person into a cartoon sticker',
  images: ['data:image/png;base64,...', 'https://example.com/style-ref.jpg'],
  aspectRatio: '1:1',
  numImages: 1,
  resolution: '1K',
}, { tags: ['my-app'] });

const estimate = await estimateWorkflow(client, body);
console.log(`This will cost ${estimate.cost?.total ?? 0} Buzz`);
const submitted = await submitWorkflow(client, body);
```

Per-engine input shapes (`aspectRatio`, `resolution`, `numImages`, etc.) come from the OpenAPI spec at <https://orchestration.civitai.com/openapi/v2-consumers.json> — `ImageGenInput` is intentionally pass-through so new engine fields work without an SDK release.

## Typed step shapes (`@civitai/app-sdk/orchestrator/steps`)

`WORKFLOW_STEP_TYPES` tells you which `$type`s exist; the body builders above take `input: unknown`. This subpath is the other half: the real per-step input shapes, keyed by wire `$type` over the orchestrator's own generated client (`@civitai/client`) so they come from codegen rather than by hand.

It is **type-only** — every export is a `type`, the built `dist/orchestrator/steps.js` is an empty module, and bundling it yields 0 bytes. Nothing is added to your runtime.

```ts
import { createOrchestratorClient, estimateWorkflow, submitWorkflow } from '@civitai/app-sdk/orchestrator';
import type { TypedWorkflowTemplate, WorkflowStepTemplateFor } from '@civitai/app-sdk/orchestrator/steps';

declare const accessToken: string;
const client = createOrchestratorClient({ accessToken });

// Fully typed — `$type` is a literal, and `input` is checked field by field.
// `cfgScale` and `seed` are REQUIRED on `textToImage`, which is easy to miss
// when hand-writing the body.
const step: WorkflowStepTemplateFor<'textToImage'> = {
  $type: 'textToImage',
  name: 'step_0',
  timeout: '00:10:00',
  input: {
    prompt: 'a fox in the snow',
    model: 'urn:air:sdxl:checkpoint:civitai:101055@128078',
    cfgScale: 5,
    seed: 1234,
    width: 1024,
    height: 1024,
  },
};

const body: TypedWorkflowTemplate = { steps: [step], tags: ['my-app'] };
const estimate = await estimateWorkflow(client, body);
const submitted = await submitWorkflow(client, body);
```

What it exports:

| Export | What |
|---|---|
| `WorkflowStepTemplates` | `$type` → template type, for 47 of the catalog's 58 step types. Keyed by the WIRE name, which the generated type names don't always match (`model3DPreview` → `Model3dPreviewStepTemplate`). |
| `WorkflowStepTemplateFor<'videoGen'>` | One step's template. |
| `WorkflowStepInputFor<'videoGen'>` | One step's `input` shape, without needing the generated `*Input` name. |
| `AnyWorkflowStepTemplate` | Discriminated union of all 47 mapped templates — `Extract<…, { $type: 'comfy' }>` and exhaustive `switch` work. `@civitai/client`'s base `WorkflowStepTemplate` has `$type` as a bare `string`, so it narrows nothing. |
| `TypedWorkflowTemplate` | The submit envelope with `steps` narrowed to that union. Pass it straight to `submitWorkflow` / `estimateWorkflow`. |

> 🔴 **The map is not total over the catalog, and that is the expected state.** `WORKFLOW_STEP_TYPES` documents 58 `$type`s; this map covers 47. The 11 with no generated template in the pinned `@civitai/client` are `archiveExtraction`, `audioModeration`, `imageScanning`, `liveTextToSpeech`, `liveTranscription`, `merge`, `multimodalEmbedding`, `preprocessVideo`, `promptModeration`, `soniloAudioGen`, `yuE2`, and `WorkflowStepTemplateFor<…>` is a compile error for each of them.
>
> The two surfaces move independently: the catalog tracks the **live** orchestrator spec (a daily job syncs it), while these types come from `@civitai/client`, which is frozen at `0.2.0-beta.98` and will receive no further releases (see "Installing the peer"). So the gap will not close through a `@civitai/client` release; it changes only if this subpath's types source does. The gap is never silent — `test/orchestrator/step-templates.test-d.ts` carries it as a `never` ledger plus one `@ts-expect-error` per gap `$type`, and `test/orchestrator/step-count-prose.test.ts` derives all four numbers (58, 47, 11, and the names) from `WORKFLOW_STEP_TYPES` and the map's own AST, then fails if this paragraph or its twin in `src/orchestrator/steps.ts` disagrees by one character.

The generated `*StepTemplate` and `*Input` types are **not** re-exported individually. Using this subpath already requires `@civitai/client` installed, so if you want one by name, import it straight from there — `import type { TextToImageStepTemplate } from '@civitai/client'`.

In practice `WorkflowStepTemplateFor<T>` and `WorkflowStepInputFor<T>` are the better route: they take the wire `$type` you already have, rather than the generated name you would otherwise have to go look up (`model3DPreview` → `Model3dPreviewStepTemplate`).

### Installing the peer

`@civitai/client` is an **optional peer dependency**, not a dependency: `@civitai/app-sdk` has an empty `dependencies` and this keeps it that way for every app that doesn't want the step types. Install it only if you import this subpath:

```sh
pnpm add -D @civitai/client@beta
```

> 🔴 **`@civitai/client` is frozen, and this subpath intentionally stays on it.** The package was renamed to `@civitai/orchestration-client`; npm marks `@civitai/client` deprecated ("Moved to @civitai/orchestration-client"), and `0.2.0-beta.98` under the `beta` tag is its last release. It remains installable and works as documented here. This subpath's types import the module name `@civitai/client`, so installing only `@civitai/orchestration-client` does **not** satisfy it: the guard below reports exactly as if the peer were missing. Keep `@civitai/client@beta` installed for these types. If you want step types generated from the renamed client, `@civitai/sdk` (a separate package in this repo) types its orchestration steps from `@civitai/orchestration-client`.

> 🔴 **Use the `beta` tag, not `latest`.** `@civitai/client`'s npm `latest` dist-tag points at `0.1.1-beta.0`, roughly 97 betas behind the `beta` tag the orchestrator is actually generated against — and missing most of the step types above. A plain `pnpm add @civitai/client` installs the stale one with no error; the first symptom is `TextToImageStepTemplate` not existing.

> 🔴 **If the peer's types don't resolve, these types tell you — they used to just stop checking.** The unresolved `@civitai/client` import is in the SDK's shipped `steps.d.ts`, so `skipLibCheck: true` — the default for a TypeScript app, and set by every starter in this repo — suppresses the `TS2307` along with every other declaration-file diagnostic, and the types above degrade to an error type that behaves like `any`. Measured on a consumer with the peer uninstalled, against the subpath as it stood before the guard existed: **1 diagnostic** — a planted `const x: number = 's'` — on a project that also had a deliberately wrong `$type`. The wrong `$type` reported nothing.
>
> The subpath now carries a compile-time guard for exactly this. `keyof` over TypeScript's unresolved-import error type is `string | number | symbol`, not `any`, so `string extends keyof <template>` separates "resolved" from "not resolved" — it is `false` for all 47 generated templates (none has a string index signature; enumerated, not sampled) and `true` for the error type. When it fires, **all five exports above** collapse to a message type, so you get a `TS2322` **in your own file** naming the install command instead of silence. Same consumer with the guard: every annotation reports when the peer is missing, and when it is installed the output is the same, character for character, as the pre-guard build's. `test/orchestrator/steps-peer-guard.test.ts` pins both arms — and pins the export list itself, by reading the module's exported symbols through the TypeScript API and failing if any of them has no consumer file asserted to report, so a sixth export cannot arrive unguarded.

> 🔴 **Use `"moduleResolution": "Bundler"` for this subpath.** `@civitai/client@0.2.0-beta.98` is published with `"type": "module"`, no `exports` map, and extensionless relative re-exports (`export * from './generated'`), which Node's ESM resolution does not resolve. Under `NodeNext`/`Node16` the peer therefore degrades to the same error type *even when it is correctly installed* — measured: 1 diagnostic (the planted control alone) before the guard, and every annotation reporting afterwards. That arm is a test too, with the same directory compiled under `Bundler` as its control. Every starter in this repo, and this package itself, use `Bundler`.

### `currencies` is optional here, and required in the spec

`TypedWorkflowTemplate` makes `currencies` optional where the generated `WorkflowTemplate` has it required. The helpers in `@civitai/app-sdk/orchestrator` have never emitted it and every starter submits through them, so requiring it would break every existing caller for a field none of them sends.

The spec describes `currencies` as *"Limit the currencies that can be used to pay for this workflow."* — that is what the field does when it is **present**. What the orchestrator does when it is **omitted** is not verified, and the spec licenses no inference about it. Pass it explicitly if you want a workflow's payment scoped to particular currencies. This divergence is reasoned from the spec, this package's helpers and civitai's call sites — not from a live submit, which costs real Buzz.

### These are types, not permissions

A `$type` having a type here says nothing about whether you may submit it.

- **App Blocks** don't reach the orchestrator at all. A block posts a `WorkflowBody` to the host, which validates it server-side against its own schema. That contract is `@civitai/app-sdk/blocks` and is completely unaffected by this subpath.
- **Standalone apps / BFFs** submit directly with the user's OAuth token, and the orchestrator applies its own authorization. A body that compiles can still come back 400 or 403.

Several of the 47 exist to serve Civitai's own pipelines rather than third-party apps — `modelPickleScan`, `xGuardModeration`, `comfyNodepackSnapshot`, `qwenImageBench`, the `model*`/`media*` hashing and classification steps. They're in the consumer spec, so they're typed here. They are not an invitation.

`training` and `imageResourceTraining` are the exception: an App Block's host explicitly **allows** them on the pass-through arm (see `WorkflowBodyPassThroughStep` under Primitives above for the `maxBuzz` bound, and how a trained epoch is published). For a standalone app, the orchestrator's own authorization still decides.

Note that `WORKFLOW_STEP_TYPES` does **not** mark most of them: of its 58 entries exactly three — `comfyNodepackSnapshot`, `qwenImageBench` and `promptModeration` — sit under its "Platform internals" heading, and the rest are ordinary documented entries (`webScrape` even carries usage notes). The reason the platform steps are typed anyway is not that the catalog flags them as internal; it's that the catalog *documents* them, so skipping them would make `WorkflowStepTemplateFor<'training'>` a compile error for a step type the SDK documents — which is exactly what is live today for each `$type` the pinned client cannot type, and is why that gap is spelled out above rather than left to be discovered.

## Public vs. confidential clients

Civitai's OAuth server supports both:

- **Confidential** — your server holds `CIVITAI_CLIENT_SECRET`. Use this for any starter that has a server side at all (Next.js, SvelteKit, or PWAs with a BFF). This is what every current starter uses.
- **Public** — no `client_secret`, PKCE alone is the security boundary. Civitai's token endpoint supports CORS for browser-direct exchange. Useful for fully static PWAs. We don't currently ship a static-PWA starter; planned for a later milestone.

Pass `clientSecret` to `exchangeCode` / `refreshToken` / `revokeToken` for confidential, omit for public.

## Buzz mechanics (important)

When your app calls the orchestrator with a user's OAuth access token, the orchestrator debits **the user's Buzz**, not yours. This is the right tenant model for a third-party app, but it means:

1. **Request `AIServicesWrite` scope at consent time.** Without it the user can't grant their Buzz for generation.
2. **Show cost before spending.** Call `estimateWorkflow` first — it returns `cost.total` in Buzz without debiting. Display it. Let the user confirm.
3. **Show balance.** Request `BuzzRead` scope, then call Civitai's balance endpoint. Don't surprise users.
4. **Handle the cap-denial case.** Per-app spending caps (set by the user at consent and at Account → Connected Apps) can cause a successful `whatif` to be rejected at real submit time with a generic `BAD_REQUEST`. Treat that as "insufficient or denied" in your UI.

## TODOs / future work

- `scopes/index.ts` is hand-copied from `civitai/civitai`'s `src/shared/constants/token-scope.constants.ts`. Plan: replace with build-time codegen from `/.well-known/openid-configuration`.
- Add a `tokenStore/` abstraction so starters can plug in alternative storage (Redis, KV) without rewriting auth handlers.
- Static-PWA helpers for the public-client flow (browser-side token exchange via CORS, in-memory token storage, no refresh persistence).
