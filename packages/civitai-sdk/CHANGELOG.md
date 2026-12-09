# @civitai/sdk

## 0.40.0

### Minor Changes

- 9cd9307: The host reply ledger is refreshed from civitai/civitai f59c8c1271 (2026-12-09):

  - `request('VALIDATE_REMIX_SPEC', …)`, `request('OPEN_REMIX_PREVIEW', …)` and `request('SUBMIT_REMIX_APP', …)` now settle, with `REMIX_SPEC_RESULT` (`on`, `validation`), `REMIX_PREVIEW_RESULT` (`opened`) and `REMIX_SUBMIT_RESULT` (`result`). Before this release `request()` refused them as unknown to the host. The host answers them only for the Remix App Creator app with its feature flag on; any other app gets an error reply.
  - `OPEN_IMAGE_UPLOAD` lists `shared` on its success (beside `selected`) and on its cancelled reply, both optional: the host sends it only when the app asked to share.

## 0.39.0

### Minor Changes

- 64f0f5b: `BlockWorkflowSnapshot.cost` gains an optional `quoted?: number | null`: the orchestrator's quote for the generation, without the app fee, beside `total`, which is what the host reserves. They differ when a declared amount floors the reservation above the quote: a pass-through `step` with `maxBuzz: 250` quoted at 125 Buzz estimates as `{ total: 250, quoted: 125 }`, and settles at 125. Show `quoted + (authorFee ?? 0)` as the price when `quoted` is a number.

  It is sent on the `estimate()` (and `estimateBatch`) result of a pass-through `step`, a registered `step` and a `workflow` body by a host that supports it. It is `null` on a pass-through estimate the host could not quote, and absent everywhere else, including from an older host. Nothing changes for an app that does not read it.

  `@civitai/blocks-react`:

  - The inbound snapshot validator accepts `cost.quoted` as `null` or a finite number ≥ 0. A snapshot carrying any other value is rejected, the same rule `cost.authorFee` has.
  - The mock host's estimate now matches the real host. **Behaviour change:** a pass-through `step` estimate's `total` is `max(maxBuzz, costPerGen)`, the reservation, where it used to be `costPerGen`, and `quoted` carries `costPerGen`. Registered-`step` and `workflow` estimates also carry `quoted`. `generation.authorFee: false` (`?authorFee=off`) leaves `quoted` out, so you can test how your app handles an older host.

  `@civitai/sdk`: the workflow types copy picks up the field.

## 0.38.0

### Minor Changes

- 3b3eb18: Requires `@civitai/orchestration-client` `^0.3.0`, which is generated from the orchestrator's flattened spec. `StepTemplate` and `Step` are now that client's own discriminated unions (`WorkflowStepTemplateWritable` and `WorkflowStep`), so a step input field fed by an earlier step accepts a `{ $ref, path }` reference without a cast. The step-union generator and `check:steps` are gone.

  Nothing changes at runtime; the client is imported for types only. After upgrading, a typecheck can fail in three cases:

  - **Reading a field back off a step you built.** Request inputs now accept `T | StepReference`, so narrow before using one as a plain value (`typeof input.prompt === 'string'`). Building steps, and reading the workflows the orchestrator returns, are unaffected.
  - **A retired model's input.** Input types for models the orchestrator no longer runs (Mochi, Reve, Imagen 4, GPT Image 1, Gemini 2.5 Flash edit) are gone. Those requests already fail at the orchestrator; move to a current model.
  - **Your app also depends on `@civitai/orchestration-client` 0.2.x directly.** Its types no longer match the SDK's. Bump it to `^0.3.0` as well.

## 0.37.1

### Patch Changes

- 87367e2: Docs: a "Paid jobs: price, finishing, retries" note. `maxBuzz` on a `kind: 'step'` body is the least the host reserves, not a spend ceiling (the limit is `page.buzzBudgetPerGen`, reported by an estimate's `overBudget`); show "Finishing…" until the job's status is final (a finished job waiting for its rating reads `'processing'`) and never submit it again; mint one `idempotencyKey` per thing the viewer asked for and reuse it on every retry. The `WorkflowBodyPassThroughStep` JSDoc no longer calls `maxBuzz` the app's spend knob.

## 0.37.0

### Minor Changes

- 3353e5f: **An estimate says when its submit would be refused for budget: `BlockWorkflowSnapshot.overBudget` and `.budget`.** Additive and optional. Mirrors civitai/civitai#10971.

  civitai.com now adds `{ overBudget: true, budget }` to a pass-through `step` or `kind: 'workflow'` estimate whose submit is certain to be refused with `insufficient buzz budget`, and no viewer-confirmable `stepQuote` applies. `budget` is the limit `cost.total` was judged against: the token's per-call budget for a step, the whole-workflow ceiling for a workflow. The estimate still resolves with its price; show the flag beside it and do not offer to spend. A page app's per-call budget comes from its manifest's `page.buzzBudgetPerGen`, clamped to the platform cap (5,000), so declare it well above the largest single job the app submits; a step above that cap, or a `kind: 'workflow'` above its per-call limit, cannot run from an app whatever the manifest declares.

  - `@civitai/app-sdk/blocks` adds `BlockWorkflowSnapshot.overBudget?: true` and `BlockWorkflowSnapshot.budget?: number`.
  - `@civitai/sdk` picks up the same fields through its generated copy of the workflow types.
  - `@civitai/blocks-react`: the README's confirmed-step section names the flag. No code change.

  Both fields are absent when the job fits, on every other estimate kind, and on a host that predates civitai/civitai#10971, so nothing changes for code that does not read them.

## 0.36.3

### Patch Changes

- ee2cd0b: `createFakeStorage` (`@civitai/sdk/testing`) and the local storage preview built on it answer a document without `counters`, `marks` or `viewer`, as civitai.com does since civitai/civitai#11001. The client never read those fields, so app code is unaffected; only a test that inspects the fake's raw replies (`fake.calls[].response`) sees the change. The vendored storage contract is re-vendored to match.

## 0.36.2

### Patch Changes

- 56dba27: Docs: a published block is now framed at its own origin, `https://<blockId>.civit.ai`, where web storage works. The README storage sections and doc comments now name the frames that are still opaque: moderator review, and an unverified block that declares an `apps:storage:shared:*` scope. The safe-storage shim is still needed in those frames. The nested-document notes no longer assume an opaque origin. The `fetchNestedDocument` network-error message now says a URL cross-origin to the block's frame needs `Access-Control-Allow-Origin`.

## 0.36.1

### Patch Changes

- f26dc45: Docs: the "Multi-step workflows" example now defines `confirmSpend` as in-app UI (an inline Spend / Cancel row resolved by the viewer's press) instead of calling it undefined, and a note says native dialogs do nothing in a block frame: without `allow-modals`, which the unverified tier does not allow, `window.confirm`, `alert`, `prompt` and `print` return at once (`confirm` returns `false`), and a spend confirmed with `window.confirm` never runs. No code change.

## 0.36.0

### Minor Changes

- 5d0bef4: `app.storage.extended<Base, Ext>(name)`: reads an EXTENSION collection (a private collection declaring `extends: { from, collection }`) merged with the other app's collection it extends, key for key, through the import that covers it. It has `get`, `list` (driven by the base, or by this app's collection with `drive: 'extension'`), `putExtension`, `deleteExtension` and `orphans` (extensions whose base is gone). The base wins a field both carry. The first call reads `info()` once and refuses `collection_not_declared`, `extensions_not_supported` (a new LOCAL 404 code: `info` lists the collection without `extends`) or `sign_in_required` with `details.reason: 'extension_sign_in_required'` for a signed-out viewer. `StorageCollectionInfo` gains `extends?`. `createFakeStorage` takes `extensions` (the platform switch): off, the default as on civitai.com today and the rollback state, a collection declaring `extends` is served as plain private storage and `info()` names no base, so `extended()` refuses `extensions_not_supported`; `true` names each base so `extended()` merges. The dev-tunnel local preview runs with it on.

### Patch Changes

- 9e3f89d: `createFakeStorage`: `info()` declarations no longer carry `counters: []` or `marks: []`, as civitai.com stopped sending them (civitai/civitai#10590). Documents keep their empty `counters`, `marks` and `viewer` for SDKs before 0.33.

## 0.35.0

### Minor Changes

- b807a01: **`ViewerInfo.image` (`ViewerImage`): the viewer's avatar on `app.viewer`.** The host sends it when the token carries `user:read:self`. `{ url, nsfwLevel }` is the avatar, `{ restricted: true }` means it's withheld by the app's maturity ceiling or unrated, and `null` means no avatar. Optional and additive.

## 0.34.0

### Minor Changes

- 7e4c2c8: **A workflow snapshot can carry the rate limit that refused it: `BlockWorkflowSnapshot.rateLimit`.** Additive and optional.

  civitai.com now attaches `rateLimit` to a workflow refusal: the `failed` snapshot of an estimate, submit or cancel the limit turned away, and the `throttled` reply of a poll or cancel that a limit shed. It is the same retry metadata every other bridge error reply already carries: which limit, when to retry (`retryAfterSeconds`, `retryAt`) and, for a limit that publishes them, its counts.

  - `@civitai/app-sdk/blocks` adds `BlockWorkflowSnapshot.rateLimit?: RateLimitMeta` and exports the `RateLimitMeta` type.
  - `@civitai/sdk` picks up the same field through its generated copy of the workflow types. The root `RateLimitMeta` export is now that copy, which has the same shape as `BridgeError.rateLimit`.
  - `@civitai/sdk`'s `ApiError` gains `rateLimit?: RateLimitMeta`, parsed from a `429` body's `rateLimit`. This covers a REST workflow call refused with a `429`.

  The field is absent on a host that predates it and on every snapshot that was not refused, so nothing changes for code that does not read it.

## 0.33.0

### Minor Changes

- 9b39bf6: **BREAKING: the document store's tallies, server-side publish and the legacy key/value stores are removed.** civitai.com stopped serving all of them: counters, marks, their tallies and publish in civitai/civitai#10391 (2026-11-25), the legacy `app-storage` and `shared-storage` routes on 2026-11-10 (`410`). Each was `@deprecated` since 0.30.1. This is a breaking change shipped as a `0.x` minor: a `^0.32` range does not pick it up.

  Removed:

  - `collection().update` (every overload; the tally `PATCH` now answers `405`) and its types `StorageIncrementOp`, `StorageMarkOp`, `StorageUnmarkOp`, `StorageUpdateOp`.
  - `collection().increment`, `mark`, `unmark`, `publish` and `unpublish`, the types `StoragePublishRequest`, `StoragePublishSkipReason`, `StoragePublishResult`, `StorageUnpublishResult`, and the local error code `publish_unavailable`.
  - The tally fields: `StorageDocument.counters`, `.marks` and `.viewer`; `StorageCollectionInfo.counters` and `.marks`; `StorageLimits.rate.marksAndCountersPerMinute`. The list options `markedBy` and `mark`, and the `counter:<name>` / `mark:<name>` sorts.
  - The legacy key/value methods on `app.storage` (`get`, `set`, `delete`, `list`, `getQuota`) and `app.sharedStorage`, with their types (`StorageClient`, `StorageCallOptions`, `StorageKeyEntry`, `StorageListQuery`, `StorageListResult`, `StorageQuota`, `SharedStorageClient`, `SharedItem`, `SharedListQuery`, `SharedListResult`, `SharedStorageCallOptions`, `SharedValue`). `app.storage` is the document store only: `collection(name)`, `info()` and `mode`.
  - `@civitai/sdk/testing`: `createFakeStorage`'s `publish` option. The fake now answers the removed routes as civitai.com does (`PATCH` 405; counters, marks, `_publish` and `_unpublish` 404; `markedBy` / `mark` and tally sorts refused; a `write: "none"` collection read-only), as does the dev-tunnel local preview.

  `collection().mark` is removed entirely, `report` included: a report goes through `app.moderation.report`. civitai.com still answers `PUT …/:key/marks/report` as a report, but only for apps already built on SDKs before 0.30; `createFakeStorage` and the local preview answer it `404`, as every other mark.

  Works against today's server: a document reply's leftover `counters: {}`, `marks: {}` and `viewer` (and `info()`'s `counters: []`, `marks: []`, `marksAndCountersPerMinute: 0`), which civitai.com still sends for older SDKs, are ignored, as is any field the client does not name.

  Moving off them:

  - A vote, like or per-viewer entry is the viewer's own document in a viewer-keyed collection (`keyedBy: "viewer"` or `"parent+viewer"`): `getMine`, `putMine`, `deleteMine`. Count by listing with `keyPrefix: '<parent>:'`; there is no sort by count.
  - A report is `app.moderation.report({ collection, key, from? })`.
  - Publishing private documents: read them and `put` each shared copy.
  - The legacy stores: a `private` collection for per-viewer data, a `shared` one for cross-viewer data (https://developer.civitai.com/apps/guide/storage#moving-from-the-legacy-stores).

## 0.32.0

### Minor Changes

- 8fb2f1a: **`app.storage` can send the document store through the app-data service, when the host says so.** Additive: without the new init field nothing changes.

  - `BLOCK_INIT` gains an optional `appData: { url, slug }` (`@civitai/app-sdk` `BlockInitPayload`): the service's `https:` base URL and the app's blockId. The host sets it only for an app it has moved to the service, with a production token. Any other shape reads as absent. `initialize()` reads it once; a local preview (`storageMode: 'local-preview'`) wins over it.
  - With it, while the frame holds a block token (`token.kind === 'block'`, read on every call), `app.storage.collection(name)` (this app's own collections) and `app.storage.info()` go to `<url>/v1/apps/<slug>/collections/<name>/records[/<key> | /@me[/<parent>]]` and `<url>/v1/apps/<slug>/info`, with the same bodies. If the host switches the frame to an OAuth token, the next call goes to civitai.com again. A collection opened through an import (`{ from }`), `update` and the deprecated `increment`, `mark`, `unmark`, `publish` and `unpublish`, `app.moderation`, the legacy key/value methods and `app.sharedStorage` stay on civitai.com.
  - Read-your-writes, per collection: each collection remembers the highest `seq` a write to it was answered with, and its reads send that as `?minSeq=`. Another collection's write never raises it. Calls that go to civitai.com (`update`, `increment`, `mark`, `unmark`, and the list shapes sent there) carry no service floor, so a service read right after one can miss its change until the service's next poll of the store.
  - Retries: a read answered `503` with a `Retry-After` of at most 5 s is sent again, up to 3 times, unless its code is one no wait clears (`unkeyed`, `too_large`, `registry_off`). A write is resent only on `503 not_forwarded` (refused before it reached the store). `504 outcome_unknown` is never resent: that write may have landed. `401 block_token_spent` is read again with a fresh block token, once.
  - `getMany` has no route on the service: it sends keyed gets, at most 4 at once, in the order of `keys`, and stops at the first failure.
  - What the service's answers carry: a private collection's document has only `key` and `data`, so it reads as the viewer's own (`author: { kind: 'user', isViewer: true }`) at `version: 0`, with both timestamps at the epoch. `0` is never a stored version, so an `ifVersion` built from it is refused `version_conflict` rather than overwriting. A shared document's author has no `kind`, and reads as `{ kind: 'user', isViewer }`.
  - A private list comes back from the service whole, so the SDK pages it: key order, `limit` (default 25, at most 100) and a key cursor (`ka~~<key>` / `kd~~<key>`).
  - Transitional: a list with `where`, `markedBy` / `mark`, or a sort other than `key` / `-key` goes to civitai.com, which serves them; the service does not yet.
  - `StorageErrorCode` gains the service's codes: `not_forwarded`, `outcome_unknown`, `floor_not_met`, `block_token_spent`, `not_supported_here`, `stale_major`, and its read refusals (`token_not_exchangeable`, `invalid_token`, `exchange_refused`, `refused`, `revoked`, `capacity`, `token_capacity`, `cooling_down`, `not_live`, `stalled`, `ended`, `closed`, `failed`, `block_cache_full`, `unkeyed`, `not_resolved`, `unverifiable`, `not_private`). A read refusal whose code the service puts in `error` (it sends no `code` there) is a `StorageError` with that code.
  - New exported type: `AppDataService` (`BlockSnapshot.appData`).

## 0.31.0

### Minor Changes

- e520ce9: **A bridge call refused under a rate limit rejects with its `rateLimit` metadata.** This is additive.

  - `BridgeError` gains an optional `rateLimit` (`RateLimitMeta`): `retryAfterSeconds`, `retryAt`, `id` (the refusing limit, e.g. `apps.publish`), `kind` (`'product'` or `'abuse'`), and, for a limit that publishes them, `limit`, `used`, `remaining`, `windowSeconds` and `resetAt`. Only those fields are copied. If `retryAfterSeconds` or `retryAt` is malformed, no `rateLimit` is set.
  - A refusal that carries the metadata has the code `rate-limited`, whatever its message says. A refusal without it is classified from its message, as before.
  - The host sends the metadata on every bridge error reply from civitai/civitai#10367 on. On an older host, `rateLimit` is absent (not even an own property), and nothing else changes.
  - `kind` is informational: an `abuse` limit can carry counts too (the App Platform's tip and goods daily caps do), so branch on whether the counts are present, not on `kind`.
  - New exported types: `RateLimitMeta` and `BridgeErrorOptions`. `@civitai/sdk/testing`'s `fail(type, { code, message, rateLimit })` accepts the metadata, so an app can test how it handles the refusal.

## 0.30.1

### Patch Changes

- 3383afb: **The document store's tallies and server-side publish are marked `@deprecated`, pointing at viewer-keyed documents.** Types and JSDoc only; no call, request or reply changes.

  - `collection().update` (every overload) and its operator types `StorageIncrementOp`, `StorageMarkOp`, `StorageUnmarkOp` and `StorageUpdateOp` are deprecated. Counters, marks and the tally `PATCH` route are being removed from civitai.com. A vote, like or per-viewer entry is the viewer's own document in a viewer-keyed collection (`keyedBy`): use `getMine`, `putMine` and `deleteMine`, and count by listing with `keyPrefix`. A report goes through `app.moderation.report`.
  - `increment`, `mark` and `unmark` were already deprecated, but their notes pointed at `update`, which is now being removed too. They now point at viewer-keyed documents.
  - `publish`, `unpublish` and `StoragePublishRequest`, `StoragePublishSkipReason`, `StoragePublishResult` and `StorageUnpublishResult` are deprecated. Write the shared copies one by one with `put` / `delete` instead.
  - The tally fields are deprecated: `StorageDocument.counters`, `.marks` and `.viewer`, `StorageCollectionInfo.counters` and `.marks`, and the list options `markedBy` and `mark`. The `sort` docs now say `counter:<name>` / `mark:<name>` are deprecated, and that there is no sort by count.

## 0.30.0

### Minor Changes

- caf2955: **Viewer-keyed documents and the report API.** Both are additive; nothing existing changes.

  - **Viewer-keyed collections** (civitai/civitai#10216): a shared `write: "own"` collection that declares `keyedBy: "viewer"` (one document per viewer) or `"parent+viewer"` (one per viewer per parent key) gets three new collection methods, at `…/:collection/@me[/:parent]`, whose keys the server derives from the signed-in viewer:
    - `getMine(parent?)` → the viewer's document or `null`.
    - `putMine(data, { parent?, ifVersion? })` → exactly a `put` at the derived key (`ifVersion: 0`: only if absent).
    - `deleteMine({ parent?, ifVersion? })` → `{ deleted }`.
    - `parentOf(key)` reads the parent back from a `<parent>:<digest>` key (`null` otherwise); it never computes a key.
    - A `parent` is sent encoded and judged by the server (mode first, then its grammar: `invalid_parent`); only `''`, `.` and `..`, which no URL path can carry, are refused before sending with that code and reason.
    - `getMine` reads a 404 as "none yet" only on the server's exact `not_found` "document not found"; any other 404 rejects.
    - **Requires the civitai.com release that enables `keyedBy` for submit (civitai/civitai#10246).** Until it is live, `civitai app submit` refuses a manifest declaring `keyedBy`; the fake and the local preview already accept it.
    - **New:** `storageViewerKeyedRefusal(error)` types the new refusals by reason: `viewer_keyed`, `not_viewer_keyed`, `parent_required`, `parent_not_allowed`, `invalid_parent` (400), `viewer_keyed_closed` (403 `write_policy`), `viewer_keys_unconfigured` (503 `service_unavailable`) and `sign_in_required` (401, on a `…Mine` call).
    - `info()`'s `StorageCollectionInfo` gains optional `keyedBy` and `open`. New types: `StorageKeyedBy`, `ViewerKeyedOptions`, `StorageViewerKeyedRefusal`, `StorageViewerKeyedRefusalReason`.
  - **`app.moderation.report({ collection, key, from? })`** (civitai/civitai#10215): `POST /api/v1/blocks/moderation/reports` → `{ reported: true }`, idempotent, never a count. A host that does not serve it (an older release, or the per-app flag off) rejects with the new LOCAL code `report_unavailable` (404); a document that is not there stays `not_found`. A `{ from: undefined }`, and a `key` outside the server's key grammar (so it spends no report budget), are refused before sending. New types: `ModerationClient`, `StorageReportRequest`.
  - **Fake and local preview:** `createFakeStorage` serves `@me` with the server's rules and order (one document per viewer per parent, an opaque derived key, moderation of the parent and never the key), and the report API with `reports: true` (off by default, as on civitai.com). `viewerKeyedClosed` and `viewerKeysUnconfigured` reach the two switch refusals. A fake session has `moderation` beside `storage`. A dev-tunnel local preview serves both in the tab, sending nothing.

## 0.29.1

### Patch Changes

- 75036ec: **`BlockTextToImageParams.sampler` no longer documents a default of `'Euler'`.** Since civitai/civitai#8859 the host uses the model family's own default sampler when `sampler` is omitted (`Euler a` for the SD families), and sends none for a family with no sampler control. The doc comment now says so, and points at `fetchGenerationSamplers` for the names a family offers. Documentation only: no type or behaviour changes.

## 0.29.0

### Minor Changes

- cc14991: **A moderator's review preview sees the app's errors.** When the host lists `blockErrors:v1` in `BLOCK_INIT.capabilities` (civitai.com does on its review preview), `initialize()` forwards uncaught errors, unhandled promise rejections and `console.error` calls to the host as non-fatal `BLOCK_ERROR`s, exactly as it already does in a dev-tunnel preview: the same `source`, `stack` and `at` fields, the same redaction, truncation, 10-second dedupe and 20-a-minute limit.

  - The document store is unaffected: a review preview keeps the real routes. Only `storageMode: 'local-preview'` switches to the local store.
  - `BlockSnapshot` gains an optional `errorReports: true`, set only when the exact string is listed.
  - Every other host, and every production embed, sends nothing new.

## 0.28.0

### Minor Changes

- 824c107: **A picked generation source can come back as a private scanned image.** While Civitai requires the generation sources apps send to be scanned images on Civitai (the host's `app-block-source-scanned-rows` flag), the host copies a file picked through `useImageUpload({ purpose: 'generationSource' })`, or a single `useMediaUpload()` image, into a private, scanned image owned by the viewer, and answers with that image instead of the raw upload.

  - **Same API.** `open()` still resolves with `{ url, width, height }` (or `null` on dismiss), now typed `BlockUploadedGenerationSource`, which may also carry `imageId` and `ready` (see its docs).
  - **New type** (`@civitai/app-sdk/blocks`, re-exported by `@civitai/blocks-react`): `BlockUploadedGenerationSource` (`BlockGenerationSourceImageInfo` plus optional `imageId` and `ready`), now the `generationSource` return of `useImageUpload` and a member of `IMAGE_UPLOAD_RESULT.selected`. `BlockMediaUploadInfo` gains the same two optional fields.
  - **Transport:** the `IMAGE_UPLOAD_RESULT` and `MEDIA_UPLOAD_RESULT` validators accept both shapes.
  - **Mock host:** `cannedGenerationSourceUpload` and `cannedMediaUploads.image` accept `imageId` and `ready`, to answer as the host does with the flag on. The defaults are unchanged (the raw-upload shape).
  - **`@civitai/sdk`:** `host.openImageUpload({ purpose: 'generationSource' })` now passes `imageId` and `ready` through (`SourceImage` gains both, optional) instead of dropping them.
  - An older SDK keeps working: it passes the two fields through (or ignores them), and its source is the scanned image's url.

- 49f1a07: **Server-side storage publish.**

  - **`collection(to).publish({ from, keys, prune? })`** asks civitai.com to copy the viewer's own documents at `keys` (1 to 500) from a private collection into the shared collection `to`, authored by the viewer, in one transaction. Only new or changed documents are written; `skipped` reports `missing`, `not_author` and `hidden` keys; `prune` deletes the viewer's own copies whose key has no document in `from` (500 per call, `pruneIncomplete`); it is scoped by `from`, so with several private collections feeding one shared collection a prune from one deletes the others' copies. It spends its own budget (about 10 a day), never the shared write budget. **`collection(to).unpublish(keys)`** deletes the viewer's own copies in one transaction.
  - **Older hosts:** civitai.com serves publish behind a per-app flag (civitai/civitai, draft). A host without it answers as an unknown route, which the client reports as the new LOCAL code **`publish_unavailable`** (404); fall back to per-document writes.
  - A storage 429 already carries `details.retryAfter`, read by `StorageError.retryAfter`; the client never retries a refusal by itself.
  - **Mock host:** `createFakeStorage` serves `publish` and `unpublish` only with `publish: true`, with the server's rules and budgets (each publish call also spends one private-write/delete token, as on the server). Off by default, as on civitai.com, where both answer as an unknown route (`publish_unavailable`).

- cdfc2b7: **A training-data upload returns an AIR reference.** `useImageUpload({ purpose: 'trainingData' }).open()` resolves with `[{ air }]`, one AIR reference per uploaded image (or `null` on cancel). Pass each `air` as a `BlockTrainingDatasetItem.air`, as before.

  - **Breaking type change:** `BlockTrainingDataImage` is now `{ air: string }`; its `url` field is removed. An app that showed `url` as a thumbnail should show a placeholder instead.
  - **Transport:** the `IMAGE_UPLOAD_RESULT` validator requires only `air` on each training image. A `url` sent by an older host is ignored and not passed on.
  - **Mock host:** the default and canned `trainingData` uploads answer `{ air }` only.

### Patch Changes

- 4408fd1: **Deep links into app state, a share link, and a working Back button inside an app.** All additive.

  - **Versions.** The new types (`BlockShareLinkRequest`, `BlockShareLinkResult`, `BlockShareLinkMethod`, `search`/`hash` on `PageSlotContext`) ship in the `@civitai/app-sdk` minor this changeset produces (0.90.0 if it is released alone). `@civitai/blocks-react` imports only TYPES from it for this feature, so its runtime peer floor stays `>=0.57.0`. A TypeScript app that names those types needs that `@civitai/app-sdk` release or later.
  - **Old hosts.** A page host that predates this change sends no `search`/`hash`, and sends **no reply at all** to `SHARE_LINK`: its NACK path answers only types it declares. `useShareLink().share()` therefore rejects at once with `'unsupported on this host'` when the init context has no `search` field, instead of waiting out its 10-minute bound. A raw `request('SHARE_LINK')` caller must apply the same check.

  - **`search` and `hash` reach the app.** `PageSlotContext` gains optional `search` (`''` or `'?…'`) and `hash` (`''` or `'#…'`), and `ROUTE_CHANGED` carries both. The host reads them from its own URL and strips the query pairs it owns (`from`, `sl`, `src`). Everything else arrives byte-for-byte, uncapped.
    - `@civitai/blocks-react`: **`useCivitaiLocation()`** returns `{ subPath, search, hash }` and follows every `ROUTE_CHANGED`, including a search-only or hash-only move. `useCivitaiRoute()` is unchanged and still returns the bare `subPath` string.
  - **`SHARE_LINK { requestId, subPath, search?, hash? }` → `SHARE_LINK_RESULT { requestId, result?: { url, copied, method }, error? }`.** The host builds the canonical `https://civitai.com/apps/run/<slug>/<subPath><search><hash>` URL from its own origin and slug. It then copies the URL, or opens the native share sheet on a phone.
    - `copied` is `true` only when the clipboard write resolved. `method` is `'clipboard'`, `'share'` or `'none'`. With `'none'`, show `url` as selectable text.
    - The host strips `from`, `sl` and `src` from the URL. A view that would leave the app (`..`, `//host`, a scheme) is refused with `'invalid share link'`. The other refusals are `'sharing is not available here'` (no app route, review, or the dev tunnel), `'the app is not ready yet'`, `'rate_limited'` (one share at a time, at most one per second) and `'unsupported on this host'` (see Old hosts).
    - The copy needs the viewer's click inside the app's own frame, so call `share()` from the click handler: `onClick={() => share().catch(() => {})}`.
    - The host emits exactly three results: `{ copied: true, method: 'clipboard' }`, `{ copied: false, method: 'share' }` and `{ copied: false, method: 'none' }`. Any other pair is treated as a malformed reply.
    - `@civitai/app-sdk` adds `BlockShareLinkRequest`, `BlockShareLinkResult` and `BlockShareLinkMethod` on `./blocks`. The pinned `./blocks` export count moves from 239 to 242.
    - `@civitai/blocks-react`: **`useShareLink()`** returns `{ share, isPending, error, lastResult }`. `share()` with no argument links to the view showing now. A malformed reply rejects instead of hanging. The request waits the human bound (10 min), because a share sheet answers only when the viewer acts.
  - **Back and Forward.** An app-scoped navigate is a real history entry on the host page. A navigate to the view already showing adds none. The host sends `ROUTE_CHANGED` when the viewer presses Back or Forward. `NAVIGATE` gains `replace?: boolean`, and `useCivitaiNavigate().navigate(path, { replace: true })` replaces the entry instead of pushing a new one. An app that switches views with local state alone gets no history entries, so Back leaves the app. The blocks-react README shows the pattern.
  - **Mock host:** `SHARE_LINK` answers with the canonical URL, built from the context slug. Like the page host, it strips `from`/`sl`/`src`, refuses escapes, refuses a second share within a second with `'rate_limited'`, and refuses a non-page context with `'unsupported on this host'`. The `shareLink: { copied: false }` and `shareLink: { method: 'share' }` options and the `shareLinkError` option simulate the other outcomes; a `shareLink` pair the host never sends throws at `createMockHost`. The default page context now carries `search: ''` and `hash: ''`. An app-scoped `NAVIGATE` now moves the mock's route and pushes `ROUTE_CHANGED` with `search` and `hash`.
  - **dev:live:** `ROUTE_CHANGED` carries `search` and `hash`. A `?query#hash` in a navigate path no longer ends up inside `subPath`. `replace: true` replaces the history entry, and a navigate to the current view adds none. `SHARE_LINK` builds the URL on the backend origin and writes the clipboard, with the same stripping, rate limit and non-page refusal as the mock.
  - `@civitai/sdk`: the host reply ledger lists `SHARE_LINK`, so `request('SHARE_LINK', …)` settles with `{ url, copied, method }`.
  - ⚠️ After upgrading, reinstall in every checkout. A stale `node_modules` reports type errors in your own source files that look like a broken main.

## 0.27.0

### Minor Changes

- c742d31: **A workflow snapshot tells you, per output, its rating or why you cannot have it.** The field is optional and additive. A host that predates it sends none, and the snapshot is unchanged.

  - **`BlockWorkflowSnapshot.outputs?: BlockWorkflowOutput[]`**, also on `BlockWorkflowStepSnapshot` and `AppWorkflow`. It has one entry per available output, in order. Restricted, pending and blocked outputs keep their position. Each entry is exactly one of four shapes:
    - `{ url, nsfwLevel? }` (`BlockWorkflowAvailableOutput`): load it. `nsfwLevel` is `'pg' | 'pg13' | 'r' | 'x' | 'xxx'`. It is absent when there is no rating to report and none could restrict the output.
    - `{ restricted: true, reason }` (`BlockWorkflowRestrictedOutput`): no url and no rating. Show a locked state and do not try to fetch it; the host withholds it. The reasons:
      - `'pool'`: the Buzz that paid does not include mature content for this viewer, and the output is above PG-13.
      - `'ceiling'`: the output is above the viewer's own browsing level, capped by your app's maturity ceiling, or above a cap the host put on the request, or blocked as mature content.
      - `'unrated'`: no rating will ever arrive (a training sample, a 3D model on a finished step with no rating source), and one could restrict it. It is terminal, and it does not set `ratingPending`. A video from an engine the orchestrator does not rate is **delivered** with its url while unrated, as on Civitai, because its provider moderates it; a rating that does arrive still meets the ceiling.
      - `reason` is an open union; treat an unknown value like `'ceiling'`.
    - `{ pending: true }` (`BlockWorkflowPendingOutput`): not rated yet, and its rating could still restrict it. There is no url and no `nsfwLevel` until the rating lands.
    - `{ blocked: true }` (`BlockWorkflowBlockedOutput`): blocked by moderation. It keeps its slot, has no url, and never becomes available.
  - **`ratingPending?: true`** is set on the snapshot, each step and `AppWorkflow` while any output is `{ pending: true }`.
  - **Only outputs you may load are in `imageUrls`**, `steps[].imageUrls`, `AppWorkflow.images` and `model3dOutputs`. Restricted, pending and blocked outputs are left out, so those lists can be shorter than `outputs`. Not-yet-available outputs are dropped from both, as before.
  - **An index is a position in `outputs`.** `imageIndexes` (`publishGenerationOutputs`, `createPostFromApp`) and `imageIndex` (`persistGenerationSource`) name the output at that position. An index never moves when a rating or a block lands late, and naming an unusable position is refused rather than swapped for another output:
    - a restricted position: `output N is restricted`;
    - a pending position: `output N is still being rated, try again shortly`;
    - a blocked position: refused as not available.
    - With `imageIndexes` omitted, publish and post wait while any output is pending, and refuse when none is usable. `imageUrls` and `images` are convenience views, not for indexing.
  - `@civitai/app-sdk` adds new types on `./blocks`: `BlockWorkflowOutput`, `BlockWorkflowAvailableOutput`, `BlockWorkflowRestrictedOutput`, `BlockWorkflowPendingOutput`, `BlockWorkflowBlockedOutput`, `KnownBlockWorkflowOutputRating` and `KnownBlockWorkflowRestrictionReason`. The pinned `./blocks` export count moves from 229 to 236. `@civitai/sdk` adds the same types on its root, from its generated copy of the workflow contract.
  - `@civitai/blocks-react`: **a malformed `outputs` entry is replaced in place, not fatal.** `isValidWorkflowSnapshot` does not check `outputs`. The transport's `projectInboundPayload` replaces each malformed entry with the placeholder `{ restricted: true, reason: 'ceiling' }`, so no position moves, and removes the whole field only when it is not an array.
    - A restricted entry with a url, a pending or blocked entry with a url or rating, and an entry with two markers are all malformed.
    - A `ratingPending` that is not `true` is stripped.
    - This applies to every reply that carries a snapshot (top level and each step) and to `APP_WORKFLOWS_RESULT` / `CANCEL_APP_WORKFLOW_RESULT` rows.
    - `@civitai/sdk` does not validate replies.
  - **`watch` after a final status:** in `@civitai/blocks-react` (`useBuzzWorkflow().watch`) and `@civitai/sdk` (`app.workflows.watch` / `wait`), a final snapshot with `ratingPending: true` does not end the watch.
    - It keeps polling at the usual pacing for up to two minutes, ending as soon as the flag clears. In blocks-react the window also ends at `timeoutMs`, whichever comes first.
    - When the window runs out it ends on the last snapshot, with outputs still pending.
    - Inside the window the run is already over. A transport failure, too many retries, a non-transient error, the deadline or an abort ends the watch on the last snapshot instead of rejecting, and the hook's status is `'done'`.
    - `onUpdate` fires as before.
  - **Mock host:**
    - A succeeded snapshot carries `outputs` as the host sends it, with every output as `{ url }` (the mock rates nothing).
    - Options by 0-based position:
      - `generation.restrictedOutputs` (`{ 1: 'pool' }`);
      - `generation.pendingOutputs` (position → how many succeeded reads it stays held);
      - `generation.blockedOutputs`;
      - `generation.neverRatedOutputs` (reported as `{ restricted: true, reason: 'unrated' }`).
    - Each such position's url is left out of `imageUrls`, the step's `imageUrls` and `model3dOutputs`. Positions run across the steps of a `kind: 'workflow'` run.
    - Publish, post and persist naming an unusable position of a workflow the mock ran reply with the host's refusal, under the scenario the workflow ran under.
    - Publish and post with `imageIndexes` omitted are refused while any output is pending, as on the host, and publish is also refused when none is usable.
  - ⚠️ **Migration risk for apps that indexed `images`.** An app that built `imageIndexes` from `AppWorkflow.images` or `imageUrls` positions (for example `images.map((_, i) => i)`) now names a different output whenever an earlier one is restricted, held or blocked. It is then refused, or publishes the wrong output. Build indexes from `outputs` positions, or omit `imageIndexes`. The `generate-studio` example now omits them.

## 0.26.0

### Minor Changes

- df5ac26: `WorkflowBodyStep`, `WorkflowBodyPassThroughStep` and `WorkflowBodyWorkflow` take an optional `accountType` (`BuzzAccountType`): the Buzz pool the host tries first, with the app's other allowed pools as fallback, as a `textToImage` body already does. On a `kind: 'workflow'` body it is one pick for the whole workflow. A pool outside the app's allowed set is refused on the estimate and the submit; a pick does not guarantee an unrestricted output, since a fallback to `blue` can still restrict a mature one. **Release order: host first.** civitai/civitai must accept `accountType` on these bodies (civitai/civitai#8985) before any app sends it: a host without it refuses the whole body as an unknown key, so the estimate and the submit fail. Omitting the field works on every host. `createMockHost` reads the pick on these bodies (`spentAccountType` stamp, and a disallowed pool refused on the estimate, the submit and a confirmed run, the last before the quote is spent, with the host's message) and accepts it in its `kind: 'workflow'` wire check. `@civitai/sdk`'s copy of the workflow body types carries the same field.
- 2010cda: **A workflow snapshot can carry the orchestrator's queue position, ETA and progress.** Every field is optional and additive; a host that predates them sends none, and the snapshot is unchanged.

  - **`BlockWorkflowSnapshot.eta?: BlockWorkflowEta | null`** — a summary of the step that is queued or running now (the host picks the first queued step, else the first running step): `{ stepName, queuedAhead, startsAt, completesAt, progress, support }`. While the step is queued, `queuedAhead` counts the jobs ahead of it and `startsAt` / `completesAt` are estimates; while it runs, those two are `null` and `progress` moves. Absent (read as `null`) once the workflow is terminal.
  - **On `BlockWorkflowStepSnapshot`:** `queue?: BlockWorkflowStepQueue | null` (`{ precedingJobs, estimatedStartAt, estimatedCompleteAt, support }`, present only while the step is queued), `progress?: number | null`, `startedAt?: string | null` and `completedAt?: string | null`.
  - `progress` is a fraction from 0 to 1, and `null` for multi-phase steps such as training (whose orchestrator value restarts each phase) and once the step is terminal. Every time is an ISO-8601 string and an estimate. `support` is typed `KnownBlockWorkflowQueueSupport` (`'unsupported' | 'unavailable' | 'available'`) plus any string, so a value added later does not break an app's types; `'unavailable'` means no capacity right now.
  - `@civitai/app-sdk`: new types `BlockWorkflowEta`, `BlockWorkflowStepQueue` and `KnownBlockWorkflowQueueSupport` on `./blocks` (the pinned `./blocks` export count moves 229 -> 232). `@civitai/sdk`: the same three types on its root, from its generated copy of the workflow contract.
  - `@civitai/blocks-react` — **a malformed queue/ETA field is stripped, not fatal.** `isValidWorkflowSnapshot` does not check these fields; the transport's `projectInboundPayload` removes a malformed `eta`, or a malformed `queue` / `progress` / `startedAt` / `completedAt` on a step, and delivers the rest of the snapshot. Rejecting the whole snapshot would drop its status and outputs and stall `watch` to its timeout over an estimate. It applies to every reply that carries a snapshot (`ESTIMATE_RESULT`, `WORKFLOW_SUBMITTED`, `WORKFLOW_STATUS`, `WORKFLOW_CANCELED`, `TRAINING_RESULT`, `CONFIRMED_STEP_RESULT`, and each cell of `ESTIMATE_BATCH_RESULT`). The checks: timestamps are any string or `null` (not parsed), `support` any string, `progress` a finite number in [0, 1] or `null`, `precedingJobs` / `queuedAhead` a whole number ≥ 0 or `null`, `stepName` a string, and every key of `eta` / `queue` present. The unit removed is the whole field. Every other snapshot field keeps its existing reject-on-malformed check.
  - **Absent means `null`.** The host (civitai/civitai#8980) omits a field with nothing to report rather than sending `null`: a terminal snapshot has no `eta`, a queued step carries only `queue`, a running one only `progress` (image and video generation types only: `textToImage`, `imageGen`, `videoGen`) and `startedAt`. `eta` is computed from all of the workflow's orchestrator steps, so single-step kinds have one too.
  - **Throttled polls: `BlockWorkflowSnapshot.throttled?: true`** marks a poll the host could not serve (rate-limited): `{ workflowId, status: 'processing', throttled: true }`, not a real update; a real snapshot never carries it. `watch` does not pass such a reply to `onUpdate`, keeps the previous real snapshot (eta, steps, cost) as `result` and as the value it resolves with, and keeps polling, including when the first reply is throttled. If only throttled replies arrive before the watch is aborted or times out, it resolves with one, flag included. `poll()` returns a throttled reply as is but does not replace `result`. The validator accepts `throttled: true`; any other value is stripped. A host that predates the marker sends the reply without it, and that one still reaches `onUpdate`.
  - **A throttled cancel was not issued:** `useBuzzWorkflow().cancel()` on a `throttled: true` reply REJECTS with the new export `WorkflowCancelNotIssuedError` (`code: 'cancel-not-issued'`, `workflowId`, `snapshot`), so the caller retries; the hook's `result`, `status` and `error` are left untouched. Before this release it resolved the placeholder and set `status` to `'done'`, reading a cancel that never happened as a settled outcome. Any other reply resolves as before.
  - **`dev:live`:** the transient poll-failure placeholder (`{ workflowId, status: 'processing', error }` after the retries) now carries `throttled: true`, as production's `pollFailureSnapshot` does, so `watch` skips it.
  - **`@civitai/sdk` `app.workflows`:** the same rule. `watch` never yields a `throttled: true` reply and is not ended by it; the same real snapshot arriving after one is not re-yielded; `wait` never resolves with one. `get` returns it as is. `watch` / `wait` have no timeout of their own, so with only throttled replies they keep reading until a final status or an abort, and an abort rejects with its reason as before.
  - **Queue position refresh:** a held poll wakes on a status, progress or job-event change, not on queue drift, so while a step is queued `queuedAhead` and its estimates refresh at most once per held poll (about every 15 s); `progress` moves promptly while running.
  - **Mock host (`createMockHost` / `Harness`):** the polls before `pollsUntilDone` report these fields, encoded as the host encodes them (empty fields omitted). The first half are queued (`queuedAhead` / `precedingJobs` falling, start and finish estimates a few seconds out, `support: 'available'`) and the rest running (`progress` rising for an image or video generation step, `startedAt` set). The terminal poll has no `eta`. `stepName` is the host's own: `block-step` for `kind: 'step'` and `kind: 'training'`, `block-custom-comfy` for `customComfy`, each step's `name` for `kind: 'workflow'`, and `$0` for `textToImage`, whose step the orchestrator names. As on the host, a queued workflow (and a `kind: 'workflow'` run's waiting step) reports `status: 'pending'`, and `'processing'` once it runs; before this release the mock said `'processing'` throughout. New option `throttledPolls` answers the given `POLL_WORKFLOW` requests (1-based) as throttled replies. With the default `pollsUntilDone: 2` the one non-terminal poll is a running one; `pollsUntilDone: 5` gives two of each.

### Patch Changes

- 5d7c6f1: Docs: the published READMEs stop teaching the legacy stores civitai.com removed on 2026-11-10, and hand-copied lists point at their sources instead.

  - `@civitai/blocks-react`: the `useBuzzWorkflow()` return list now includes `watch` and `cancel`. The Examples list and the version-compatibility table (which stopped at `0.78.x`) are replaced by pointers to `starters/examples/`, the package's `peerDependencies` and `CHANGELOG.md`.
  - `@civitai/app-sdk`: the README points at `src/blocks/messages.ts` for the message unions instead of a hand-copied list, and names the document store for durable data.
  - `@civitai/sdk`: the README's "Both give you" table lists `app.storage`, `app.sharedStorage` and `app.subListings`. `BREAKING.md` no longer quotes a hook count or a `withBlockScope` route count.
  - `@civitai/components-react`: the README names `CivitaiWorkflowButton`, the second binding kept out of the barrel.
  - `@civitai/components-chat`: the README says its property table is not the full list and points at `CivitaiChat`'s `static properties`.

- c767b99: **`usePersistGenerationSource()` saves one of the app's own finished outputs as a private, scanned generation source, with no confirm dialog.** `const { persist, isPending, error } = usePersistGenerationSource(); const src = await persist({ workflowId, imageIndex })` resolves with `{ url, width, height, imageId, ready }`; `url` / `width` / `height` go into a `sourceImages` entry of the next generation.

  - 🔴 **RELEASE HOLD: must not be released before the civitai host change that answers `PERSIST_GENERATION_SOURCE` ships.** An older host does not answer the message, so `persist()` waits out its 120 s timeout and then rejects with `RequestTimeoutError`.
  - The image is private to the viewer and is not on the app's shared grid. The output is re-stored downscaled to fit 2048 px; one under 64 px is refused. The host waits up to about 30 s for the scan: `ready: false` means it is still pending, and a generation that uses the source (a `textToImage` `sourceImages` entry included) is refused with the `source-scan-pending` error code until it finishes. It is idempotent per (viewer, app, `workflowId`, `imageIndex`), so calling `persist()` again is how to wait for the scan. Full-page app hosts only: the iframe/slot host, review mode, a block that is not ready and App Assistant dev-tunnel previews reply with an error, which `persist()` rejects with.
  - `@civitai/app-sdk/blocks`: the `PERSIST_GENERATION_SOURCE { requestId, workflowId, imageIndex }` → `GENERATION_SOURCE_PERSISTED { requestId, result?, error? }` message pair, added to `BLOCK_TO_PARENT_MESSAGE_TYPES`, and the types `BlockPersistGenerationSourceRequest` and `BlockPersistedGenerationSource` (the pinned `./blocks` export count moves 232 -> 234, after #828's 229 -> 232). Use this `@civitai/app-sdk` release or later with this `@civitai/blocks-react` release.
  - `@civitai/blocks-react`: `usePersistGenerationSource()`. The request waits up to 120 s, the workflow bound (a `'protocol'` request with no person in the loop; the host's single server deadline covers fetch, store and the scan wait). A malformed reply rejects with `the host sent a malformed reply to PERSIST_GENERATION_SOURCE` instead of being dropped, so `persist()` never hangs on a reply the host sent. Mock host: `persistedGenerationSource` (the canned reply, `ready: true` by default; pass one with `ready: false` to simulate a pending scan) and `persistGenerationSourceError`. `dev:live` refuses it with an error naming the mock host options.
  - `@civitai/sdk`: the host reply ledger lists `PERSIST_GENERATION_SOURCE`, so `BlockTransport.request()` settles it with the source (unwrapped from `result`) instead of refusing it. No typed `app.host` wrapper.

- 5d7c6f1: **BREAKING: `useAppStorage()` and `useSharedStorage()` are removed.** civitai.com has refused every call to the legacy stores since 2026-11-10 (`410 legacy_store_removed`). Use the document store, `app.storage.collection(name)` in `@civitai/sdk`: https://developer.civitai.com/apps/guide/storage#moving-from-the-legacy-stores. These packages are pre-1.0, so the break ships as a minor.

  - `@civitai/blocks-react`: removed `useAppStorage`, `useSharedStorage`, `SharedStorageRateLimitError` and the types `AppStorageKeyEntry`, `AppStorageListResult`, `AppStorageQuota`, `UseAppStorage`, `SharedAppendValue`, `SharedListItem`, `SharedListResult`, `UseSharedStorage`. From `@civitai/blocks-react/testing`: removed the `storage` and `shared` options of `createMockHost` / `Harness`, the `?seed=` URL toggle, and the types `MockStorageScenario`, `MockSharedScenario` and `MockSharedSeed`. `createMockHost` and `createLiveHost` no longer answer `APP_STORAGE_*` or `SHARED_*` messages. `declaredScopes` stays; it now gates only the reactions bridge.
  - `@civitai/app-sdk`: removed `classifyAppStorageError`, `AppStorageRejectionReason` and the message types `SharedStorageValue`, `SharedStorageRateLimit` and `SharedStorageItemWire`; the `APP_STORAGE_*` and `SHARED_*` members leave `BlockToParentMessage`, `ParentToBlockMessage` and `BLOCK_TO_PARENT_MESSAGE_TYPES`. The seven constants `APP_STORAGE_MAX_VALUE_BYTES`, `APP_STORAGE_MAX_BYTES`, `APP_STORAGE_MAX_ROWS` and `APP_STORAGE_ERROR_{VALUE_TOO_LARGE,USER_QUOTA_EXCEEDED,USER_ROW_LIMIT,REQUEST_FAILED}` stay exported, `@deprecated`, because published `@civitai/blocks-react` up to 0.80.x imports them when `@civitai/blocks-react/testing` loads, and its peer range admits this release. With `skipLibCheck: false`, upgrading `@civitai/app-sdk` alone also fails type-checking against `@civitai/blocks-react` up to 0.80.x, because its `.d.ts` imports `SharedStorageValue` and `SharedStorageRateLimit`, which this release removes. Upgrade both packages together.
  - `@civitai/sdk`: the `sharedContentKey` doc comment no longer names `useSharedStorage()`. No API change.

- 1ede168: `createFakeStorage` with `enforceRateLimits: true` now applies the document store's own shared write budget from civitai/civitai#8873: a burst of 30 (one token back a minute) and 300 a day (one back every 4.8 minutes), in place of 10 and 50. The rejection bucket is unchanged (10, one back every 30 minutes). The fake's `info().limits.rate` reports `sharedWritesBurst: 30` and `sharedWritesPerDay: 300`. Rate limits stay off by default.

## 0.25.3

### Patch Changes

- 117e480: Document the generation refusals a host sends that had no README row, and declare the inline-graph ones.

  - `KnownBlockWorkflowErrorCode` gains `'inline-node-refused'` (an inline `customComfy` graph uses a node the host does not run inline; civitai#8488), `'not-api-format'` and `'model-filenames'` (the two `checkComfyGraph` codes the host also refuses an inline graph with). The host already sends all three; the field stays an open string, so keep a `default` branch.
  - `@civitai/blocks-react` README: a new `errorCode` table under `useBuzzWorkflow()` for `'source-scan-pending'` (civitai#8405) and the three inline-graph codes, each with the host's `error` text and what to do.

## 0.25.2

### Patch Changes

- afb1166: Add `source-scan-pending` to `KnownBlockWorkflowErrorCode`: a generation input names an uploaded image whose scan has not finished. Retry once the scan verdict is `scanned` (civitai#8405).
- 174bf4b: Docs: `app.subListings.upsert`'s `itemKey` is the key of a document the viewer authored in a `shared` document-storage collection whose `write` is `own` or `anyone`, not a legacy shared-storage row. The README and the `SubListingUpsertInput.itemKey` TSDoc now say the key is the document's key (not its collection), at most 64 characters, looked up in the production namespace only and unique across the app's item collections (a key two of them hold reads as `item_not_found`). An app whose approved manifest declares no such collection still resolves its old shared-storage rows, which can no longer be created since civitai.com removed the legacy shared store on 2026-11-10: https://developer.civitai.com/apps/guide/storage#moving-from-the-legacy-stores. No code change.

## 0.25.1

### Patch Changes

- 176af36: Docs: the legacy stores are documented as removed. civitai.com removed the legacy app storage and shared storage on 2026-11-10: a request to any `/api/v1/blocks/app-storage/*` or `/api/v1/blocks/shared-storage/*` route that passes the block-token and scope checks is answered `410` with `{ error: 'legacy_store_removed', message, docs }`, so the deprecated `app.storage.get`/`set`/`delete`/`list`/`getQuota` and every `app.sharedStorage` method reject with an `ApiError` whose `status` is `410`. Move the app to the document store: https://developer.civitai.com/apps/guide/storage#moving-from-the-legacy-stores.

  - `BREAKING.md` and the README no longer say the legacy stores keep working. Their _App storage_ and _Shared storage_ sections open with a removal note, and the rest of each section describes the store as it behaved before the removal.
  - The `@deprecated` TSDoc on `StorageClient.get`/`set`/`delete`/`list`/`getQuota`, `AppClient.storage`, `AppClient.sharedStorage` and `SharedStorageClient` (which your editor shows from the shipped `.d.ts`) now says the store was removed and links the migration guide, in place of "keeps working, unchanged".

  No code change.

## 0.25.0

### Minor Changes

- 16f9535: Document storage: counters and marks as update operators (civitai/civitai#8292).

  - New `collection.update(key, op)` sends ONE operator as `PATCH /api/v1/blocks/storage/:collection/:key`: `{ $inc: { [counter]: by } }` resolves `{ value }`, `{ $mark: name }` resolves `{ marked: true, count? }` and `{ $unmark: name }` resolves `{ marked: false, count? }`. `by` is required (no default on the wire). A second operator, an unknown operator, a mark name that is not a string and a `by` that is not a number are type errors. A body the server cannot read as one operator is refused `invalid_request` with `details.reason` (`empty_patch`, `unknown_operator`, `multiple_operators`, `merge_patch_unsupported` or `malformed_operator`). New types: `StorageUpdateOp`, `StorageIncrementOp`, `StorageMarkOp`, `StorageUnmarkOp`.
  - `increment`, `mark` and `unmark` are `@deprecated` in favour of `update`, and otherwise unchanged: same signatures, replies, routes and request shapes.
  - `createFakeStorage` (and so the dev-tunnel local preview) serves the PATCH route with the server's validation, check order, messages and reasons. The vendored storage contract is re-vendored from civitai/civitai main, with its two PATCH cases.

  Only `update` needs a civitai.com that serves the PATCH route (civitai/civitai#8292). An app that upgrades before civitai.com serves it loses only `update` (refused `method_not_allowed`, 405, or, from a block's cross-origin frame, a CORS preflight that does not allow PATCH); `increment`, `mark` and `unmark` keep working.

## 0.24.0

### Minor Changes

- 2a89d1b: `@civitai/orchestration-client` is now a `^0.2.0` range rather than an exact `0.2.0-beta.101` pin, so an app that installs the client itself shares one copy with the SDK instead of getting a second one. The `Step` and `StepTemplate` unions are regenerated from `0.2.0` and gain the step types added since `beta.101`.

## 0.23.0

### Minor Changes

- d454618: Collection document schemas (civitai/civitai#7491). A storage collection may declare `schema`, a JSON Schema subset that every document's `data` must match. The server refuses a create or put that does not match with 400 `schema_violation`, and `details: { collection, pointer, keyword }` names the first failing JSON pointer. Counters and marks are not checked.

  - `@civitai/sdk`: `StorageErrorCode` gains `'schema_violation'`. `createFakeStorage`, and with it the dev-tunnel local preview, now enforces a collection's `schema` the way the server does: the same messages, pointers and order, checked before the ownership check, the trust gate, the write budget and moderation. It also refuses at creation a schema the server would refuse at submit, with the server's text, including more than 32 patterns across the manifest. The vendored storage contract is re-vendored.
  - `@civitai/app-sdk`: `schema?: BlockStorageCollectionSchema` is added on both collection declarations, with the new `BlockStorageCollectionSchema` and `BlockStorageSchemaType` types. The vendored `schemas/app-block/v1.json` is re-vendored, so `defineBlock` accepts `schema` and enforces the subset's shape. The server-only bounds (size, depth, pattern count per schema and per manifest, min above max, a pattern that compiles and cannot backtrack catastrophically) are refused at submit, not here: see `KNOWN_GAPS['storage-collection-schema-server-only-rules']`.

- df49241: Publish consent in an import's source (civitai/civitai#7586). A create, put, counter, mark or unmark through `app.storage.collection(name, { from })` into one of the source's SHARED collections needs the viewer's `apps:storage:publish` grant IN THE SOURCE APP. Needs the civitai.com release that serves imports and this prompt.

  `@civitai/sdk`: when the source refuses such a write `consent_required` with `details: { scope: 'apps:storage:publish', from }`, `app.storage` asks the host once (`REQUEST_CONSENT { scopes: ['apps:storage:publish'], from }`) and sends the same call once more on the next host-pushed `TOKEN_REFRESH` — the grant is the source's, so the token's scopes do not change. That push follows an Allow but can also be the host's routine re-mint ("Not now" sends nothing), so the retried write's result is the authority; a `TOKEN_REFRESH_RESPONSE` to a `getToken({ fresh: true })` never counts. "Not now" (no push within 60 s) and `CONSENT_UNAVAILABLE` reject with the first refusal, a refused retry rejects with its own (second) refusal, and nothing is asked or retried again; a caller abort during the wait rejects with the abort. A delete never asks. `GrantOptions` gains `from`, so `app.requestGrants(['apps:storage:publish'], { from })` asks for it directly — `true` on that push, `false` on `CONSENT_UNAVAILABLE` or after 60 s by itself; any other scopes with `from` resolve `false` without asking, as does a local preview or a sign-in session. `IframeTransport` now also delivers a host-pushed `TOKEN_REFRESH` to `on('TOKEN_REFRESH')` subscribers, after applying it. `DocumentStorageOptions` gains `requestGrants`. `createFakeStorage` gains `requestGrants`, the host's prompt: `true` records the grant in that source.

  `@civitai/app-sdk`: the `REQUEST_CONSENT` payload carries `from?: string`.

  `@civitai/blocks-react`: `useRequestConsent()` accepts `from`; the mock and live dev hosts answer a `from` request with `CONSENT_UNAVAILABLE` (`ungrantable`, `['apps:storage:publish']`), since neither has another app to grant it in.

- df49241: Cross-app storage imports (civitai/civitai#7494): an app reaches a viewer's data in another app — a fork reading and writing its parent's — through `app.storage.collection(name, { from: '<source blockId>' })`. Needs the civitai.com release that serves imports; until then a call with `from` is refused `invalid_request`.

  `@civitai/sdk`: every collection call (`get`, `getMany`, `put`, `create`, `delete`, `list`, `increment`, `mark`, `unmark`) carries `?from=<blockId>` when the collection was opened with `from`, with the same path, body and reply. `info()` takes no `from`, and a `from` passed to it, or a `from` key that is not a string (`{ from: undefined }`), is refused before sending (`invalid_request`) rather than reaching this app's own collection. New `StorageErrorCode`s `import_not_declared` and `not_exportable`; `storageImportRefusal(error)` types the import refusals civitai/civitai@86334b30 can give (`import_consent`, `source_publish_consent`, `read_only`, `not_declared`, `not_exportable`, `source_collection_not_declared`, `not_eligible` with `import_dev_token` / `import_hub_token` / `import_in_review` / `import_namespace` / `source_not_approved` / `import_source_rating`); a `not_eligible` reason it does not list, on a call through an import, is returned as it is (`StorageImportNotEligibleReason` is open-ended — keep a `default` branch), except the reasons about the app or viewer themselves (`app_not_approved`, `account_too_new`, …); it returns `null` otherwise. New types `CollectionOptions`, `StorageImportRefusal`, `StorageImportNotEligibleReason`; `SCOPES` gains `apps:storage:import`. In a dev-tunnel preview an import is refused locally with the server's answer to a dev token (403 `not_eligible`, `import_dev_token`); nothing is sent. `createFakeStorage` (`@civitai/sdk/testing`) serves imports: `blockId`, `sources` (other apps, each with its own manifest, `status` and `consent`), `importGrants`, and `as({ app })` to act as a source; a `token: 'dev'` caller is refused every import. New types `FakeStorageSource`, `FakeStorageImportGrant`.

  `@civitai/app-sdk`: the manifest's `storage.imports` (`BlockStorageImport`: `{ from, collections, access: 'read' | 'readwrite' }`), `exportable?: boolean` on a collection, and `BLOCK_SCOPES.APPS_STORAGE_IMPORT` (`apps:storage:import`). `storage.collections` is now optional on the type (a manifest declares collections, imports or both; `defineBlock` refuses neither). The vendored canonical schema carries civitai/civitai#7494's `storage.imports`, `exportable` and scope.

## 0.22.0

### Minor Changes

- 2aab467: In a dev-tunnel preview (the host's `BLOCK_INIT` carries `storageMode: 'local-preview'`; App Assistant's live preview included), `initialize()` now forwards the frame's uncaught errors, unhandled promise rejections and `console.error` calls to the host as `BLOCK_ERROR { message, fatal: false, source: 'error' | 'unhandledrejection' | 'console', stack?, at }`. JWT-shaped strings, `Bearer …` credentials and the frame's own token are redacted first; `message` is capped at 2,000 characters and `stack` at 4,000; at most 20 reports a minute, and the same `message` within 10 s of its last report is dropped. `console.error` still reaches the console first. A published app's frame never carries the signal and sends nothing new, and `host.reportError()` still sends exactly `{ message, fatal }`. An older host reads only `fatal` and ignores the rest.

## 0.21.0

### Minor Changes

- 5defee7: A block now tells its host when the viewer uses it: after `initialize()` in a block, a `pointerdown`, `keydown`, `wheel` or `focusin` in the frame sends `VIEWER_ACTIVITY` (fire-and-forget, no payload) at most once a minute. Nothing about the event leaves the frame. civitai's App Assistant uses it to keep an app's sandbox awake while someone works in its live preview. Needs a host that lists `VIEWER_ACTIVITY` (civitai); an older host drops it, counted as unhandled.

## 0.20.2

### Patch Changes

- f4a7935: **`GET_RESOURCE_FILE`: read a resource file's parsed JSON (a workflow's graphs) over the bridge** — the SDK half of civitai/civitai-app-starters#664, phase 2.

  - `@civitai/app-sdk/blocks`: the `GET_RESOURCE_FILE { requestId, modelVersionId, fileId? }` → `RESOURCE_FILE_RESULT { requestId, file } | { requestId, error }` message pair, and the types `BlockResourceFile` (`{ meta, entries, truncated }`), `BlockResourceFileMeta`, `BlockResourceFileEntry` (`{ path, format, graph }`), `BlockResourceFileEntryFormat` (`'ui' | 'api' | 'unknown'`) and `BlockResourceFileErrorCode`, a closed set: `not-found`, `forbidden`, `unauthorized`, `too-large`, `parse-failed`, `busy`, `rate-limited`.
  - `@civitai/blocks-react`: `useResourceFile(modelVersionId, fileId?)` → `{ file, loading, error, refetch }`, with `ResourceFileError` (`.code` from the closed set). It waits up to 120 s for the host (which downloads and unzips the file), and changing either id resets `file` and `error` before the new fetch. The reply validator drops an unknown code or a malformed file. Mock host: `resourceFile` (the canned reply; by default one UI-format graph) and `resourceFileError` (force a code; `setScenario({ resourceFileError: undefined })` clears it). `dev:live` refuses it with `parse-failed`.
  - `@civitai/sdk`: the host reply ledger lists `GET_RESOURCE_FILE`, so `BlockTransport.request()` settles it with `{ file }` instead of refusing it. No typed `app.host` wrapper yet.

  No block scope and no manifest change. Full-page app hosts only: the model-page slot does not answer it, and `dev:live` does not serve it. Only free, public versions are served — an unpublished draft or an early-access or paid version answers `not-found`, even for a viewer who bought it.

## 0.20.1

### Patch Changes

- f651458: Docs only. `createFakeStorage`'s default scanner models the server's enforced moderation: a hit is refused `content_rejected` and a scanner outage `moderation_unavailable`. The host picks each app's moderation mode for shared data, and enforce is not its default. Where it runs in shadow (scanned after the write) or is off, neither a hit nor an outage refuses a write. The README and the fake's module comment now say so, and that `moderate: () => null` is what such an app sees. The vendored storage contract is re-vendored to the served copy, whose `conventions.note` now says its moderation cases describe an app whose shared-data moderation is enforced.

## 0.20.0

### Minor Changes

- e32da6a: Add `estimatedCost(snapshot)`: the price an `app.workflows.estimate()` reply quotes, in whole Buzz, or `null` when it quotes none. An estimate is priced when its `status` is not `'failed'` and it carries a numeric `cost.total` — a priced estimate is not `'succeeded'` (it is `'pending'` in practice), so a check for `'succeeded'` reads every price as missing. `0` is a price; a `'failed'` snapshot carrying the cost it refused is not. The `estimate` doc comment and the README examples now price with it.

## 0.19.1

### Patch Changes

- 84bcbe6: `requestGrants` in a dev-tunnel preview no longer asks the host for the document-store scopes. When the host marks the frame `storageMode: 'local-preview'`, the in-tab local store serves `app.storage.collection(name)`, and a preview token never carries `apps:storage` or `apps:storage:publish`, so the host could only refuse them. That refusal took the rest of the request with it: `requestGrants(['ai:write:budgeted', 'apps:storage'])` resolved `false` even though the spend scope was grantable.

  In a local preview those two scopes now count as held. A request for only them resolves `true` without contacting the host, and a mixed request asks only for the rest and resolves with the host's answer for those. Shared storage and the deprecated key/value scopes are still requested from the host, because they keep the real routes in a preview. Outside a local preview nothing changes. The token is unchanged, and so is what the server enforces.

## 0.19.0

### Minor Changes

- 994b502: **BREAKING (0.x minor): App Blocks `kind: 'training'` now trains on images the viewer uploads, not on a server-prepared dataset** — the SDK half of civitai/civitai#6461.

  The training run is unchanged; how its dataset is named is not:

  - `WorkflowBodyTraining.items: BlockTrainingDatasetItem[]` (`{ air, caption }`, 1–50, one blob at most once) **replaces** `datasetId`. `BLOCK_TRAINING_CAPTION_MAX_CHARS` is now 8,192.
  - Upload the images with `useImageUpload({ purpose: 'trainingData' }).open()` (`OPEN_IMAGE_UPLOAD { purpose: 'trainingData' }`). The viewer picks up to 50 images in a Civitai modal; `open()` resolves with `[{ url, air }]` (`BlockTrainingDataImage[]`), or `null` on cancel. Pair each `air` with a caption.
  - `RUN_TRAINING` gains the host code `training data not uploaded here`: the host refuses, before any dialog, a quote naming a blob it did not upload for this block (e.g. after a reload). `RunTrainingError.trainingDataNotUploaded` flags it; no run, nothing charged — upload again and estimate again.

  Removed, with no replacement beyond the above:

  - `@civitai/blocks-react`: `usePrepareTrainingDataset`, `UsePrepareTrainingDataset`, `PrepareTrainingDatasetError`, `PREPARE_TRAINING_DATASET_ERROR_CODES`, `isPrepareTrainingDatasetErrorCode`, and the `BlockPrepareTrainingDatasetHostError` / `BlockTrainingDatasetResult` / `BlockTrainingRejectionReason` re-exports. Mock host: the `trainingDatasetRejected` and `trainingDatasetError` options are gone; `cannedTrainingDataUpload` (the images an upload returns) and `trainingDataNotUploadedHere` (refuse every run as a host that forgot its uploads) are new, and the mock now checks a run's whole body against its quote.
  - `@civitai/app-sdk/blocks`: the `PREPARE_TRAINING_DATASET` / `TRAINING_DATASET_RESULT` message pair, `BlockTrainingDatasetResult`, `BlockTrainingRejectionReason` and `BlockPrepareTrainingDatasetHostError`. New: the `'trainingData'` upload purpose, `BlockTrainingDataImage`, `BlockTrainingDataUploadResult` (the multi-image `IMAGE_UPLOAD_RESULT.selected` shape), and `BlockRunTrainingHostError` member `'training data not uploaded here'`.
  - `@civitai/sdk`: the copied `WorkflowBodyTraining` follows (`items`, not `datasetId`), and `BlockTrainingDatasetItem` is exported from the package root. The host reply ledger is regenerated from civitai/civitai#6461.

  Training from apps stays behind the host flag `app-blocks-training-kind` (off by default), page apps only.

## 0.18.0

### Minor Changes

- 6196655: A dev-tunnel preview's document store is local to the tab (civitai/civitai-app-starters#710).

  `@civitai/sdk`: when the host marks the frame `storageMode: 'local-preview'` in `BLOCK_INIT`, `initialize()` serves `app.storage.collection(name)` and `app.storage.info()` from an in-memory store (`createFakeStorage`, loaded with a dynamic `import()`) that enforces the LOCAL manifest's declarations, and sends no request to `blocks/storage/*`. The manifest reaches the SDK only from `blockManifestPlugin()` on the Vite dev server; without it, every document-store call rejects `local_preview_no_manifest` (404, not retryable, nothing sent). New: `app.storage.mode` (`'remote' | 'local-preview'`), the `StorageMode` type, and the local error codes `local_preview_no_manifest`, `local_preview_invalid_manifest` and `local_preview_unavailable` (all 404, not retryable). Model-version ownership (`ownedModelVersions`) is not checked locally; the server checks it. The mode switches only on the host's exact signal, never on token scopes. Without it, a real route's `insufficient_scope` now carries a hint after the server's message (declare `apps:storage`; granted once approved; previews are local when the host marks them). The deprecated key/value stores and `@civitai/blocks-react`'s storage hooks are unchanged and keep the real routes.

  `@civitai/app-sdk`: `blockManifestPlugin()` exposes the manifest's `scopes` and `storage` to `@civitai/sdk` on the dev server only (a `<script>` at the end of `index.html`'s `<head>`; never in a build). `BlockInitPayload` gains the optional `storageMode?: 'local-preview'`.

## 0.17.1

### Patch Changes

- 924d710: Docs: `WorkflowBodyPassThroughStep.input` (copied from `@civitai/app-sdk`) says the block host refuses inline media in a step input — upload the file and pass its hosted `url` instead.
- ab5bf92: **`useMediaUpload()` uploads an image, video or audio file as a generation input, and returns a `url` to pass into a workflow step.** The host refuses data URIs and inline base64 in step inputs, so this is the way to get media into a step. `const { open, upload } = useMediaUpload()`: `open({ kind })` opens the host's file picker and resolves with the upload or `null`; `upload({ kind, bytes, mimeType? })` uploads bytes the app made in the tab (a canvas, a crop, a `MediaRecorder` recording) with no picker.

  - **Release hold satisfied:** civitai/civitai#6149, the host change that answers `OPEN_MEDIA_UPLOAD`, is merged and deployed to production. A host that predates it does not answer the message at all, so `open` and `upload` would wait out the human-interaction timeout (10 minutes) and then reject with `RequestTimeoutError`.
  - **What each kind accepts**, by the file's content: `'image'` PNG, JPEG or WebP (the host resizes it to 64–2048 px per side and re-encodes it as JPEG, so `mimeType` is always `image/jpeg`); `'video'` MP4 or WebM; `'audio'` MP3, WAV or WebM. The result is `{ url, kind, mimeType, sizeBytes, width?, height?, durationMs? }`: `width` and `height` are set for image and video and absent for audio, and `durationMs` is set for video and audio when the browser reports a duration.
  - **Limits:** 24 MB per image (the host decodes an image in full before resizing it) and 64 MB per video or audio file; `upload` refuses a larger buffer before sending, with the host's `file exceeds the 24 MB image upload limit` or `file exceeds the 64 MB upload limit`. `upload` is limited to 8 uploads and 128 MB per 60 seconds per page; past that it rejects with `busy`. `open` is not rate-limited.
  - **`null` and refusals:** `open` resolves `null` when nothing was uploaded (the viewer closed the picker, or the app is in review mode or not ready). `upload` never resolves without a file: a declined upload rejects with `the host did not upload the media (the app is in review mode or not ready)`. Every refusal rejects with the host's message, including `no block token` (bytes mode, when the host holds no token), `media upload failed — please try again` and `this video was refused by the upload service` / `this audio was refused by the upload service`; a non-page surface answers `unsupported on this host`.
  - **Refused before sending,** with the host's own strings: an unknown `kind`, a `bytes` that is not a non-empty `ArrayBuffer`, a non-string `mimeType`, and a buffer over the kind's cap.
  - `useImageUpload().open({ purpose: 'generationSource' })` is unchanged and still valid for images.
  - New exports from `@civitai/blocks-react`: `useMediaUpload` and the types `UseMediaUpload`, `MediaUploadOpenOptions` and `MediaUploadBytesOptions`; `@civitai/blocks-react/testing` adds the type `MockMediaUploads`.
  - `@civitai/app-sdk`: the message union gains `OPEN_MEDIA_UPLOAD { requestId, kind, purpose: 'generationSource', bytes?, mimeType? }` and `MEDIA_UPLOAD_RESULT { requestId, selected?, error? }`, plus the types `BlockMediaKind` and `BlockMediaUploadInfo` on `./blocks`. `OPEN_MEDIA_UPLOAD` is added to `BLOCK_TO_PARENT_MESSAGE_TYPES`. Use this `@civitai/app-sdk` release or later with this `@civitai/blocks-react` release. `OPEN_IMAGE_UPLOAD` and `IMAGE_UPLOAD_RESULT` are unchanged.
  - The reply validator accepts `MEDIA_UPLOAD_RESULT` with a string `error`, a bare reply, or a `selected` with a non-empty `url`, a known `kind`, a string `mimeType`, a whole `sizeBytes` ≥ 0, positive whole `width` and `height` (required for image and video, absent for audio) and a finite `durationMs` ≥ 0 when present. Anything else is dropped.
  - **Mock host (`createMockHost` / `Harness`):** answers at once. New option `cannedMediaUploads` sets each kind's upload (a kind left out answers a built-in default; `null` dismisses that kind's picker). Bytes uploads run the host's checks in the host's order, including the content sniff and the rate window. The mock cannot decode media, so it never produces the host's decode-time refusals; `mediaUploadError` forces one. `mediaUploadError: 'no block token'` is placed where the host checks it: a bytes upload is refused before the cap and the window, and not counted. Both are live-tunable through `setScenario`. A model-slot `context` answers `unsupported on this host`.
  - **`dev:live`:** refuses the request, because the upload needs the viewer's signed-in session. Both calls reject with `media upload is not supported in dev:live — use dev:mock`.
  - **Inline-media docs point at `useMediaUpload`:** `WorkflowBodyPassThroughStep.input` in `@civitai/app-sdk` (and its copy in `@civitai/sdk`) and the `@civitai/blocks-react` README's step-input rules now say to upload an image, video or audio with `useMediaUpload()` (an image also works with `useImageUpload({ purpose: 'generationSource' })` or `useImagePicker()`) and pass the returned `url`. The mock host's inline-media refusal already names `useMediaUpload`, matching the host's message.

## 0.17.0

### Minor Changes

- ae33f6c: **App reactions: a block can read and set the viewer's reactions on images it was served (scope `social:react:self`, civitai/civitai#6144).** A reaction made this way is a reaction on civitai.com: it pays the reactor and the image owner as the site's own button does, moves rankings, notifies, and draws on the same per-viewer quota. Apps may set `Like`, `Heart`, `Laugh` and `Cry`, never `Dislike`. Image is the only entity type.

  - **`@civitai/app-sdk`.** The `SET_ENTITY_REACTION` → `ENTITY_REACTION_RESULT` and `GET_ENTITY_REACTIONS` → `ENTITY_REACTIONS_RESULT` messages, as the host implements them: a write takes `{ entityType, entityId, reaction, reacted, ticket? }` (a desired state, not a toggle) and answers `{ entityType, entityId, reaction, reacted, changed, counts, viewerReactions, statsUnknown }`; a read takes `{ entityType, ids, tickets? }` (at most 100 ids) and answers `{ entityType, byId, unavailable }`, where `byId` is keyed by the id as a string and an id without a valid ticket is listed in `unavailable` instead of answered. Every failure is one of the closed `ENTITY_REACTION_ERROR_CODES`: `invalid-request`, `sign-in-required`, `review-mode`, `not-ready`, `needs-consent`, `entity-unavailable`, `rate-limited`. New exports from `./blocks`: `APP_REACTIONS`, `STORED_REACTIONS`, `REACTION_ENTITY_TYPES`, `REACTION_READ_MAX_IDS`, `REACT_TICKET_MAX_LENGTH`, `ENTITY_REACTION_ERROR_CODES`, `isEntityReactionErrorCode`, `isAppReaction`, and the types `BlockAppReaction`, `BlockStoredReaction`, `BlockReactionEntityType`, `BlockEntityReactionErrorCode`, `BlockReactionCounts`, `BlockEntityReactionState`, `BlockEntityReactionResult`, `BlockEntityReactionsResult`. `BLOCK_TO_PARENT_MESSAGE_TYPES` lists both requests.
  - **`@civitai/blocks-react`.** `useReactions(entityType, ids, { tickets })` returns `{ byId, unavailable, loading, error, toggle, pending }`. It reads `ids` in chunks of 100 on mount, then reads only the images that need it (an id added to `ids`, or one whose ticket changed), because the host counts every read against the block instance's shared catalog rate limit. An answer is never applied over a write on the same image that started after the read was sent, and an older answer never overwrites a newer one. `toggle(id, reaction, reacted)` moves `byId[id]` at once, puts it back on failure, adopts the host's `viewerReactions` on success, and rejects with a `ReactionError` (`.code`, `.signInRequired`, `.needsConsent`, `.timedOut`, `.busy`). A `toggle` on an image without a ticket, or on one whose same reaction is already in flight, is refused without sending anything: the server checks the ticket after its rate limit, so sending it would spend one of the viewer's reactions. A busy refusal rejects the call without setting the hook's `error`. After a failed write the image is read again if the write timed out (it may have landed) or the image has no state. Also exported: `ReactionError`, `REACTIONS`, `REACTION_ERROR_CODES`, `isReactionErrorCode`, and the reaction types from `@civitai/app-sdk/blocks`. `createMockHost` and `<Harness>` answer both messages: seed images with `reactionStates`, force a code with `reactionError` (both live-tunable with `setScenario`; a forced `review-mode` or `not-ready` is answered before the sign-in, payload and scope checks, as the host's own gate orders them), and declare `social:react:self` in `declaredScopes` or every call answers `needs-consent`, as the real host does for an ungranted scope. The mock accepts any well-formed ticket, since a real one is an HMAC only the server can check. `@civitai/blocks-react/testing` exports the `MockReactionSeed` type. The live dev host refuses both with `entity-unavailable`: the server's reaction procedures need the viewer's civitai.com session.
  - **`@civitai/components`.** `<civitai-reaction>` takes a `reaction` property (a string such as `Like`, reflected as an attribute). When it is non-empty it is carried as-is in the `react` event's `detail.reaction` and is the accessible name when there is no `label`; the element does not check it against any list. `emoji` stays display only. Without a `reaction`, or with an empty one, the event detail is exactly `{ emoji, reacted, count }`, as before.
  - **`@civitai/sdk`.** The host snapshot is refreshed from civitai `cd79a91fe4`, so `request()` settles `SET_ENTITY_REACTION`, `GET_ENTITY_REACTIONS` and `OPEN_MEDIA_UPLOAD` instead of refusing them as unknown, and `SCOPES` names `social:react:self`.

## 0.16.0

### Minor Changes

- 25ad9f9: **A shared storage collection can require that the model versions it stores are the writer's own (`ownedModelVersions`, civitai/civitai#6132).**

  - **`@civitai/app-sdk`.** The vendored manifest schema is re-vendored from https://civitai.com/schemas/app-block/v1.json, and `BlockStorageSharedCollectionDeclaration` gains `ownedModelVersions?: string[]`: 1 to 4 distinct pointers into a document's `data` (each 1 to 4 segments of `/` then a letter or `_` and up to 63 letters, digits or `_`, such as `/workflow/modelVersionId`). The canonical allows it only on a shared collection with `write: "own"`, and `defineBlock` enforces that from the schema. On every create and update civitai.com refuses a declared field holding anything but a model version the writer owns: 403 `resource_not_owned`, before moderation and before any write budget. An absent field is allowed. The same re-vendor brings the canonical's new `social:react:self` scope (app reactions, civitai/civitai#6144: sensitive and consent-gated), now `BLOCK_SCOPES.SOCIAL_REACT_SELF`. This package has no reaction helper yet. Additive for authors: nothing that validated before is rejected.
  - **`@civitai/sdk`.** `StorageErrorCode` names `resource_not_owned`. `createFakeStorage` enforces a collection's `ownedModelVersions` rule in the server's order: before the trust gate, the write budget and moderation, with every value checked before any ownership. The fake has no model versions of its own, so `FakeStorageViewer.modelVersions` lists the ids a viewer owns. It defaults to none, so every id is refused, as the server refuses one that is not the writer's. A declaration the platform would refuse (on a private or `write: "none"` collection, or a malformed pointer list) makes `createFakeStorage` throw.

## 0.15.0

### Minor Changes

- 2e7f458: Add `app.subListings`, a typed client for the App Store sub-listing routes (`/api/v1/blocks/sub-listings/{upsert,withdraw,mine}`), so an app no longer hand-rolls `app.site.post('blocks/sub-listings/upsert', …)`. `upsert(input)` sends only the six fields the server's strict body accepts (`itemKey`, `title`, `subPath`, `tagline`, `imageId`, `contentRating`) and leaves out an optional that is `null` or `undefined` — every call replaces the whole item, so a left-out optional is cleared; `withdraw(itemKey)` resolves `{ ok, withdrawn }`; `mine()` resolves `{ items }` with `updatedAt` revived as a `Date`. A refusal carrying a `code` rejects as the new `SubListingError`, an `ApiError` subclass whose `code` is typed as `SubListingErrorCode`; a refusal without one stays a plain `ApiError`, and a malformed reply rejects with a `CivitaiError`. New exports: `SubListingError` and the types `SubListingsClient`, `SubListingUpsertInput`, `SubListingUpsertResult`, `SubListingWithdrawResult`, `MySubListing`, `SubListingStatus`, `SubListingContentRating`, `SubListingErrorCode`, `SubListingCallOptions`. No scope or manifest change: the routes still need `apps:store:items:write`, which is never minted for dev-token, dev-tunnel or review sessions.

## 0.14.1

### Patch Changes

- d00a806: Docs only. The legacy shared store's minimum-trust gate no longer lists a paid tier, which the server does not check; it lists account age, completed onboarding, a verified email or linked OAuth account, and not being banned or muted (README, `BREAKING.md`, and the `SharedStorageClient` doc comment). The `app.sharedStorage.list` example no longer filters on `prefix: 'deck:'`: `append` mints every key as a ULID, so a prefix you choose matches none of the rows it creates. The README and the `SharedListQuery.prefix` doc comment now say so.

## 0.14.0

### Minor Changes

- 4a0c705: Add the App Blocks document store client: `app.storage.collection<T>(name)` with
  `get`, `getMany`, `put` (with `ifVersion`), `create`, `delete` (with `ifVersion`),
  `list` (one declared-index `where`, `sort`, `author: 'me'`, `markedBy: 'me'` +
  `mark`, `keyPrefix`, `limit`, `cursor`), `increment`, `mark` and `unmark`, plus
  `app.storage.info()` and a `StorageError` carrying the server's `code`, `status`,
  `details` and `retryAfter`, over `/api/v1/blocks/storage/…`.

  `@civitai/sdk/testing` gains `createFakeStorage({ manifest })`, an in-memory store
  at the client's `Http` seam that enforces the server's storage rules and passes
  the platform's storage contract. Its rate limits are opt-in
  (`enforceRateLimits: true`), so an app's own tests are not throttled. As the
  server does, it refuses withdrawing a `report` mark (`unmark(key, 'report')`) with
  `invalid_request`, before sign-in or any rate budget.

  A `401` whose body's `code` is `sign_in_required` is no longer retried with a
  re-minted token: it is about the viewer, not the token, so the retry only cost a
  second request. Every other `401` is still retried once.

  The legacy key/value methods on `app.storage` (`get`, `set`, `delete`, `list`,
  `getQuota`) and `app.sharedStorage` are now `@deprecated`, with no change in
  behaviour; they keep working until apps have moved to collections.

## 0.13.1

### Patch Changes

- a53587e: **The manifest gains an optional `storage` (document-store collections) declaration, typed and validated.** `storage.collections` maps a collection name to a declaration discriminated on `visibility`: a `private` collection (a key space per viewer) or a `shared` one (one key space for the app, which must declare `write`: `own`, `none`, or the reserved `anyone` / `owner`). A collection may also declare `kind`, `indexes` (field path → `string` | `number` | `boolean` | `time`), and on a shared collection `counters`, `marks` and `showAuthor`.

  - **Types.** `BlockManifestV1.storage`, plus the exported `BlockStorageDeclaration`, `BlockStorageCollectionDeclaration`, `BlockStoragePrivateCollectionDeclaration`, `BlockStorageSharedCollectionDeclaration`, `BlockStorageIndexes` and `BlockStorageIndexType` from `@civitai/app-sdk/blocks` and `@civitai/app-sdk/manifest`.
  - **Scopes.** `BLOCK_SCOPES.APPS_STORAGE` (`apps:storage`) and `BLOCK_SCOPES.APPS_STORAGE_PUBLISH` (`apps:storage:publish`). `BLOCK_SCOPE_PATTERN` now accepts 2 segments as well as 3 or 4, because `apps:storage` has two.
  - **Schema.** Re-vendors the canonical App Block manifest schema from https://civitai.com/schemas/app-block/v1.json, which now declares `storage` and the two scopes. `defineBlock` validates against it: 1 to 16 collections named `^[a-z][a-z0-9_]{0,31}$`; a shared collection must declare `write` and a private one carries none of the shared-only fields; a `write: "none"` collection declares at least one counter or mark; at most 8 counters and 8 marks, never `report`; at most 4 indexes, never named `key`, `createdAt` or `updatedAt`; no other keys at any level.
  - 🔴 **This is a tightening, which is why the bump is `minor`.** The schema root allows undeclared keys, so until now a top-level `storage` key of any shape passed `defineBlock` unvalidated. A manifest that already carries a `storage` key that does not match the declaration above now fails.
  - **Not checked locally:** the scope couplings (any collection needs `apps:storage`; a viewer-written shared collection needs `apps:storage:publish`) and the reserved features (`kind: "log"`, `ttlSeconds`, `dailyWritesPerAuthor`, `write: "anyone"` / `"owner"`), which validate here and are refused at submit. See `KNOWN_GAPS['storage-server-only-rules']`. The platform's manifest validator remains authoritative.
  - This types the declaration only. It adds no storage client.
  - **Docs.** The pass-through step's `maxBuzz` docs no longer say the per-call budget is "capped at 1000". The budget has a platform default and a separate platform cap; the docs now link the pinned limits table at https://developer.civitai.com/apps/guide/text-to-image.md#limits-table. `@civitai/sdk` carries a generated copy of that doc comment, which is why it gets a `patch` here.

## 0.13.0

### Minor Changes

- 04e067d: `getTransport().request(type)` now knows the reply name and shape of every request type
  the host answered when this version was built, and refuses at once a type the host never
  answered.

  - The reply ledger is generated from the host's inventory (`snapshots/host-messages.json`,
    now carrying each request's reply name, framing and success keys) and covers all 43
    host request types instead of 6. `request('GET_VIEWER')` resolves `{ viewer }` rather
    than hanging; the `APP_STORAGE_*` and `SHARED_*` replies resolve with their fields
    rather than rejecting `malformed` on success; `CANCEL_APP_WORKFLOW`'s failure keeps
    the host's message.
  - A type the host does not answer rejects immediately with a `BridgeError` of code
    `invalid` instead of waiting forever. A fire-and-forget message says to use `notify()`,
    and where BREAKING.md names a replacement the message names it (e.g. `GET_VIEWER` →
    `app.site.get('blocks/me')`). The list of types is fixed at publish time, so a type
    the host adds later is refused too, and the message names the SDK version and host
    snapshot and says to upgrade.
  - Knowing the reply is not a promise that one comes: `request()` still has no deadline
    of its own, and the host stays silent in some cases. `REQUEST_TOKEN`
    (`getToken({ fresh: true })`) gets no reply while the host holds no token,
    `GET_WILDCARD_PACK` gets none in a model-page slot (only full-page app hosts answer
    it), and the host drops rate-limited or replayed requests without replying. Pass a
    `signal` to bound any call that must settle.
  - `SCOPES` (and `Scope`) gain the scopes the host now grants: `apps:storage`,
    `apps:storage:publish`, `apps:store:items:write`, `goods:read:self` and
    `goods:purchase:self`.
  - `BlockSnapshot.viewer`'s doc pointed at `/me`, which refuses a block token; it now
    says `app.site.get('blocks/me')`.

  `@civitai/app-sdk`: `ViewerInfo.id`/`username`'s deprecation notes name
  `app.site.get('blocks/me')` for blocks outside React, not only `useViewer()`.

### Patch Changes

- 4e17c0c: The host reply ledger is regenerated from a host snapshot that declares every request's
  reply keys, so no request type is left to guess its reply shape from the payload.

  - Eight replies whose keys were unknown now have them: `CREATE_POST_FROM_APP`,
    `PREPARE_TRAINING_DATASET`, `PUBLISH_GENERATION_OUTPUTS` and `SET_COLLECTION_FOLLOW`
    (nested under `result`), `ESTIMATE_WORKFLOW_BATCH` (`aggregate`, `snapshots`),
    `OPEN_IMAGE_PICKER` (`selected`, `selectedImages`), and `RUN_CONFIRMED_STEP` and
    `RUN_TRAINING` (`snapshot`). Reply names and framing are unchanged, and a reply in the
    shape the host sends resolves exactly as before.
  - A success reply to one of the four `result` types that carries no `result` now rejects
    with `BridgeError` `malformed` ("reply carried no result") instead of resolving its
    bare fields. For `host.publishGenerationOutputs()` it already rejected `malformed`;
    only the message changes in that case.

## 0.12.1

### Patch Changes

- 4ecd491: `app.workflows.submit` docs (README and JSDoc): drop the claims that a submit naming a new quote is a new run and that the quote identifies a `kind: 'training'` run, neither of which held for a training body, and stop presenting `list()` as proof that a submit did not happen — a listed workflow carries no idempotency key.

## 0.12.0

### Minor Changes

- 7f1b93c: **`@civitai/sdk`: `app.workflows`, generation for a block, multi-step workflows included.**

  A block built on `@civitai/sdk` can now estimate, submit, follow and cancel a generation without hand-writing requests or importing types from another package:

  ```ts
  import { initialize, type WorkflowBody } from "@civitai/sdk";

  const app = await initialize();
  const body: WorkflowBody = {
    kind: "workflow",
    steps: [
      /* … */
    ],
  };

  const estimate = await app.workflows.estimate(body);
  if (estimate.status !== "failed") {
    const idempotencyKey = crypto.randomUUID(); // one per viewer action, reused on every retry
    const submitted = await app.workflows.submit(body, { idempotencyKey });
    if (submitted.status !== "failed") {
      const done = await app.workflows.wait(submitted.workflowId);
    }
  }
  ```

  - `app.workflows` has `estimate`, `submit`, `get`, `watch`, `wait`, `cancel` and `list`. They go through the host's `/api/v1/blocks/workflows/*` routes, so the host prices, budgets and attributes the work. Every body kind those routes accept works, `kind: 'workflow'` included. It needs the block token and the `ai:write:budgeted` scope.
  - It is a different client from `app.orchestration`, which calls the orchestrator directly with an OAuth access token and still refuses a block token. Its refusal message now names `app.workflows`.
  - A refusal is an answer, not a throw. When the host declines to price or run a body it replies with a snapshot whose `status` is `'failed'`, with `error`, often an `errorCode`, and for a budget refusal the `cost.total` it would not charge. Every call resolves with that snapshot. A call rejects only when the request itself was refused (`ApiError`, with the HTTP status) or a reply carried no snapshot (`CivitaiError`).
  - One reply is neither: when the host could not confirm whether a viewer-confirmed run (a `kind: 'training'` body, or a step with a `quoteId`) was created, `submit` rejects with the new exported `SubmissionUnconfirmedError`, which carries the snapshot. That run may be running and charged, so do not report it as "nothing spent" and do not resubmit blindly; check `app.workflows.list()` first.
  - A resolved `failed` snapshot from `submit` with the placeholder id `'failed'` means that request was refused before it was submitted; it says nothing about an earlier attempt that ended unknown. One with a real id is a run that was created and failed, and Buzz may have been spent.
  - `app.workflows` takes the block token only. A block holding an OAuth access token is answered `401`, and the error message says to use `app.orchestration`.
  - `submit` requires an `idempotencyKey` and rejects before sending without one. Mint it once per viewer action and reuse it on every retry. `submit` does not retry a failed request on its own.
  - A rejected `submit` is not "not started". After a `5xx`, a `409` or no answer the outcome is unknown: retry with the same key or check `app.workflows.list()`, and never mint a new key for the same viewer action. For a `kind: 'training'` body or a step with a `quoteId` the host identifies the run by the quote, not the key, so check `list()` before confirming a new quote.
  - `watch` and `wait` hold each read on the host, space their reads, wait out a brief outage and stop on a refusal. Pass a `signal` to stop early.
  - The contract types are exported from the package root: `WorkflowBody` and its members (`WorkflowBodyWorkflow`, `WorkflowBodyWorkflowStep`, `WorkflowStepRef`, `WithWorkflowStepRefs`, `WorkflowBodyTextToImage`, …), `BlockWorkflowSnapshot`, `KnownBlockWorkflowErrorCode` and `AppWorkflow`. They are a generated copy of the types `@civitai/app-sdk/blocks` defines, kept identical by a guard test.

  Nothing existing changed: `app.orchestration`, `app.site`, `app.storage` and `app.sharedStorage` behave as before.

  **`@civitai/app-sdk`, `@civitai/blocks-react`: README only.** Each README now opens with a short note on which package to start from: `@civitai/sdk` is the client new block apps start on, `@civitai/app-sdk/blocks` is the body-type and message contract, and `@civitai/blocks-react` is the React hook binding over the same host contract. All three remain supported. No code changed in either package.

## 0.11.1

### Patch Changes

- 469e645: **`BLOCK_READY` now reports which SDK the block was built with, and its version.**

  The `BLOCK_READY` payload gains two optional fields:

  - `sdkName`: which package's transport sent the message. `'blocks-react'` for `@civitai/blocks-react`, `'sdk'` for `@civitai/sdk`. The two packages version independently, so a version alone cannot tell them apart.
  - `sdkVersion`: that package's plain semver, with no package name and no `v`.

  Both transports now send them, so the host can see which SDK versions are in use.

  They are informational. Neither is a protocol version and nothing is negotiated on them. They are optional in both directions: blocks built before this release omit them, and a host that does not read them ignores them. No migration is needed.

  `@civitai/app-sdk`: type only. `BlockToParentMessage`'s `BLOCK_READY` payload is now `{ height: number; sdkVersion?: string; sdkName?: 'blocks-react' | 'sdk' }`.

## 0.11.0

### Minor Changes

- ef0baf3: **Custom events: the docs now state the real contract, and `dev:live` warns about events production would drop.** Both hosts forward `TRACK_EVENT`, and the platform records an event only when the app's APPROVED manifest declares it under `analytics.events`.

  - `@civitai/blocks-react`: `useBlockAnalytics()`'s TSDoc and README section are rewritten. They no longer promise that every event reaches a pipeline. They now say: only declared events are recorded (an undeclared one is counted as a drop and its name is not stored); only declared properties of the declared type are kept; there is no free-text string type (`enum`, `number`, `boolean`); each mount may send 10 events a second and 500 in total, in bodies of at most 32 KiB, and an over-limit event is dropped in the browser and counted nowhere; events are fire-and-forget; owners see aggregates in the app's analytics panel. The hook itself is unchanged.
  - `@civitai/blocks-react/live`: new optional `LiveHostOptions.manifest`. Pass your imported `block.manifest.json` and every `TRACK_EVENT` is checked against its `analytics.events`. The console warns ONCE per distinct problem: an undeclared event, an undeclared property, or a value that does not match the declared type or enum. A declared, valid event logs nothing. The check never throws and never blocks the block, and there is still no reply. Without `manifest`, the first `TRACK_EVENT` says the check is off. Typed `unknown` because an imported JSON file widens its string literals.
  - `@civitai/sdk`: new `app.host.track(eventName, properties?)`, which sends `TRACK_EVENT` on the same wire as `useBlockAnalytics().track`. `BREAKING.md` moves `TRACK_EVENT` from "Not carried" to carried and states the declared-only contract.
  - Examples: every `starters/examples/*` `dev:live` harness passes `manifest`. `page-app` now declares its six events, and stops sending `modelId`, which no declaration can carry: property names are snake_case, and a number property should not carry an identifier.

## 0.10.2

### Patch Changes

- 9887295: docs: the README's `auth: "oauth"` opt-in now names its two other conditions

  The `initialize()` section said a block opts in to an OAuth token by declaring `auth: "oauth"`, and
  left out two things the host enforces: the manifest must also declare `user:read:self` (every OAuth
  token carries it, so on civitai.com the host never mints one without it and hands back the block
  token; the dev tunnel mints one regardless, so the omission only shows up after approval), and
  `auth: "oauth"` cannot be declared alongside any `apps:storage:*` scope (such a manifest is refused
  at submit). `@civitai/components-chat`'s README now links here instead of keeping its own copy.

  Prose only, no behaviour change. A patch release because the README ships in the package.

## 0.10.1

### Patch Changes

- a62f280: Classify the two refusals civitai.com now sends when a publishing call needs the
  viewer's signed-in session. A bare `UNAUTHORIZED` (the session ended, e.g.
  signed out in another tab) is now `unauthenticated` in `@civitai/sdk` and sets
  `CreatePostError.signInRequired` in `@civitai/blocks-react`, so an app offering
  sign-in on that branch shows it instead of "unavailable". "…belongs to a
  different account; reload the page to continue" is now `forbidden` in
  `@civitai/sdk`; its message tells the viewer to reload. Existing mappings are
  unchanged.

## 0.10.0

### Minor Changes

- 2895c67: `NAVIGATE` carries an explicit `scope`, defaulting to `'app'`.

  The SDK side of the host contract merged in civitai/civitai#5250. `NAVIGATE`'s
  payload is now `{ path, scope?, target }`, where `scope` selects the **space**
  `path` is resolved in and `path` is a path _within_ it:

  - `'app'` — under the block's own route, pushed shallowly. **The default.**
  - `'site'` — at the civitai.com root, non-shallow, the viewer leaves the app.
    Granted per-surface; `/api/*` is refused in this scope regardless.

  A leading slash carries no meaning — the host normalises it away in _both_
  scopes, so `'/settings'` and `'settings'` are one request. Intent lives in the
  field, not in punctuation.

  **Nothing an existing block sends changes meaning.** `scope` is omitted rather
  than sent as `undefined` when a caller does not choose one, so an unscoped call
  puts a byte-identical payload on the wire; and the host compares against the
  literal `'site'` rather than validating against the union, so an absent _or
  unknown_ value fails closed onto `'app'`. Both spellings of a path were
  app-scoped before this field existed, which is the whole reason the default is
  `'app'` and not `'site'`.

  `useCivitaiNavigate`'s second argument is widened from `'current' | 'new_tab'` to
  that union _or_ an options object (`{ scope, target }`). The two-argument call
  shape keeps working unchanged; widening the parameter rather than adding an
  overload keeps one published signature, so `UseCivitaiNavigate` still describes
  the hook exactly. New exported types: `BlockNavigateScope`
  (`@civitai/app-sdk/blocks`), `UseCivitaiNavigateOptions` (`@civitai/blocks-react`)
  and `NavigateScope` (`@civitai/sdk`) — each required so the option is nameable
  rather than inline.

  🔴 **The dev host (`@civitai/blocks-react/live`) changes behaviour, and that is
  the point.** It resolved _every_ path against the backend origin — "so an in-app
  path (`/models/123`) opens on the real site" — while production resolved the same
  call under the block's own route. So `dev:live` and the published docs agreed with
  each other and production was the odd one out, which is what made a platform bug
  look like a block bug. It now mirrors the merged contract, `'app'` default
  included: an unscoped path stays on the dev origin (`pushState`, and the real
  `ROUTE_CHANGED` the host sends — see the separate changeset for that message;
  an earlier revision of this change dispatched a synthetic `popstate` instead and
  that was itself a divergence), `scope: 'site'` goes to the backend
  origin, an unknown scope fails closed onto `'app'`, and — a second divergence in
  the same handler — an absolute URL or protocol-relative path is now **dropped**
  rather than followed, because the host refuses any scheme in either scope. The
  host's hostile-path battery is deliberately _not_ mirrored: it guards an untrusted
  iframe, and `dev:live` has no untrusted party, so a second non-authoritative copy
  of a security resolver would buy nothing and drift.

  `minor` rather than `major` on the strength of the package's own published terms:
  the one surface whose behaviour moves is `/live`, whose README "Stability of
  `/live`" section reads _"a normal subpath of a `0.x` package where a minor may
  break it, with the runtime symbol set pinned by `test/subpathSurfaces.test.ts` so
  it cannot change silently"_ — and that symbol set is unchanged here.

  **No drift guard against the host's own `NavigateScope`, and the reason is not
  the one first written down.** A guard comparing this SDK's two-member union
  against `civitai/civitai`'s was priced and declined. The rationale recorded at
  the time was wrong twice and is corrected here, because a wrong rationale is what
  the next PR cites:

  - It leaned on #498's precedent. That deleted a **self-referential tautology** —
    a literal compared against a literal, with no production code on either side.
    A host-union guard is the opposite shape: it compares against another repo's
    live source, which is a real claim that can really go stale.
  - It offered `typecheck:readme` as covering the same ground. It does not.
    `typecheck:readme` pins **README ↔ this repo's union**; the question a drift
    guard answers is **SDK ↔ host**. Different operands, different question.

  The decision stands, for the property neither bullet named: **drift fails closed
  by construction.** The host resolves `obj.scope === 'site' ? 'site' : 'app'`, so
  a host that gains a third space still honours this SDK (an unknown value lands in
  `'app'`, the narrower one), and a host that _loses_ `'site'` degrades to `'app'`
  too. There is no divergence a guard would prevent — only one it would _announce_.
  A guard here buys a notification, not a safety property, and its standing cost (a
  third sparse path in the drift job, plus breakage every time the host moves that
  file) is paid against that. The behaviour that makes the drift safe is pinned by
  value instead, by the `an UNKNOWN scope fails CLOSED onto app, like the host`
  test — an assertion about state, not about wording.

  Also fixes an instrument, because this change tripped it:
  `test/blocks/blockToParentMessageTypes.test.ts` stripped block comments _before_
  line comments, so a `//` comment containing the two bytes `/*` — a path glob like
  `/api/*` — opened a phantom block comment that ate the rest of the region.
  Measured: the derived union went from 47 members to 27, failing the control with
  `expected 27 to be greater than or equal to 40`, a number that names nothing about
  the cause.

- 2895c67: `ROUTE_CHANGED` is modelled: a page block can finally see where it navigated to.

  The host has been sending this message since the page surface shipped
  (civitai/civitai `src/components/AppBlocks/PageBlockHost.tsx` —
  `send('ROUTE_CHANGED', { subPath })` in an effect gated on
  `!initSentRef.current || status !== 'ready'` and keyed on `[subPath, status]`).
  This SDK modelled it **nowhere**, so a block could not subscribe to it at all.
  The consequence was the civitai#5209 shape: in production an app-scoped
  `navigate()` moved the host's URL and the block never learned, because
  `BLOCK_INIT` — which carries the initial `subPath` — is deduped by the transport
  and could not deliver a second value.

  New surfaces:

  - **`@civitai/app-sdk`** — `ROUTE_CHANGED` on `ParentToBlockMessage`, payload
    `{ subPath: string }`. Declared beside `THEME_CHANGE`, the host→block push it
    is shaped after: no `requestId`, no reply, nothing awaits it.
  - **`@civitai/blocks-react`** — **`useCivitaiRoute()`** (and its
    `UseCivitaiRoute` return type), returning the sub-path currently showing. The
    transport folds the push into `context.subPath`, so
    `useBlockContext().context.subPath` tracks the same value — there is one
    writer and one copy.
  - **`@civitai/sdk`** — `ROUTE_CHANGED` on `HostMessage`, folded into the
    snapshot, so `app.context.subPath` is live and `onChange` reports it. **No
    `onRouteChange` and no `HostPushes` row**, matching `THEME_CHANGE`: a value the
    snapshot already holds is observed through the snapshot, and publishing a
    second reader of one value is how `app.context.subPath` and a callback end up
    disagreeing. `SUSPEND`/`RESUME` are in `HostPushes` because they carry no
    state.

  **A value hook, not an `onRouteChanged` callback — and that follows from the
  wire, not from taste.** The host sends the FIRST sub-path in
  `BLOCK_INIT.context.subPath` and sends this message only on a later _change_. A
  callback therefore cannot see where the block started, and a change that lands
  before its subscription effect runs is lost — a block that looks subscribed and
  misses the first move, which is the same failure wearing a different hat. The
  sub-path also already lives in `context`, so a callback that did not update the
  snapshot would leave `useBlockContext().context.subPath` frozen at its mount-time
  value while the callback reported another — exactly the divergence
  `applyThemeChange` exists to avoid, and the reason the push is folded in whatever
  the hook's shape.

  `''` is a real route (an app's own index) and the validator accepts it
  deliberately: `isValidRouteChanged` checks for a string, not a non-empty one,
  mirroring `isPageSlotContext`'s decision about the same field. Rejecting it would
  drop every navigation back to the app root.

  **Back-compat, both directions — purely additive.** An old block on a new host
  has no handler and falls through the transport's no-op tail, keeping the
  sub-path it got at init. A new block on an old host waits on nothing: the value
  simply never moves. On a model slot the push cannot even apply — the transport
  only ever UPDATES a `subPath` the context already carries and never introduces
  one, so it never asserts a page context the host did not send.

  🔴 **The dev host (`@civitai/blocks-react/live`) changes behaviour again, and
  this replaces something that shipped earlier in this same release.** That earlier
  revision dispatched a synthetic `popstate` after `pushState` _"since this SDK
  models no `ROUTE_CHANGED`"_. It made a history-based router in the block
  re-render — in `dev:live` and nowhere else, because no production host dispatches
  a `popstate` for its own shallow push. That is civitai#5209's failure class with
  its sign flipped, in a harness whose entire purpose in this release was to stop
  diverging from production; a dev host that is KINDER than production is how that
  bug stayed invisible in the first place. The synthetic event is gone and the dev
  host now emits the real message, with the host's own three gates: after init,
  only on a change, and only for a move of THIS frame (so neither
  `scope: 'site'` nor `target: 'new_tab'` emits). It also reflects the viewer's own
  back/forward, which production reports too — its effect is keyed on the resolved
  sub-path, not on who asked for the move.

  Also in the dev host: **the site-scope `/api/*` refusal now compares the DECODED
  first segment**, like the host's `navigateSiteFirstSegmentIsRefused`, and refuses
  a segment it cannot decode at all. It previously compared the raw spelling, so
  `%61pi/auth/logout` was refused in production and followed in `dev:live`. The
  branch mirrors a _published_ refusal rather than guarding anything, which is why
  it was fixed rather than deleted: a mirror that is wrong for one input shape is
  worse than either having it or not. This is not the host's "two spellings of one
  rule" case — that deleted a redundant raw fast path sitting _alongside_ a decoded
  comparison and provably unable to reach a verdict the survivor did not; here
  there was one comparison and it was the wrong one.

  `minor` on the same terms as the rest of this release: additive on the API axis
  (a new hook, a new message type, no rename and nothing narrowed), with the one
  behaviour change confined to `/live`, whose README is explicit that it is _"a
  normal subpath of a `0.x` package where a minor may break it"_ and whose runtime
  symbol set — pinned by `test/subpathSurfaces.test.ts` — is unchanged.

## 0.9.0

### Minor Changes

- 51a978a: `SignIn.signInWithPopup()` signs the viewer in with Civitai in a popup, so a page that must not be navigated away from (an embedded chat, an editor) keeps its state. The popup returns to `redirectUri`, whose `createSignIn()` hands the result back over a same-origin `BroadcastChannel` and closes the popup. `SignInError` gains `code` (`'popup-blocked'`, `'canceled'`); an `AbortSignal` cancels. Additive: `signIn()` and the redirect flow are unchanged.

## 0.8.0

### Minor Changes

- 62bf04d: `AppClient.sharedStorage` — a generic cross-user key/value client over
  `/blocks/shared-storage/*`, mirroring the per-viewer `AppClient.storage`.

  Five methods: `list`, `get` (the `/item` route, matching its tRPC twin
  `apps.shared.get`), `append`, `update`, `withdraw`.

  **Minor, not patch or major.** Purely additive: one new property on `AppClient`
  and six new exported types. No existing signature, type or behaviour changes, and
  the regenerated `api/public-api.md` is an insertion with **zero deletions** —
  which is the mechanical form of that claim, not a restatement of the intent.

  ⚠ One honest caveat on "additive": `AppClient` is an _interface_, so code that
  **implements** it rather than consuming it — a hand-written test double, not a
  normal app — must now supply `sharedStorage` or stop compiling. Consumers that
  only call into it are unaffected.

  ## Deliberately five of eleven

  The platform serves eleven shared-storage routes. This client wraps the five that
  are key/value operations; **`vote`, `unvote`, `counts`, `top`, `increment` and
  `report` are intentionally absent.** Shared storage is scoped to generic
  key/value, and an app that needs voting, counters or reporting builds them at its
  own layer on top of these five. The platform surface can expand later if demand
  shows up. 🔴 The routes existing is not a reason to add a method — recorded in
  `BREAKING.md` so the omission does not read as an oversight.

  `SharedItem` still carries **`count` and `viewerVoted`** as the read routes
  project them: reading a tally is exactly what makes an app-layer vote feature
  possible, and only the vote-casting operation is out of scope.

  ## No app is unblocked by this yet — the port is what needs it

  An earlier draft of this changeset claimed the surface unblocked a shipping
  "Popular" rail in `civitai-app-playable-collections`. **That was false.** Measured
  in that repo's `package.json`: its Civitai dependencies are `@civitai/app-sdk`
  and `@civitai/blocks-react` — it does **not** depend on `@civitai/sdk` at all. It
  is blocked on being _ported_, and the port is what needs this surface to already
  exist. Nothing ships against it today.

  The seam test's mirrored `PopularRailStore` slice went with that claim: a mirror
  of a slice nobody declares reads as coverage while pinning nothing, and it froze a
  shape (`vote`) this client does not even carry. `test/shared-storage/seam.test.ts`
  now says so in place of the mirror, and records what to add when the first app is
  actually ported.

  ## What the port off the bridge actually costs

  `@civitai/blocks-react`'s `useSharedStorage` is what the fleet uses today, and it
  is **the bridge** — it sends `SHARED_*` messages over `postMessage` and never
  touches `/api/v1`; the host receives them and calls tRPC `apps.shared.*`, injecting
  the credentials. So it is the LEFT column of `BREAKING.md`'s master table, not a
  rival HTTP client of the right one.

  The transport changes from `postMessage` to HTTP, but **the credential and the
  CORS declaration are already handled by code that exists**: `createHttp` sends
  `Authorization: Bearer <token>` on every request and retries once on a `401`, the
  token still comes from the host over the bridge (`REQUEST_TOKEN` — the host keeps
  minting and rotating it), all five routes declare `allowOpaqueOrigin`, and scopes
  are identical on both transports. No token plumbing, no CORS work, no manifest
  change.

  The remaining work is at the call sites: narrow `value` from `unknown`, move
  vote/counter/report logic into the app layer, branch on `ApiError.status` where
  the bridge surfaced a message, and audit every `limit`.

  ⚠ `BREAKING.md` records that this section has had three framings and that two are
  retracted — _"a second client for these same routes"_ (false: different
  transports) and _"budget for the token/CORS work"_ (false: both already handled) —
  so the ground is not re-walked.

  Two divergences worth calling out among the five kept methods:

  - **`list({ limit })` is validated, not normalised — three changes, not one.** The
    bridge _host_ clamped out-of-range to 1…100, floored non-integers, and fell back
    to 50 for anything non-finite. The REST route's
    `z.coerce.number().int().min(1).max(100)` **`400`s on all three**. The sharp one:
    `Number(param)` on a missing value is `NaN`, which used to mean "give me the
    default" and is now a failed request. The `400` body is
    `{ error: 'Invalid query', details }`, so `ApiError.message` reads only "Invalid
    query" — the field-level reason is in `ApiError.body.details`. This client
    deliberately does not re-clamp: bounds stay the server's, and a guard here
    enforces that the module carries no numeric literal at all.
  - **A listed row's `value` is `unknown`**, versus the hook's typed
    `SharedAppendValue`. Deliberate and wire-honest: the row was written by another
    viewer's copy of the app, possibly an older version, so its shape is a fact
    about stored data rather than a promise a client can keep.

  ## Four ways this is NOT a copy of the per-viewer client

  Each would have been an invisible bug had the per-viewer shape been assumed, and
  each is pinned by a mutant watched to go red:

  - **The two reads are `GET` with a query string**, the three writes `POST`. The
    read routes answer `405` to a POST.
  - **`list` is enveloped**: `{ items, metadata: { nextCursor } }`, so the cursor
    arrives one level deeper than the per-viewer client's top-level `nextCursor`.
    Reading the wrong level yields a well-formed page with pagination silently
    dead — caught by a fixture pair differing only in the cursor's location.
  - **`append` accepts no key** — the server mints a ULID, so one viewer cannot
    overwrite another's row.
  - **An anonymous viewer MAY read and may never write.** This inverts the
    per-viewer rule, where every call is refused without a subject. Signed-out
    browsing is supported; an anon write is a `403` from the scope binding, and a
    _signed-in_ viewer below the server's minimum-trust gate is also refused.

  ## Guard philosophy, carried over verbatim

  Every failure rejects; no path resolves to mean "not written" or "could not
  read". A malformed 200 throws rather than manufacturing an empty store, because a
  caller renders an empty page to every viewer as "this store is empty".

  `list` guards **`metadata` symmetrically with `items`**, rather than defaulting it
  to `{}`. `metadata` is where `nextCursor` lives and the cursor's absence is what
  proves a scan completed, so a lenient default would turn a malformed envelope into
  `nextCursor: undefined` — stopping a caller's paging loop after page one and
  rendering 50 of 5,000 rows as the whole store, while the identical malformation of
  `items` threw. A well-formed empty envelope still resolves; that is the last page.

  Both
  timestamps are revived through a type gate _and_ a NaN gate, since
  `new Date(null)` is the epoch rather than an Invalid Date and would sort wrong
  forever without throwing.

  The module contains **no numeric literal at all** — every bound (key length,
  prefix, cursor, both list limits, the value byte cap) stays the server's, pinned
  by a scanner with its own positive control.

  ## Verification

  Re-measured after the surface cut; the earlier run covered methods that no longer
  exist.

  - `packages/civitai-sdk/vitest.config.ts` via `pnpm --filter @civitai/sdk test`:
    **19 files / 230 tests passed**, up from 17 / 187 at `origin/main` (203bcef),
    which was measured green first — so no failure here is attributed to a
    pre-existing red.
  - **Mutation battery over the five surviving methods: 23 mutants, 23 killed, 0
    survived**, each by a test naming that guard. Harness validated with both
    controls: an unmutated tree green, and a known-bad mutant observed red before
    any result was believed. Counted from the runner's own per-test result lines,
    not an exit code.
  - `pnpm --filter @civitai/sdk typecheck` and `check:layering` clean; `api:check`
    was **stale before regeneration**, which is the evidence that gate actually
    covers this package's surface.
  - The two storage fakes' byte-identical wire helpers (`utf8`, `toBase64`,
    `fromBase64`, `jsonResponse`, `SEED_EPOCH_MS`) are now one copy in
    `test/support/wire.ts`.

## 0.7.0

### Minor Changes

- bc154d1: New subpath `@civitai/sdk/safe-storage` — repair web storage at an opaque origin.

  A block is framed in a sandbox without `allow-same-origin` — civitai adds that
  token only for the `internal`/`verified` trust tiers, and in v1 every approved
  block is `unverified` — where merely _reading_ `localStorage` or
  `sessionStorage` throws a `SecurityError`. Any dependency that touches storage
  while its module body evaluates then takes the whole block down, and nothing
  outside that dependency can guard it.

  `@civitai/app-sdk/blocks` has installed a repair for this since it shipped. An
  app that has finished porting to `@civitai/sdk` imports neither that entry nor
  `@civitai/blocks-react`, so it had no repair available at all. This adds one,
  behind its own side-effect subpath:

  ```js
  import "@civitai/sdk/safe-storage"; // keep it FIRST in your entry module
  ```

  This is **opt-in, and the import must come first**. ES imports are hoisted, so a
  storage-touching dependency imported above it still evaluates first. Importing
  `@civitai/sdk` itself installs nothing: the package root stays pure re-exports,
  side-effect-free and fully tree-shakeable, so nothing changes for Node/SSR
  consumers.

  Two things to know before importing it from an app at a **real** origin, where
  storage works — neither can happen in the block sandbox it is built for:

  - Classifying a store is a real round trip, so import writes and immediately
    removes `__civitai_app_sdk_storage_probe__` on `localStorage` and
    `sessionStorage`. Contents are unchanged and neither store is replaced, but
    each write queues a `storage` event in other documents sharing the store — a
    cross-tab listener that does not filter by key will see spurious events.
  - A **full** store is indistinguishable from a disabled one through a write
    probe, so a `QuotaExceededError` counts as broken: the repair swaps in the
    in-memory fallback, seeded from everything it could still read. Nothing
    readable is lost, but persistence is — later writes are session-scoped.

  `package.json` declares `sideEffects: ["./dist/safe-storage/index.js"]` instead
  of `false`, because a bare `false` would let any bundler drop a side-effect-only
  import. `./dist/index.js` is deliberately not in that allowlist.

  Costs roughly 0.7 kB gzipped in a bundle that imports the subpath, and nothing
  in one that does not.

## 0.6.0

### Minor Changes

- c49ade1: `isTerminalStatus(status)` is exported alongside `isTerminal(workflow)`, for
  asking the same question about one step.

## 0.5.0

### Minor Changes

- 11fe746: A block-scoped token for a signed-in viewer no longer stops `initialize()`. The
  0.4.0 guard rejected it outright, and that was wrong for two reasons measured
  since:

  - **It rejected the DEFAULT host configuration.** The OAuth mint is behind
    `APP_BLOCK_OAUTH_TOKENS_ENABLED`, which defaults **false**, so a block that had
    declared `auth: "oauth"` correctly still received the block JWT — and then could
    not start at all, including on the `blocks/*` routes and `app.storage` that token
    is the _required_ credential for.
  - **It deadlocked the `consent_required` fallback.** That path exists so a block
    can ask for consent, and it is only reachable for a signed-in viewer, so the
    guard fired before the prompt could be shown. `app.requestGrants()` reaches the
    host's consent dialog on a block token; it just has to be handed to you first.

  The diagnostic is not gone — it moved to the surface that actually cannot serve
  the token, which is where the SDK can say something true:

  | Surface                                      | Holding a block token, signed in                                                                                                                                                                                               |
  | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `app.storage.*` and `app.site` on `blocks/…` | Work. Unchanged                                                                                                                                                                                                                |
  | the rest of `app.site` (`/api/v1`)           | The API's own 401/403, with the `auth: "oauth"` opt-in appended to the message. `ApiError`'s `status` and `body` are untouched, so a caller can still branch on them                                                           |
  | `app.orchestration.*`                        | Rejects **before** the request with a `CivitaiError` naming the opt-in. The orchestrator accepts no block token on any route, so this destination — unlike a path-addressed `/api/v1` route — is known without making the call |
  | `app.requestGrants(...)`                     | Works                                                                                                                                                                                                                          |

  Anonymous viewers and hosts that send no `kind` behave exactly as before: no
  OAuth token is minted for an anonymous viewer whatever the manifest says, so the
  manifest is not their fix, and an absent `kind` is not evidence of a block token.

  **No new API.** There is no opt-in flag to restore the eager refusal: the public
  declarations are byte-identical to 0.4.0's and only doc comments moved. A block
  whose first screen already needs an OAuth-only surface learns that from the first
  call to it, with the same `auth: "oauth"` advice it would have got at startup.

  ⚠ Two things the SDK does not claim to know, and the messages say so rather than
  guessing:

  - **Which `/api/v1` routes accept a block-scoped token.** That set lives in the
    server's repo and changes without a release here, so the message names
    `blocks/*` — the token's own mint namespace — and states that the rest is not
    known from the client. The advice stays conditional: _if_ this path needs an
    OAuth token, declare it. `GET /api/v1/models/{id}` is in fact accepted (the one
    dual-auth route today), so a refusal there carries the same conditional note;
    `BREAKING.md` has the route map as it stood at this release.
  - **Whether a route refused at all.** A _public_ `/api/v1` route such as `images`
    ignores an unusable token and answers **anonymously** rather than refusing, and
    nothing observable at the client seam separates that from a successful
    authenticated read. Prefer the `blocks/*` twin.

  **Minor, not patch, deliberately.** Nothing that worked stops working and no API
  is added, but whether `initialize()` throws is observable — that behaviour change
  is the whole release. Under 0.x a `^0.4.0` pin resolves `>=0.4.0 <0.5.0`, so a
  minor is the boundary that stops it reaching an existing pin silently. Bumping
  the range is the opt-in.

### Patch Changes

- 3898978: `BREAKING.md` and `README.md` corrections. Both ship in the tarball and are what
  a porting app reads, so several of their claims were sending people the wrong way.

  **Two things here are actions you should take, not just doc fixes:**

  - **Delete any `{ query: { id: context.modelId } }` workaround** you carry on
    block REST calls. Scope binding became per-route in civitai `3a1e090924`, so the
    unrelated-scope 403 that workaround existed for cannot happen. The old text told
    you to add it to _every_ block REST call.
  - **Change `app.site.get('me')` to `app.site.get('blocks/me')`.** The former
    resolves to `/api/v1/me`, an `AuthedEndpoint` that does not accept a block
    token, so it 401s.

  Also corrected:

  - **Anonymous shared-storage reads work on REST.** The same fix unblocked them; if
    you deferred a signed-out-browsing migration over that 403, it is unblocked.
  - **The `APP_STORAGE_*` routes exist and are POST-only** (`get`, `set`, `delete`,
    `list`, `quota`) — the row previously said "No v1 route", then briefly said
    `GET|POST`.
  - **Submit generations through `/api/v1/blocks/workflows/*`, not
    `app.orchestration`.** The raw orchestrator drops the Buzz budget, the caps, the
    maturity clamp and the attribution tag, and the substitution type-checks. The
    README quick-start now says so at the call site.
  - **The block token reaches more than `/api/v1/blocks/*`** — 35 routes, including
    `GET /api/v1/models/{id}`. 🔴 But note `/api/v1/images` is a _public_ endpoint:
    it ignores your token and answers with anonymous results rather than refusing,
    so use `/api/v1/blocks/images`.
  - **Error bodies are not uniformly `{ message }`.** Middleware rejections carry
    `{ error }` only; read `message ?? error` and branch on the status.
  - **The manifest `auth` field** is documented as built but flag-gated, with what a
    block can and cannot tell about which credential it was handed — `viewer === null`
    identifies an anonymous viewer outright, but flag-off and consent-outstanding are
    not separable from the client.
  - Scope binding, shared-storage counts and the anon-write status corrected
    throughout.

## 0.4.0

### Minor Changes

- 9c3eeed: A block's `initialize()` now refuses a block-scoped token for a signed-in
  viewer: `/api/v1`, the orchestrator and the MCP reject that token, so the SDK
  throws a `CivitaiError` up front pointing at the fix, `auth: "oauth"` in
  `block.manifest.json`. With that opt-in the host hands over a real OAuth access
  token, and consent goes through the host's dialog. `WrappedToken` and
  `BlockToken` gain `kind?: 'block' | 'oauth'`; a host that predates the field
  sends none, and the SDK then behaves as before.

## 0.3.0

### Minor Changes

- 81bd1b4: `host.openImageUpload` — civitai's own upload modal, and the moderation verdict
  that follows it. The frame never handles the bytes; the host takes the file
  through the viewer's session and hands back what it stored.

  Two modes, because the host has two:

  - **A public image** resolves a `PendingImage` — the image exists and its author
    can see it, and `scan()` answers whether anyone else may. The host reaches
    that verdict after the upload has already resolved and pushes it separately,
    so `scan()` is the only way to learn it.
  - **`{ purpose: 'generationSource' }`** resolves `{ url, width, height }`: a
    private img2img source the host stores UNSCANNED, because the orchestrator
    scans it when the workflow runs.

  🔴 `scanned` is the only verdict that clears an image for anyone but its author.
  `blocked` is the host refusing it and `error` is the host not answering —
  neither is a pass, so branch on `scanned`, never on "not blocked". Nothing
  becomes `scanned` without a readable image behind it, and a verdict this client
  cannot read is an `error` rather than a silence, because a dropped verdict
  leaves `scan()` waiting on a push the host has already sent.

  Shape differences from `@civitai/blocks-react`'s `useImageUpload`, both
  deliberate: there is one display mode rather than two, so no caller can hold an
  image that looks moderated without having asked for the verdict; and `scan()`
  carries no deadline of its own, matching the rest of this package — pass a
  `signal` for the bound your app wants. A host that predates the asynchronous
  flow replies with an already-moderated image, and that is read as the verdict it
  is rather than waiting on a push such a host will never send.

  The public surface this adds is `Host.openImageUpload` plus four types
  (`PendingImage`, `ImageScanResult`, `UploadedImage`, `SourceImage`), each
  reachable from that one signature. Nothing else.

- 81bd1b4: `host.publishGenerationOutputs` — publish outputs of one of this app's own
  workflows as public images, behind the host's confirmation. Resolves the ids of
  the rows the host created. Needs `ai:write:budgeted`: an app trusted to spend
  the viewer's Buzz on a generation is trusted to publish what that generation
  produced.

  🔴 **Outputs are named by INDEX, never by url, and that is the whole feature.**
  The block sends `workflowId` plus `imageIndexes`; the host re-derives that this
  viewer and this app own that workflow and resolves the orchestrator urls itself.
  A shape that let a block name a url would let a frame at an opaque origin
  publish an arbitrary blob under the viewer's account — a different, weaker
  feature wearing this one's name. The payload is therefore built field by field
  rather than spread from the caller's object, and the test asserts the wire's
  exact key set rather than the absence of one spelling.

  It waits on a person and nothing in this package cuts that short — the host
  holds its confirmation until the viewer acts, and a `signal` is how a caller
  bounds it. This is the same shape `openBuzzPurchase` already had; deadlines left
  this package wholesale, so there is no protocol timeout for a human-gated
  request to inherit.

  Three differences from `@civitai/blocks-react`'s `usePublishGenerationOutputs`,
  each for something the host does silently:

  - **A missing `workflowId` is refused here.** The host DROPS a request it cannot
    read, with no reply at all, and with no client deadline that call never
    settles.
  - **An unusable `imageIndexes` is refused here.** The host STRIPS a list it
    cannot read, and a stripped `imageIndexes` means publish EVERY output — so
    "publish these two" quietly becomes "publish all twenty", irreversibly.
  - **`title` is gone.** It reached the host's validator and was discarded before
    the mutation, so sending it did nothing end to end.

  A reply carrying neither ids nor a failure now rejects rather than resolving
  `undefined` out of a promise typed `number[]` — `error: ''` is how the host
  spells "no failure", so such a reply arrives as a success carrying nothing.

  ⚠ Publishing is best-effort per image, so `imageIds` can be SHORTER than the
  selection and nothing says which index dropped. Compare lengths rather than
  pairing ids to indexes.

- eea1907: `AppClient.storage` — the viewer's own per-app key/value store, on the same
  `http` instance `site` uses, so a `siteUrl` override redirects it too.

  `get` / `set` / `delete` / `list` / `getQuota` over
  `/api/v1/blocks/app-storage/*`. Three properties the surface is built around,
  because five fleet apps depend on them and one of those dependencies is a money
  decision:

  - **Every failure rejects.** No path resolves to mean "not written", and none
    resolves to mean "could not read". A malformed 2xx throws a `CivitaiError`
    rather than degrading to `null` or an empty page — an app that writes an
    in-flight claim before spending Buzz stands its double-charge backstop down on
    a scan that completed, and a manufactured empty page is indistinguishable from
    one.
  - **`nextCursor` is passed through untouched** — never defaulted, normalised, or
    re-derived from `keys.length`. Its absence is the caller's proof a scan
    finished.
  - **`updatedAt` is revived to a `Date` once, here**, which is where
    `@civitai/blocks-react` already put it, so the consumers compile unchanged.

  The public surface this adds is exactly `AppClient.storage` plus its six types
  (`StorageClient`, `StorageCallOptions`, `StorageKeyEntry`, `StorageListQuery`,
  `StorageListResult`, `StorageQuota`). Nothing else.

  No `isQuotaRefusal` helper: a size or quota refusal arrives as the already-public
  `ApiError` carrying `status`, so `error instanceof ApiError && error.status ===
413` is the same one-liner at the call site, and no consumer in the fleet
  branches on a storage status today. `@civitai/sdk/testing` is unchanged — the
  app-storage fake stays in this package's own test suite, because four of the five
  apps that store per-viewer state need knobs it does not have. Either can be
  promoted later; neither can be un-shipped.

## 0.2.0

### Minor Changes

- 266a021: Add `@civitai/sdk` — the Civitai SDK for block apps and external apps alike,
  and the successor to `@civitai/app-sdk` 0.x, which keeps its own releases.

  `const app = await initialize()` is the one entry point. In a block it waits for
  the host to hand over the viewer, the slot and a token, and rejects if no host
  answers; `initialize({ token })` is the same client for an app that holds an
  OAuth token.

  - `app.site` calls the public `/api/v1` REST API by path, retrying once with a
    fresh token on a 401 and throwing `ApiError`.
  - `app.orchestration` submits, estimates, reads, watches, waits for, cancels and
    queries workflows, carrying the orchestrator's own `WorkflowTemplate` and
    `Workflow`. `watchWorkflow` is an async generator that yields each change
    until the workflow finishes, on held reads rather than a polling interval.
  - `app.requestGrants(scopes)` asks for more scopes and resolves `false` when they
    cannot be granted.
  - `app.host`, in a block only, asks for the host's own UI: `requestSignIn`,
    `download`, `openResourcePicker`, `openBuzzPurchase`, `resize`, `reportError`,
    `navigate` and `onVisibilityChange` — every one a message the host answers
    today, checked against a snapshot of its handler inventory.

  Not yet end to end for blocks: the host still mints a block JWT that `/api/v1`
  and the orchestrator do not accept. `BREAKING.md` lists what the host has to
  change and what an app gives up moving off the bridge.

- 266a021: `createSignIn()` signs a viewer in with Civitai from a browser app outside
  civitai.com — PKCE against `auth.civitai.com`, no server, no client secret — and
  is what `initialize()` takes. Tokens stay in memory and refresh themselves;
  `requestGrants` goes back to Civitai for scopes not yet granted.

### Patch Changes

- 266a021: Blocks now start inside civitai.red and civitai.green, and reading the parent
  origins from the environment no longer bundles every other `VITE_*` variable
  into the app.
