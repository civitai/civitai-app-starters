# @civitai/app-sdk

## 0.102.0

### Minor Changes

- d13cd29: `BlockGatedImage`: a `visible` entry can carry `reason: 'above_app_rating'`. The host sends it only to the image's author, on their own published image rated above the app's content rating, which every other viewer gets as `hidden`. `@civitai/blocks-react` accepts it on a rated entry, rejects it alongside `ratingPending`, and drops an unknown `reason` instead of failing the batch.

## 0.101.1

### Patch Changes

- 7a1eec9: Re-vendor the canonical App Block manifest schema from
  https://civitai.com/schemas/app-block/v1.json.

  The vendored schema is published — it ships in the tarball, is exported as
  `./schemas/app-block/v1.json`, and `defineBlock` validates against it at
  runtime — so mirroring the bytes only takes effect once the package is
  released. This changeset is what releases them.

  `patch` is the automated default for a vendored-schema parity fix, correct when
  the re-vendor is permissive-only, which the reviewer checks before merging. The
  rule and what counts as a tightening are in `RELEASING.md`:
  https://github.com/civitai/civitai-app-starters/blob/main/RELEASING.md

  (That is an absolute URL on purpose: this text is copied verbatim into the
  published CHANGELOG, where a relative repo path resolves to nothing — and
  `RELEASING.md` is not in the npm tarball.)

- 7a1eec9: Docs: the storage collection `hook`, `readHook` and `extends` types (and
  `KNOWN_GAPS['storage-server-only-rules']`) no longer call `readHook` and
  `extends` RESERVED. Like the canonical manifest schema, they now say each is
  optional and in a limited rollout: a new (or, for a hook or read hook, changed)
  one is refused at submit, on the git-push path and at approve unless the
  platform has enabled that feature for the account that submitted the version.
  No type or validation changes.

## 0.101.0

### Minor Changes

- 64f0f5b: `BlockWorkflowSnapshot.cost` gains an optional `quoted?: number | null`: the orchestrator's quote for the generation, without the app fee, beside `total`, which is what the host reserves. They differ when a declared amount floors the reservation above the quote: a pass-through `step` with `maxBuzz: 250` quoted at 125 Buzz estimates as `{ total: 250, quoted: 125 }`, and settles at 125. Show `quoted + (authorFee ?? 0)` as the price when `quoted` is a number.

  It is sent on the `estimate()` (and `estimateBatch`) result of a pass-through `step`, a registered `step` and a `workflow` body by a host that supports it. It is `null` on a pass-through estimate the host could not quote, and absent everywhere else, including from an older host. Nothing changes for an app that does not read it.

  `@civitai/blocks-react`:

  - The inbound snapshot validator accepts `cost.quoted` as `null` or a finite number ≥ 0. A snapshot carrying any other value is rejected, the same rule `cost.authorFee` has.
  - The mock host's estimate now matches the real host. **Behaviour change:** a pass-through `step` estimate's `total` is `max(maxBuzz, costPerGen)`, the reservation, where it used to be `costPerGen`, and `quoted` carries `costPerGen`. Registered-`step` and `workflow` estimates also carry `quoted`. `generation.authorFee: false` (`?authorFee=off`) leaves `quoted` out, so you can test how your app handles an older host.

  `@civitai/sdk`: the workflow types copy picks up the field.

## 0.100.0

### Minor Changes

- b1f1569: Re-vendor the canonical App Block manifest schema from https://civitai.com/schemas/app-block/v1.json, and type the fields it adds: a storage collection may declare `readHook` (a read hook, civitai/civitai#11246).

  - `BlockStoragePrivateCollectionDeclaration` and `BlockStorageSharedCollectionDeclaration` gain `readHook?: BlockStorageCollectionReadHook` (`{ file, sha256, timeoutMs? }`, the canonical `$defs.storageCollectionReadHook`), exported from `@civitai/app-sdk/blocks` and `@civitai/app-sdk/manifest`. It is RESERVED: civitai.com refuses it until read hooks are enabled, so do not declare it yet. `timeoutMs` (1 to 500, omitted means 50) bounds the whole page of one read.
  - The schema refuses `readHook` beside `registry`.
  - The same re-vendor brings the fifth migration op, `erase` (civitai/civitai#10932): `{ op: 'erase', path }`, a `remove` whose stored values are also deleted 30 days after approval. `BlockStorageMigrationOp` gains that member, so `defineBlock` no longer refuses at compile time a manifest its schema check accepts. In a limited rollout: civitai.com refuses any `erase` at submit and approve unless the platform has enabled erase for the app (`KNOWN_GAPS['storage-migrations-server-only-rules']`).
  - What only the server checks (the file outside `outputDir`, present in the bundle with its `sha256`, its size, one digest per file across every hook) is listed in `KNOWN_GAPS['storage-server-only-rules']`.

  Additive for authors: a manifest that validated before still validates. The collection object was already closed (`additionalProperties: false`), so `readHook` was refused as an unknown key before this, and `registry` beside it could not occur.

## 0.99.1

### Patch Changes

- 87367e2: Docs: a "Paid jobs: price, finishing, retries" note. `maxBuzz` on a `kind: 'step'` body is the least the host reserves, not a spend ceiling (the limit is `page.buzzBudgetPerGen`, reported by an estimate's `overBudget`); show "Finishing…" until the job's status is final (a finished job waiting for its rating reads `'processing'`) and never submit it again; mint one `idempotencyKey` per thing the viewer asked for and reuse it on every retry. The `WorkflowBodyPassThroughStep` JSDoc no longer calls `maxBuzz` the app's spend knob.

## 0.99.0

### Minor Changes

- 3353e5f: **An estimate says when its submit would be refused for budget: `BlockWorkflowSnapshot.overBudget` and `.budget`.** Additive and optional. Mirrors civitai/civitai#10971.

  civitai.com now adds `{ overBudget: true, budget }` to a pass-through `step` or `kind: 'workflow'` estimate whose submit is certain to be refused with `insufficient buzz budget`, and no viewer-confirmable `stepQuote` applies. `budget` is the limit `cost.total` was judged against: the token's per-call budget for a step, the whole-workflow ceiling for a workflow. The estimate still resolves with its price; show the flag beside it and do not offer to spend. A page app's per-call budget comes from its manifest's `page.buzzBudgetPerGen`, clamped to the platform cap (5,000), so declare it well above the largest single job the app submits; a step above that cap, or a `kind: 'workflow'` above its per-call limit, cannot run from an app whatever the manifest declares.

  - `@civitai/app-sdk/blocks` adds `BlockWorkflowSnapshot.overBudget?: true` and `BlockWorkflowSnapshot.budget?: number`.
  - `@civitai/sdk` picks up the same fields through its generated copy of the workflow types.
  - `@civitai/blocks-react`: the README's confirmed-step section names the flag. No code change.

  Both fields are absent when the job fits, on every other estimate kind, and on a host that predates civitai/civitai#10971, so nothing changes for code that does not read them.

## 0.98.1

### Patch Changes

- 56dba27: Docs: a published block is now framed at its own origin, `https://<blockId>.civit.ai`, where web storage works. The README storage sections and doc comments now name the frames that are still opaque: moderator review, and an unverified block that declares an `apps:storage:shared:*` scope. The safe-storage shim is still needed in those frames. The nested-document notes no longer assume an opaque origin. The `fetchNestedDocument` network-error message now says a URL cross-origin to the block's frame needs `Access-Control-Allow-Origin`.

## 0.98.0

### Minor Changes

- eda3045: Re-vendor the canonical App Block manifest schema from https://civitai.com/schemas/app-block/v1.json, and type the field it adds: a private storage collection may declare `extends` (an EXTENSION of another app's collection, civitai/civitai#10805).

  - `BlockStoragePrivateCollectionDeclaration` gains `extends?: BlockStorageCollectionExtends` (`{ from, collection }`), exported from `@civitai/app-sdk/blocks` and `@civitai/app-sdk/manifest`. It is RESERVED: civitai.com refuses it until extensions are enabled, so do not declare it yet. The schema allows it only on a private collection of kind `"docs"`.
  - What only the server checks at submit (a covering `read` import, the source's approved manifest, at most 4, never changed once approved) is listed in `KNOWN_GAPS['storage-extends-server-only-rules']`.

  Additive for authors: a manifest that validated before still validates. The collection object was already closed (`additionalProperties: false`), so `extends` was refused as an unknown key before this.

## 0.97.0

### Minor Changes

- b807a01: **The viewer's avatar: `ViewerInfo.image` and `BlockViewer.image` (`ViewerImage`).** `{ url, nsfwLevel }` is a ready-to-render CDN url plus the avatar's rating. `{ restricted: true }` means the viewer has an avatar this app may not show: it's rated above the app's maturity ceiling, or not rated yet. `null` means no avatar. The platform sends the field only when the token carries `user:read:self`. It's optional, so a host that predates it omits it.

## 0.96.0

### Minor Changes

- 7e4c2c8: **A workflow snapshot can carry the rate limit that refused it: `BlockWorkflowSnapshot.rateLimit`.** Additive and optional.

  civitai.com now attaches `rateLimit` to a workflow refusal: the `failed` snapshot of an estimate, submit or cancel the limit turned away, and the `throttled` reply of a poll or cancel that a limit shed. It is the same retry metadata every other bridge error reply already carries: which limit, when to retry (`retryAfterSeconds`, `retryAt`) and, for a limit that publishes them, its counts.

  - `@civitai/app-sdk/blocks` adds `BlockWorkflowSnapshot.rateLimit?: RateLimitMeta` and exports the `RateLimitMeta` type.
  - `@civitai/sdk` picks up the same field through its generated copy of the workflow types. The root `RateLimitMeta` export is now that copy, which has the same shape as `BridgeError.rateLimit`.
  - `@civitai/sdk`'s `ApiError` gains `rateLimit?: RateLimitMeta`, parsed from a `429` body's `rateLimit`. This covers a REST workflow call refused with a `429`.

  The field is absent on a host that predates it and on every snapshot that was not refused, so nothing changes for code that does not read it.

## 0.95.1

### Patch Changes

- ede02c8: **The manifest types mark `counters`, `marks` and `write: "none"` as removed.** Types, JSDoc and schema descriptions only; nothing a manifest may declare changes.

  civitai.com removed counters, marks, their tallies and the `write: "none"` policy they existed for (civitai/civitai#10391). It still accepts them on a collection the app's previous approved version already declared, so the types keep them:

  - `BlockStorageSharedCollectionDeclaration.counters` and `.marks` are `@deprecated`, with the canonical schema's wording: use a viewer-keyed collection (`keyedBy`) instead; civitai.com serves no counters or marks; it refuses one the collection did not already declare.
  - The `write` docs say `'none'` is REMOVED: refused on a collection that did not already declare it, and read-only where it is kept. Use `'own'` with `keyedBy` instead.
  - The surrounding JSDoc, `defineBlock`'s `KNOWN_GAPS` text and the `apps:storage` scope note no longer present counters and marks as live.
  - The vendored canonical schema (`schemas/app-block/v1.json`) is re-vendored from https://civitai.com/schemas/app-block/v1.json. The diff changes only the `write`, `counters` and `marks` descriptions and adds `deprecated: true` (an annotation) to the last two: no validation rule changes, so a manifest that validated before still validates.

## 0.95.0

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

## 0.94.0

### Minor Changes

- fa1f5b0: A shared `write: "own"` storage collection may declare `keyedBy` (viewer-keyed documents).

  - `BlockStorageSharedCollectionDeclaration` gains `keyedBy?: 'viewer' | 'parent+viewer'`. The server derives each document's key from the signed-in viewer, so each viewer has at most one document (`'viewer'`) or at most one per parent key the app names (`'parent+viewer'`), read and written at `/:collection/@me` or `/:collection/@me/:parent`.
  - The vendored `schemas/app-block/v1.json` is re-vendored, so `defineBlock` accepts `keyedBy` on a shared `write: "own"` collection of kind `"docs"`, and refuses any other value, the field on a private collection, under `write` `"anyone"` / `"owner"` / `"none"`, on a `kind: "log"` collection, and beside `counters` or `marks`.
  - `keyedBy` cannot be added, removed or changed on a collection any approved version declared. That needs the previously approved manifests, so it is checked at submit, not here: see `KNOWN_GAPS['storage-keyedBy-immutable']`.
  - The re-vendored schema also rewords `hook`: it is in a limited rollout, accepted only from the authors the rollout includes, rather than refused for everyone. The SDK's docs follow.

  Additive for authors: a manifest that validated before still validates.

## 0.93.0

### Minor Changes

- 263bc18: **New subpath `@civitai/app-sdk/save-model3d`, and `@civitai/app-sdk/save-zip` accepts `.glb` and `.fbx` entries.**

  - `@civitai/app-sdk/save-model3d` is the `SAVE_IMAGE { bytes }` check for binary glTF (`.glb`) and binary FBX (`.fbx`) 3D models, the one copy the civitai.com host and `@civitai/blocks-react`'s `createMockHost` share, like `./save-zip`. It exports `looksLikeSaveModel3d` (the prefix test that picks the cap), `isValidSaveModel3d` (the structural check), `SAVE_MODEL3D_MAX_BYTES` (100 MiB), `SAVE_MODEL3D_MAX_JSON_CHUNK_BYTES` (8 MiB: a GLB's JSON chunk is refused over it, before it is parsed), `SAVE_MODEL3D_EXTENSION` and the `SaveModel3dType` type. Dependency-free, browser and Node. Not on the root barrel.
  - `SAVE_ZIP_ALLOWED_EXTENSIONS` now also holds `glb` and `fbx`, so a block can bundle a generated model with its renders in one zip. As for every entry, the validator checks the name, not the content. `.gltf`, `.bin` and `.obj` are still refused.

  The civitai.com host applies both once it depends on this release.

## 0.92.0

### Minor Changes

- 3660f76: **`createOrchestratorClient` takes an optional `logger`.** `callOrchestrator` logs a failed orchestrator response (status plus the first 500 characters of the raw body) before it throws `OrchestratorError`. That line went to `console.error` with no way to change it. Pass `logger: { error }` to send it somewhere else, or `logger: null` to turn it off. Omitting `logger` keeps the old `console.error` behaviour. The thrown `OrchestratorError` (status and body) does not change, even if the logger throws or returns a rejected promise. Adds the exported type `OrchestratorLogger`. Contributed by @PBandDev (#34).

### Patch Changes

- 44969c8: **The `@civitai/app-sdk/orchestrator/steps` docs now say that its peer, `@civitai/client`, is frozen.** That package was renamed to `@civitai/orchestration-client`, and `0.2.0-beta.98` is its last release. The README and the module's doc comment no longer claim that a later `@civitai/client` release will close the gap between the step catalog and the typed map. They now say that this subpath still imports `@civitai/client` on purpose, so installing only the renamed package does not satisfy it, and that `@civitai/sdk` types its steps from `@civitai/orchestration-client`. Documentation only: no type or behaviour changes.
- 75036ec: **`BlockTextToImageParams.sampler` no longer documents a default of `'Euler'`.** Since civitai/civitai#8859 the host uses the model family's own default sampler when `sampler` is omitted (`Euler a` for the SD families), and sends none for a family with no sampler control. The doc comment now says so, and points at `fetchGenerationSamplers` for the names a family offers. Documentation only: no type or behaviour changes.

## 0.91.0

### Minor Changes

- 92bce0e: **Share a viewer-picked upload with your app's other viewers.** `useImageUpload({ share: true })` (display uploads, blocking or `asyncScan`) sends `share: true` on `OPEN_IMAGE_UPLOAD`. The host tells the viewer in its upload dialog, before they pick a file, that the image will be visible to the app's other viewers once Civitai has scanned it. The server then records your app, from the verified block token, on the image. Your app's gated image read (`useGatedImages`) returns it to other signed-in viewers once it is scanned. Shared uploads are held to SFW (PG / PG13) and clamped to each viewer's own browsing level. `open()` resolves with `shared: boolean` (new `BlockSharedUploadImageInfo` / `BlockSharedPendingImageInfo` types, and an optional `shared` on `IMAGE_UPLOAD_RESULT`): `true` only when the host reports the server recorded the share, `false` otherwise, including on a host that predates sharing. Without `share` (the default) nothing changes: the upload stays private to the uploader, and the message is byte-identical to before. `share` is ignored for `generationSource` and `trainingData`. The host's no-token refusal (`no block token`) of a shared upload makes `open()` reject with the host's error rather than resolve `null`; its review-mode and pre-handshake refusals reply as a dismiss, so `open()` resolves `null` there. `createMockHost` gains `cannedImageUploadShared` (default `true`) and `imageUploadShareRefused` to exercise the shared, not-shared and refused replies, and `createLiveHost` answers a shared upload with the host's dismiss shape, `shared: false`. A host that predates the field ignores it, so the upload is not shared there. The pinned `./blocks` export count moves from 242 to 244.

## 0.90.1

### Patch Changes

- ea5ba6d: Re-vendor the canonical App Block manifest schema from
  https://civitai.com/schemas/app-block/v1.json.

  The vendored schema is published — it ships in the tarball, is exported as
  `./schemas/app-block/v1.json`, and `defineBlock` validates against it at
  runtime — so mirroring the bytes only takes effect once the package is
  released. This changeset is what releases them.

  `patch` is the automated default for a vendored-schema parity fix, correct when
  the re-vendor is permissive-only, which the reviewer checks before merging. The
  rule and what counts as a tightening are in `RELEASING.md`:
  https://github.com/civitai/civitai-app-starters/blob/main/RELEASING.md

  (That is an absolute URL on purpose: this text is copied verbatim into the
  published CHANGELOG, where a relative repo path resolves to nothing — and
  `RELEASING.md` is not in the npm tarball.)

## 0.90.0

### Minor Changes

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

- 824c107: **A picked generation source can come back as a private scanned image.** While Civitai requires the generation sources apps send to be scanned images on Civitai (the host's `app-block-source-scanned-rows` flag), the host copies a file picked through `useImageUpload({ purpose: 'generationSource' })`, or a single `useMediaUpload()` image, into a private, scanned image owned by the viewer, and answers with that image instead of the raw upload.

  - **Same API.** `open()` still resolves with `{ url, width, height }` (or `null` on dismiss), now typed `BlockUploadedGenerationSource`, which may also carry `imageId` and `ready` (see its docs).
  - **New type** (`@civitai/app-sdk/blocks`, re-exported by `@civitai/blocks-react`): `BlockUploadedGenerationSource` (`BlockGenerationSourceImageInfo` plus optional `imageId` and `ready`), now the `generationSource` return of `useImageUpload` and a member of `IMAGE_UPLOAD_RESULT.selected`. `BlockMediaUploadInfo` gains the same two optional fields.
  - **Transport:** the `IMAGE_UPLOAD_RESULT` and `MEDIA_UPLOAD_RESULT` validators accept both shapes.
  - **Mock host:** `cannedGenerationSourceUpload` and `cannedMediaUploads.image` accept `imageId` and `ready`, to answer as the host does with the flag on. The defaults are unchanged (the raw-upload shape).
  - **`@civitai/sdk`:** `host.openImageUpload({ purpose: 'generationSource' })` now passes `imageId` and `ready` through (`SourceImage` gains both, optional) instead of dropping them.
  - An older SDK keeps working: it passes the two fields through (or ignores them), and its source is the scanned image's url.

- 05068f8: **Unlock a restricted workflow output in place.** `useOutputUnlock()` (`@civitai/blocks-react`) sends the new `REQUEST_OUTPUT_UNLOCK { workflowId, position }`; the host replies `OUTPUT_UNLOCK_RESULT { result }` once the viewer is done with its own dialog.

  - **New types** (`@civitai/app-sdk/blocks`): `BlockOutputUnlockResult` (`{ outcome, snapshot?, message? }`) and `KnownBlockOutputUnlockOutcome` (`'unlocked' | 'not-restricted' | 'not-released' | 'refused' | 'linked-out' | 'dismissed' | 'unavailable'`, an open union).
  - **What the host offers** is decided from the live workflow, never from the app. An output restricted for `'pool'` can be unlocked with yellow Buzz at the price the host shows. An unlock adds no author share and counts against no spend limit (the original generation's spend already counted); `'refused'` means the viewer's yellow Buzz is short. A `'ceiling'` or `'unrated'` output is never charged: the host links to the same app on civitai.red, at the current page, when that site could show it.
  - **Transport:** `OUTPUT_UNLOCK_RESULT` is validated (an `error` string or a `result` with a string `outcome`) and its `result.snapshot` is projected like every other snapshot reply. `REQUEST_OUTPUT_UNLOCK` uses the human-interaction timeout.
  - **Mock host:** answers the request as the host does. `generation.outputUnlock` decides a `'pool'` position: `'unlock'` (default; it stays unlocked), `'dismiss'`, `'insufficient'` (`'refused'`) or `'not-released'`. `generation.outputUnlockRestricted` decides a `'ceiling'` / `'unrated'` one: `'dismiss'` (default), `'link-out'` or `'settings'` (`'unavailable'`). A missing position, or a second open request for one position, answers `'unavailable'`. The live dev host answers `'unavailable'`: the unlock needs a signed-in civitai.com session.
  - Needs a host with the unlock (civitai/civitai#9083); an older host has no handler, and the request times out.

- cdfc2b7: **A training-data upload returns an AIR reference.** `useImageUpload({ purpose: 'trainingData' }).open()` resolves with `[{ air }]`, one AIR reference per uploaded image (or `null` on cancel). Pass each `air` as a `BlockTrainingDatasetItem.air`, as before.

  - **Breaking type change:** `BlockTrainingDataImage` is now `{ air: string }`; its `url` field is removed. An app that showed `url` as a thumbnail should show a placeholder instead.
  - **Transport:** the `IMAGE_UPLOAD_RESULT` validator requires only `air` on each training image. A `url` sent by an older host is ignored and not passed on.
  - **Mock host:** the default and canned `trainingData` uploads answer `{ air }` only.

### Patch Changes

- 10254d6: Re-vendor the canonical App Block manifest schema from
  https://civitai.com/schemas/app-block/v1.json.

  The vendored schema is published — it ships in the tarball, is exported as
  `./schemas/app-block/v1.json`, and `defineBlock` validates against it at
  runtime — so mirroring the bytes only takes effect once the package is
  released. This changeset is what releases them.

  `patch` is the automated default for a vendored-schema parity fix, correct when
  the re-vendor is permissive-only, which the reviewer checks before merging. The
  rule and what counts as a tightening are in `RELEASING.md`:
  https://github.com/civitai/civitai-app-starters/blob/main/RELEASING.md

  (That is an absolute URL on purpose: this text is copied verbatim into the
  published CHANGELOG, where a relative repo path resolves to nothing — and
  `RELEASING.md` is not in the npm tarball.)

## 0.89.0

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

## 0.88.0

### Minor Changes

- 4253634: **`useMediaUpload().uploadBatch(items, { timeoutMs? })` uploads up to 1200 in-tab files as generation inputs behind ONE confirm the host shows the viewer, and answers per file.** Each item is `{ kind, bytes, mimeType? }`, as for `upload`.

  - 🔴 **RELEASE HOLD: must not be released before the civitai host change that answers `OPEN_MEDIA_UPLOAD_BATCH` ships and its feature flag is on.** An older host does not answer the message, so `uploadBatch` waits out its timeout and then rejects with `RequestTimeoutError`.
  - **Resolves `{ results, expiresAt }` when the batch ran:** exactly one entry per item, in item order (`results[i].index === i`), each with exactly one of `selected` (the same `BlockMediaUploadInfo` `upload` returns) or `error` (a per-item refusal with `upload`'s own strings, or an upload-time one such as `this image was refused by the upload service` or `media upload failed — please try again`). `expiresAt` is an ISO timestamp until which the uploads are kept at least: at least 30 days, the upload service's default retention (not a promise of deletion); it is absent when no item was valid. Results that do not line up one-to-one with the items reject with `the host answered the batch with results that do not match its items`.
  - **Resolves `null`** when nothing was uploaded because the viewer declined the confirm, or the host declined at once (review mode, not ready), as `open` does for a closed picker.
  - **Rejects with the host's message** when the whole batch is refused and nothing was uploaded: `no block token`, `busy` (one batch at a time per page), the viewer's daily quota, the feature not available, a failure starting the batch, or `unsupported on this host` off a page app.
  - **Refused before sending,** with the host's own strings, only what the host refuses for the whole batch: `invalid media-upload batch request` (items not an array, or an entry that is `null` or not an object), `a batch holds 1 to 1200 files` and `the batch exceeds the 10 GB limit`. A problem with one item, an array entry included, is sent and answered in that item's result.
  - **Host behaviour:** every item is checked with the single-file rules (24 MB per image, 64 MB per video or audio, the content sniff, the `mimeType` check) before the viewer is asked; the valid items are uploaded at most 3 at a time; there is no per-minute window (the 8-per-60 s bytes window of `upload` is unchanged and a batch does not count against it); and a server-side per-viewer quota allows 1,200 files and 10 GB per UTC day across all apps, past which the whole batch is refused with `You've reached today's batch upload limit (1,200 files or 10 GB). It resets at midnight UTC.` When no item is valid the host answers the per-item errors without asking, and without `expiresAt`. A batch holds 1 to 1200 files and at most 10 GB of raw bytes, and stays open for 6 hours from its start; an item not uploaded by then fails.
  - 🔴 **Quota:** charged when the batch starts (after the confirm), in full, for every valid item at its size as sent, and **not refunded** when an item later fails. Re-submitting failed items spends quota again. Items refused before the confirm are not charged.
  - **Timeout:** by default the human-interaction bound (10 minutes) + 60 s per item + 1 s per MiB of the items' bytes (rounded up), capped at 6 h 10 min (the 6 h batch window plus the 10 minutes to confirm), so the default never waits longer than the host can still deliver. `timeoutMs` replaces the whole bound and is not capped. 🔴 A timeout ends only the app's wait: it does not cancel the host's batch or refund the quota, and a retry straight away may get `busy` and then the daily quota refusal.
  - New exports from `@civitai/blocks-react`: the types `MediaUploadBatchItem`, `MediaUploadBatchOptions` and `MediaUploadBatchResult`; `UseMediaUpload` gains `uploadBatch`.
  - `@civitai/app-sdk`: the message union gains `OPEN_MEDIA_UPLOAD_BATCH { requestId, purpose: 'generationSource', items: { kind, bytes, mimeType? }[] }` and `MEDIA_UPLOAD_BATCH_RESULT { requestId, error?, results?, expiresAt? }`, plus the type `BlockMediaUploadBatchItemResult` on `./blocks` (the pinned `./blocks` export count moves 228 -> 229). `OPEN_MEDIA_UPLOAD_BATCH` is added to `BLOCK_TO_PARENT_MESSAGE_TYPES`. Use this `@civitai/app-sdk` release or later with this `@civitai/blocks-react` release. `OPEN_MEDIA_UPLOAD` / `MEDIA_UPLOAD_RESULT` are unchanged.
  - The reply validator accepts `MEDIA_UPLOAD_BATCH_RESULT` with a string `error`, a bare reply, or a `results` array with an optional string `expiresAt`; a reply of any other top-level shape is dropped. Each entry must carry a whole `index` ≥ 0 and exactly one of a valid `selected` (the single upload's check) or a string `error`: one that does not is delivered as that item's `{ index, error: 'media upload failed' }` (at its position), so one malformed entry no longer drops the whole reply and leaves `uploadBatch` waiting out its timeout after the files uploaded.
  - **Mock host (`createMockHost` / `Harness`):** answers at once with the whole-batch checks, then `upload`'s per-file checks for each item (without the rate window), and each valid item's kind's `cannedMediaUploads` entry. New options `mediaUploadBatchDeclined` (the viewer declines: a bare reply) and `mediaUploadBatchError` (refuse the whole batch, for `busy`, `no block token`, the quota and the other refusals the mock cannot produce), both live-tunable through `setScenario`. `mediaUploadBatchError` is placed where the host decides it: `busy` and `no block token` before the items and the confirm, any other message only for a confirmed batch with at least one valid item. An array entry gets the per-item kind error, as on the host. A model-slot `context` answers `unsupported on this host`.
  - **`dev:live`:** refuses the request with `media upload is not supported in dev:live — use dev:mock`, as for `OPEN_MEDIA_UPLOAD`.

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

## 0.87.0

### Minor Changes

- a8f03ac: Add `fetchGenerationSamplers` and `resolveGenerationSampler` to `@civitai/app-sdk/blocks`. They give the sampler options per model family that the on-site generator shows, read from `GET /api/v1/blocks/generation-samplers` with any block token.

  - `fetchGenerationSamplers({ hostOrigin, token })` returns `{ ecosystems, baseModels }`. Each family carries `sampler: { options: { value, label }[], default } | null` plus per-model-version overrides.
  - `resolveGenerationSampler(catalog, { baseModel, modelVersionId })` returns `{ known: true, sampler }`, where `sampler` is the control or `null` when the generator shows none. It checks the version override first, then the family. It returns `{ known: false, reason }` when the platform has no answer for that model, so an unknown family is never read as "no sampler".
  - On a platform that predates the route (`404`), the getter throws `GenerationSamplersError` with `code: 'unsupported-platform'` instead of returning an empty list.
  - `parseGenerationSamplers` validates a body you fetched yourself.

### Patch Changes

- 117e480: Document the generation refusals a host sends that had no README row, and declare the inline-graph ones.

  - `KnownBlockWorkflowErrorCode` gains `'inline-node-refused'` (an inline `customComfy` graph uses a node the host does not run inline; civitai#8488), `'not-api-format'` and `'model-filenames'` (the two `checkComfyGraph` codes the host also refuses an inline graph with). The host already sends all three; the field stays an open string, so keep a `default` branch.
  - `@civitai/blocks-react` README: a new `errorCode` table under `useBuzzWorkflow()` for `'source-scan-pending'` (civitai#8405) and the three inline-graph codes, each with the host's `error` text and what to do.

## 0.86.0

### Minor Changes

- fa31f97: BREAKING (a `0.x` minor): `defineBlock` now refuses a manifest that declares no surface. A manifest must declare a `page` object (a full-page app) or a non-empty `targets` array (a model-page slot app), as civitai.com already requires at submit. The re-vendored canonical App Block manifest schema carries the rule, and the error names both fixes:

  > manifest must declare at least one surface: add a "page" object for a full-page app (e.g. "page": { "path": "/", "title": "My App" }), or a non-empty "targets" array for a model-page slot app (e.g. "targets": [{ "slotId": "model.sidebar_top" }])

  The same re-vendor declares the optional `bugs` field, a public issue-tracker or support link (an `https://` URL string, at most 200 characters), now typed on the manifest. A manifest that already carried a `bugs` key in another shape, such as npm's `{ url, email }` object, is refused.

## 0.85.0

### Minor Changes

- 4cc9e40: `useSaveImage({ bytes })` can save a `.zip` (e.g. an image dataset with caption files): a buffer that starts like a zip is held to a 256 MiB cap instead of 50 MiB before sending, and the host validates the archive (entry types png/jpg/jpeg/webp/txt/json/csv, safe paths, UTF-8 names as JSZip writes them, no duplicates, stored or deflate, matching CRC-32s, an allow-list of extra fields, no encryption or zip64, at most 10,000 entries and 1 GiB uncompressed) and saves it as `<name>.zip`. `createMockHost` runs the same validator and reports `application/zip` through `onSaveBytes`. **Build zips with `DEFLATE`** (JSZip `compression: 'DEFLATE'`), **or without `streamFiles` if entries are stored uncompressed.** An uncompressed entry written with `streamFiles` has no size in its header, so it is refused if its bytes contain a zip header signature (`PK\x03\x04` / `PK\x07\x08`) — which random image data does in roughly 1 in 8 files of 256 MiB; the refusal says the same (`… save it with DEFLATE or without streamFiles`). Behavior change: a `bytes` payload that STARTS with `PK\x03\x04` (or `PK\x05\x06`) is now handled as a zip — validated, and refused with the zip's reason if it is not a valid one — where before it was classified as text (and saved as `.txt` if it was valid UTF-8 without NUL). Needs a host with civitai/civitai#8420; an older host refuses a zip with `file type is not allowed` (or `file exceeds the maximum save size` over 50 MiB).

  `@civitai/app-sdk`: new subpath `@civitai/app-sdk/save-zip` — the zip validator (`validateSaveZip`, `verifySaveZipInflate`, `looksLikeSaveZip`, `SAVE_ZIP_MAX_BYTES`, `SAVE_ZIP_LIMITS`, `SAVE_ZIP_ALLOWED_EXTENSIONS` and the `SAVE_ZIP_*_ERROR` strings). It is the one copy: the civitai.com host and `createMockHost` both import it. `verifySaveZipInflate(bytes, deflated, signal?)` takes an optional `AbortSignal` and rejects with `SaveZipVerifyAbortedError` when it fires (a caller's deadline, not a verdict on the zip); it feeds the inflater 16 KiB at a time (`SAVE_ZIP_INFLATE_SLICE_BYTES`), which bounds output produced past a lying entry's declared size. Dependency-free; needs `DecompressionStream` (browsers, Node >= 18) for the inflate check.

  `@civitai/blocks-react`: the `@civitai/app-sdk` peer floor is unchanged (`>=0.57.0`), and `import '@civitai/blocks-react'` / `'@civitai/blocks-react/testing'` still load on any app-sdk it admits. Only `createMockHost`'s zip validation needs `@civitai/app-sdk` >= 0.85.0: it loads `@civitai/app-sdk/save-zip` on the first zip save, and on an older app-sdk that save rejects with `createMockHost validates a zip with @civitai/app-sdk/save-zip, which needs @civitai/app-sdk >= 0.85.0`.

## 0.84.1

### Patch Changes

- afb1166: Add `source-scan-pending` to `KnownBlockWorkflowErrorCode`: a generation input names an uploaded image whose scan has not finished. Retry once the scan verdict is `scanned` (civitai#8405).

## 0.84.0

### Minor Changes

- 7971dd5: A storage collection may declare `hook` (civitai/civitai#7832). RESERVED: civitai.com refuses the field until permission hooks are enabled, so do not declare it yet. This release types it and re-vendors the schema only; it adds no hook behaviour.

  - New `BlockStorageCollectionHook`: `{ file: string; sha256: string; timeoutMs?: number }`, the canonical `$defs.storageCollectionHook`. `file` is the hook module's relative path in the bundle (`/`-separated segments, ending `.js` or `.mjs`, at most 200 characters, no `.`/`..` segment, hidden file, leading `/` or `node_modules` segment). `sha256` is 64 lowercase hex characters. `timeoutMs` is an integer from 1 to 500 (omitted means 50).
  - `BlockStoragePrivateCollectionDeclaration` and `BlockStorageSharedCollectionDeclaration` gain `hook?: BlockStorageCollectionHook`. The canonical allows it on every collection kind.
  - The vendored `schemas/app-block/v1.json` is re-vendored from https://civitai.com/schemas/app-block/v1.json, so `defineBlock` accepts a well-formed `hook` and refuses a malformed one. Like the other RESERVED features, it validates offline and is refused at submit; the server alone checks that `file` is outside `outputDir`, is in the bundle with that `sha256`, and its size: see `KNOWN_GAPS['storage-server-only-rules']`.

  Additive for authors: a manifest that validated before still validates.

## 0.83.0

### Minor Changes

- a483b5b: A shared storage collection may declare `registry` (civitai/civitai#7931). RESERVED: civitai.com refuses the field until publishing to registries is enabled, so do not declare it yet.

  - `BlockStorageSharedCollectionDeclaration` gains `registry?: 'public'`. `'public'` publishes the collection's visible shared documents, read-only, to every registry that follows Civitai's apps, as entities of the collection's schema; hidden documents and every private document never leave. Absent (the default), the collection is not published.
  - The vendored `schemas/app-block/v1.json` is re-vendored, so `defineBlock` accepts `registry: "public"` on a shared collection and refuses any other value, and refuses the field on a private collection. Like the other RESERVED features, it validates offline and is refused at submit: see `KNOWN_GAPS['storage-server-only-rules']`.

  Additive for authors: a manifest that validated before still validates.

### Patch Changes

- 4bcf0a6: Re-vendor the canonical App Block manifest schema from
  https://civitai.com/schemas/app-block/v1.json.

  The vendored schema is published — it ships in the tarball, is exported as
  `./schemas/app-block/v1.json`, and `defineBlock` validates against it at
  runtime — so mirroring the bytes only takes effect once the package is
  released. This changeset is what releases them.

  `patch` is the automated default for a vendored-schema parity fix, correct when
  the re-vendor is permissive-only, which the reviewer checks before merging. The
  rule and what counts as a tightening are in `RELEASING.md`:
  https://github.com/civitai/civitai-app-starters/blob/main/RELEASING.md

  (That is an absolute URL on purpose: this text is copied verbatim into the
  published CHANGELOG, where a relative repo path resolves to nothing — and
  `RELEASING.md` is not in the npm tarball.)

## 0.82.0

### Minor Changes

- 646e948: Storage collection migrations (civitai/civitai#7661). A storage collection may declare `migrations`: 1 to 32 declarative ops civitai.com applies to the documents already stored when a version that narrows the collection's `schema` is approved. Without a covering op, a breaking schema change (a newly required property, a narrowed type, enum, const, bound or pattern, `additionalProperties` closed, a declared property removed under `additionalProperties: false`, or a first schema on a collection) is refused at submit. Needs the civitai.com release that serves it.

  - New types `BlockStorageMigrationOp` (`{ op: 'default', path, value }` | `{ op: 'rename', from, to }` | `{ op: 'remove', path }` | `{ op: 'acknowledge', path, keyword }`) and `BlockStorageMigrationKeyword`, exported from `./blocks` and `./manifest`. `migrations?: BlockStorageMigrationOp[]` is added on both collection declarations.
  - The vendored `schemas/app-block/v1.json` is re-vendored, so `defineBlock` accepts `migrations` and enforces each op's shape, its JSON Pointer paths, and that a `write: "none"` collection declares none. Whether an op covers a breaking change needs the previous approved manifest, so that is decided at submit: see `KNOWN_GAPS['storage-migrations-server-only-rules']`.

  Additive for authors: a manifest that validated before still validates.

## 0.81.0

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

## 0.80.1

### Patch Changes

- ea59dac: Docs only: the 256 KB whole-request cap (a 413) applies when calling the `/api/v1/blocks/workflows/estimate` and `/submit` REST routes directly with a block token, not to page apps using the hooks through the host bridge. The README's `checkComfyGraph` section now also says `classes` is the complete list and `packs` is partial (only the `cnr_id`s present in the file).

## 0.80.0

### Minor Changes

- f0542fb: Add `checkComfyGraph(entry)` to `@civitai/app-sdk/blocks`: a pure, offline check that a workflow file entry (what `useResourceFile` returns) can run as an inline `customComfy` graph, before any Buzz is spent. It returns `{ runnable: true }` or `{ runnable: false, reasons }`, with a closed set of reason codes: `not-api-format`, `custom-nodes` (classes outside a core-node list generated from a pinned ComfyUI commit, plus `cnr_id` pack ids), `model-filenames` (loader inputs holding a filename instead of an AIR), `too-many-nodes` (over 300) and `too-large` (over 262144). Also exports the inline caps as `BLOCK_INLINE_COMFY_MAX_NODES` and `BLOCK_INLINE_COMFY_MAX_GRAPH_BYTES`. A Comfy estimate is a ceiling, never a price. No new dependencies.

## 0.79.0

### Minor Changes

- f4a7935: **`GET_RESOURCE_FILE`: read a resource file's parsed JSON (a workflow's graphs) over the bridge** — the SDK half of civitai/civitai-app-starters#664, phase 2.

  - `@civitai/app-sdk/blocks`: the `GET_RESOURCE_FILE { requestId, modelVersionId, fileId? }` → `RESOURCE_FILE_RESULT { requestId, file } | { requestId, error }` message pair, and the types `BlockResourceFile` (`{ meta, entries, truncated }`), `BlockResourceFileMeta`, `BlockResourceFileEntry` (`{ path, format, graph }`), `BlockResourceFileEntryFormat` (`'ui' | 'api' | 'unknown'`) and `BlockResourceFileErrorCode`, a closed set: `not-found`, `forbidden`, `unauthorized`, `too-large`, `parse-failed`, `busy`, `rate-limited`.
  - `@civitai/blocks-react`: `useResourceFile(modelVersionId, fileId?)` → `{ file, loading, error, refetch }`, with `ResourceFileError` (`.code` from the closed set). It waits up to 120 s for the host (which downloads and unzips the file), and changing either id resets `file` and `error` before the new fetch. The reply validator drops an unknown code or a malformed file. Mock host: `resourceFile` (the canned reply; by default one UI-format graph) and `resourceFileError` (force a code; `setScenario({ resourceFileError: undefined })` clears it). `dev:live` refuses it with `parse-failed`.
  - `@civitai/sdk`: the host reply ledger lists `GET_RESOURCE_FILE`, so `BlockTransport.request()` settles it with `{ file }` instead of refusing it. No typed `app.host` wrapper yet.

  No block scope and no manifest change. Full-page app hosts only: the model-page slot does not answer it, and `dev:live` does not serve it. Only free, public versions are served — an unpublished draft or an early-access or paid version answers `not-found`, even for a viewer who bought it.

## 0.78.0

### Minor Changes

- 57b5406: Catalog sync: the orchestrator spec accepts 4 entries the SDK catalogs did not list.

  - `IMAGE_GEN_ENGINES`: add `krea3` — Krea 3 text-to-image, or an edit of up to six reference images, at 1K or 2K.
  - `WORKFLOW_STEP_TYPES`: add `archiveExtraction` — unpack a zip / tar / tar.gz archive into its entries, with a media-type filter and an entry cap.
  - `WORKFLOW_STEP_TYPES`: add `audioModeration` — transcribe the lyrics in a media file's audio and flag sexualized minors.
  - `WORKFLOW_STEP_TYPES`: add `multimodalEmbedding` — normalized embeddings of text, images or short videos (`wemm-2b`, 64–2048 dimensions).

  The three new step types have no generated template in the pinned `@civitai/client` yet, so `WorkflowStepTemplateFor<…>` is a compile error for each of them, as for the other entries of that gap.

  `WORKFLOW_STEP_TYPES` / `IMAGE_GEN_ENGINES` are hand-maintained mirrors of the `discriminator.mapping`s in `https://orchestration.civitai.com/openapi/v2-consumers.json`, which moves per orchestrator build — so they drift without anyone touching this repo. `krea3` was read on 2026-10-16, the three step types on 2026-10-24.

  **Why `minor`.** `WorkflowStepType` is `keyof typeof WORKFLOW_STEP_TYPES`, so this widens an exported union. Purely additive: nothing that compiled before stops compiling, and there is no runtime behaviour change.

## 0.77.0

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

## 0.76.0

### Minor Changes

- 6196655: A dev-tunnel preview's document store is local to the tab (civitai/civitai-app-starters#710).

  `@civitai/sdk`: when the host marks the frame `storageMode: 'local-preview'` in `BLOCK_INIT`, `initialize()` serves `app.storage.collection(name)` and `app.storage.info()` from an in-memory store (`createFakeStorage`, loaded with a dynamic `import()`) that enforces the LOCAL manifest's declarations, and sends no request to `blocks/storage/*`. The manifest reaches the SDK only from `blockManifestPlugin()` on the Vite dev server; without it, every document-store call rejects `local_preview_no_manifest` (404, not retryable, nothing sent). New: `app.storage.mode` (`'remote' | 'local-preview'`), the `StorageMode` type, and the local error codes `local_preview_no_manifest`, `local_preview_invalid_manifest` and `local_preview_unavailable` (all 404, not retryable). Model-version ownership (`ownedModelVersions`) is not checked locally; the server checks it. The mode switches only on the host's exact signal, never on token scopes. Without it, a real route's `insufficient_scope` now carries a hint after the server's message (declare `apps:storage`; granted once approved; previews are local when the host marks them). The deprecated key/value stores and `@civitai/blocks-react`'s storage hooks are unchanged and keep the real routes.

  `@civitai/app-sdk`: `blockManifestPlugin()` exposes the manifest's `scopes` and `storage` to `@civitai/sdk` on the dev server only (a `<script>` at the end of `index.html`'s `<head>`; never in a build). `BlockInitPayload` gains the optional `storageMode?: 'local-preview'`.

## 0.75.0

### Minor Changes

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

### Patch Changes

- 924d710: Docs: the `buildImageGenBody` example passes a hosted image URL instead of a `data:` URI, and `WorkflowBodyPassThroughStep.input` says the block host refuses inline media (a media data URI or long raw base64) — upload with `useImageUpload({ purpose: 'generationSource' })` or pick with `useImagePicker()` and pass the `url`.

## 0.74.0

### Minor Changes

- ae33f6c: **App reactions: a block can read and set the viewer's reactions on images it was served (scope `social:react:self`, civitai/civitai#6144).** A reaction made this way is a reaction on civitai.com: it pays the reactor and the image owner as the site's own button does, moves rankings, notifies, and draws on the same per-viewer quota. Apps may set `Like`, `Heart`, `Laugh` and `Cry`, never `Dislike`. Image is the only entity type.

  - **`@civitai/app-sdk`.** The `SET_ENTITY_REACTION` → `ENTITY_REACTION_RESULT` and `GET_ENTITY_REACTIONS` → `ENTITY_REACTIONS_RESULT` messages, as the host implements them: a write takes `{ entityType, entityId, reaction, reacted, ticket? }` (a desired state, not a toggle) and answers `{ entityType, entityId, reaction, reacted, changed, counts, viewerReactions, statsUnknown }`; a read takes `{ entityType, ids, tickets? }` (at most 100 ids) and answers `{ entityType, byId, unavailable }`, where `byId` is keyed by the id as a string and an id without a valid ticket is listed in `unavailable` instead of answered. Every failure is one of the closed `ENTITY_REACTION_ERROR_CODES`: `invalid-request`, `sign-in-required`, `review-mode`, `not-ready`, `needs-consent`, `entity-unavailable`, `rate-limited`. New exports from `./blocks`: `APP_REACTIONS`, `STORED_REACTIONS`, `REACTION_ENTITY_TYPES`, `REACTION_READ_MAX_IDS`, `REACT_TICKET_MAX_LENGTH`, `ENTITY_REACTION_ERROR_CODES`, `isEntityReactionErrorCode`, `isAppReaction`, and the types `BlockAppReaction`, `BlockStoredReaction`, `BlockReactionEntityType`, `BlockEntityReactionErrorCode`, `BlockReactionCounts`, `BlockEntityReactionState`, `BlockEntityReactionResult`, `BlockEntityReactionsResult`. `BLOCK_TO_PARENT_MESSAGE_TYPES` lists both requests.
  - **`@civitai/blocks-react`.** `useReactions(entityType, ids, { tickets })` returns `{ byId, unavailable, loading, error, toggle, pending }`. It reads `ids` in chunks of 100 on mount, then reads only the images that need it (an id added to `ids`, or one whose ticket changed), because the host counts every read against the block instance's shared catalog rate limit. An answer is never applied over a write on the same image that started after the read was sent, and an older answer never overwrites a newer one. `toggle(id, reaction, reacted)` moves `byId[id]` at once, puts it back on failure, adopts the host's `viewerReactions` on success, and rejects with a `ReactionError` (`.code`, `.signInRequired`, `.needsConsent`, `.timedOut`, `.busy`). A `toggle` on an image without a ticket, or on one whose same reaction is already in flight, is refused without sending anything: the server checks the ticket after its rate limit, so sending it would spend one of the viewer's reactions. A busy refusal rejects the call without setting the hook's `error`. After a failed write the image is read again if the write timed out (it may have landed) or the image has no state. Also exported: `ReactionError`, `REACTIONS`, `REACTION_ERROR_CODES`, `isReactionErrorCode`, and the reaction types from `@civitai/app-sdk/blocks`. `createMockHost` and `<Harness>` answer both messages: seed images with `reactionStates`, force a code with `reactionError` (both live-tunable with `setScenario`; a forced `review-mode` or `not-ready` is answered before the sign-in, payload and scope checks, as the host's own gate orders them), and declare `social:react:self` in `declaredScopes` or every call answers `needs-consent`, as the real host does for an ungranted scope. The mock accepts any well-formed ticket, since a real one is an HMAC only the server can check. `@civitai/blocks-react/testing` exports the `MockReactionSeed` type. The live dev host refuses both with `entity-unavailable`: the server's reaction procedures need the viewer's civitai.com session.
  - **`@civitai/components`.** `<civitai-reaction>` takes a `reaction` property (a string such as `Like`, reflected as an attribute). When it is non-empty it is carried as-is in the `react` event's `detail.reaction` and is the accessible name when there is no `label`; the element does not check it against any list. `emoji` stays display only. Without a `reaction`, or with an empty one, the event detail is exactly `{ emoji, reacted, count }`, as before.
  - **`@civitai/sdk`.** The host snapshot is refreshed from civitai `cd79a91fe4`, so `request()` settles `SET_ENTITY_REACTION`, `GET_ENTITY_REACTIONS` and `OPEN_MEDIA_UPLOAD` instead of refusing them as unknown, and `SCOPES` names `social:react:self`.

## 0.73.0

### Minor Changes

- 25ad9f9: **A shared storage collection can require that the model versions it stores are the writer's own (`ownedModelVersions`, civitai/civitai#6132).**

  - **`@civitai/app-sdk`.** The vendored manifest schema is re-vendored from https://civitai.com/schemas/app-block/v1.json, and `BlockStorageSharedCollectionDeclaration` gains `ownedModelVersions?: string[]`: 1 to 4 distinct pointers into a document's `data` (each 1 to 4 segments of `/` then a letter or `_` and up to 63 letters, digits or `_`, such as `/workflow/modelVersionId`). The canonical allows it only on a shared collection with `write: "own"`, and `defineBlock` enforces that from the schema. On every create and update civitai.com refuses a declared field holding anything but a model version the writer owns: 403 `resource_not_owned`, before moderation and before any write budget. An absent field is allowed. The same re-vendor brings the canonical's new `social:react:self` scope (app reactions, civitai/civitai#6144: sensitive and consent-gated), now `BLOCK_SCOPES.SOCIAL_REACT_SELF`. This package has no reaction helper yet. Additive for authors: nothing that validated before is rejected.
  - **`@civitai/sdk`.** `StorageErrorCode` names `resource_not_owned`. `createFakeStorage` enforces a collection's `ownedModelVersions` rule in the server's order: before the trust gate, the write budget and moderation, with every value checked before any ownership. The fake has no model versions of its own, so `FakeStorageViewer.modelVersions` lists the ids a viewer owns. It defaults to none, so every id is refused, as the server refuses one that is not the writer's. A declaration the platform would refuse (on a private or `write: "none"` collection, or a malformed pointer list) makes `createFakeStorage` throw.

## 0.72.0

### Minor Changes

- ad67f18: `OPEN_IMAGE_PICKER` gains an opt-in `publicOnly?: boolean`. With `publicOnly: true` the host's `'posted'` library offers only images whose post is published and not `Private`, so the pick is usable where the store requires a public image, such as an App Store sub-listing card image (`imageId` on `POST /api/v1/blocks/sub-listings/upsert`, `app.subListings.upsert` in `@civitai/sdk`). The `'generated'` library is unaffected. Absent or `false` keeps today's behaviour; an app picking a private input (a generation source) leaves it off.

  Compatibility: a host that predates the field ignores it and still offers `Private`-post images, so an app that sets it must still handle the store's `image_not_public` refusal.

## 0.71.0

### Minor Changes

- a53587e: **The manifest gains an optional `storage` (document-store collections) declaration, typed and validated.** `storage.collections` maps a collection name to a declaration discriminated on `visibility`: a `private` collection (a key space per viewer) or a `shared` one (one key space for the app, which must declare `write`: `own`, `none`, or the reserved `anyone` / `owner`). A collection may also declare `kind`, `indexes` (field path → `string` | `number` | `boolean` | `time`), and on a shared collection `counters`, `marks` and `showAuthor`.

  - **Types.** `BlockManifestV1.storage`, plus the exported `BlockStorageDeclaration`, `BlockStorageCollectionDeclaration`, `BlockStoragePrivateCollectionDeclaration`, `BlockStorageSharedCollectionDeclaration`, `BlockStorageIndexes` and `BlockStorageIndexType` from `@civitai/app-sdk/blocks` and `@civitai/app-sdk/manifest`.
  - **Scopes.** `BLOCK_SCOPES.APPS_STORAGE` (`apps:storage`) and `BLOCK_SCOPES.APPS_STORAGE_PUBLISH` (`apps:storage:publish`). `BLOCK_SCOPE_PATTERN` now accepts 2 segments as well as 3 or 4, because `apps:storage` has two.
  - **Schema.** Re-vendors the canonical App Block manifest schema from https://civitai.com/schemas/app-block/v1.json, which now declares `storage` and the two scopes. `defineBlock` validates against it: 1 to 16 collections named `^[a-z][a-z0-9_]{0,31}$`; a shared collection must declare `write` and a private one carries none of the shared-only fields; a `write: "none"` collection declares at least one counter or mark; at most 8 counters and 8 marks, never `report`; at most 4 indexes, never named `key`, `createdAt` or `updatedAt`; no other keys at any level.
  - 🔴 **This is a tightening, which is why the bump is `minor`.** The schema root allows undeclared keys, so until now a top-level `storage` key of any shape passed `defineBlock` unvalidated. A manifest that already carries a `storage` key that does not match the declaration above now fails.
  - **Not checked locally:** the scope couplings (any collection needs `apps:storage`; a viewer-written shared collection needs `apps:storage:publish`) and the reserved features (`kind: "log"`, `ttlSeconds`, `dailyWritesPerAuthor`, `write: "anyone"` / `"owner"`), which validate here and are refused at submit. See `KNOWN_GAPS['storage-server-only-rules']`. The platform's manifest validator remains authoritative.
  - This types the declaration only. It adds no storage client.
  - **Docs.** The pass-through step's `maxBuzz` docs no longer say the per-call budget is "capped at 1000". The budget has a platform default and a separate platform cap; the docs now link the pinned limits table at https://developer.civitai.com/apps/guide/text-to-image.md#limits-table. `@civitai/sdk` carries a generated copy of that doc comment, which is why it gets a `patch` here.

## 0.70.1

### Patch Changes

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

## 0.70.0

### Minor Changes

- f70f171: **`useImagePicker()` lets the viewer pick from the images they already have on Civitai (#626).** `const { open } = useImagePicker()`, then `const image = await open()` opens the host's picker over the viewer's own posted images and generator outputs. It resolves with the image the viewer picked, `{ source, url, width, height, nsfwLevel, imageId? }`, or `null` if nothing was picked. The app never lists the library and receives only what was picked.

  - 🔴 **RELEASE HOLD: do not release this until civitai/civitai#5855 is merged and deployed to civitai.com.** A host that predates it does not answer the message at all, so `open` waits out the human-interaction timeout (10 minutes) and then rejects with `RequestTimeoutError`.
  - 🔴 **A pick can be a mature image.** The viewer is offered what their own browsing settings allow, so `nsfwLevel` can be a mature level (it is never `0`). An app that shows a pick to anyone other than the viewer who picked it has to gate that on `nsfwLevel` itself. The full rule for what is pickable, and what `url`, `width` and `height` mean for each library, is on the `BlockPickedImageInfo` type and in the `@civitai/blocks-react` README.
  - **`url` is not the same thing for both libraries.** A `'posted'` pick's `url` is a resized copy with both sides between 64 and 2048 pixels, not the original file. A `'generated'` pick's `url` is the generator's own output link and may stop working after a while: use it promptly and do not store it.
  - **Several images in one session.** `open({ multiple: { max } })` resolves with a **list** of up to `max` images, or `[]` if nothing was picked. `max` is a whole number of at least 1. A value above 20 (`IMAGE_PICKER_MULTIPLE_MAX`) is clamped to 20; `0`, a negative number or a fraction rejects before anything is sent. `open({ multiple: maybe ? { max } : undefined })` is accepted too, and resolves with either shape.
  - **One library only.** `open({ sources: ['posted'] })` or `open({ sources: ['generated'] })` offers just that library. Leaving `sources` out offers both. An empty `sources`, or a value other than `'posted'` and `'generated'`, rejects before anything is sent.
  - **`imageId` is set only on a `'posted'` pick.** A generator output that was never posted has no image id.
  - **`null` and `[]` mean nothing was picked.** Usually the viewer closed the picker (a signed-out viewer sees it with a sign-in button, and closing it is the same). The host also answers that way at once, without showing a picker, while the app is viewed in review mode or is not ready.
  - **A refusal rejects.** If the host refuses the request, `open` rejects with an `Error` carrying the host's message, for a single pick and a `multiple` pick alike. A `multiple` reply that carries no list rejects with `the host returned no image list`.
  - **Page apps only.** On any other surface the host answers at once and `open` rejects with `unsupported on this host`.
  - **No scope is needed**, and the request carries no token.
  - **As a generation source:** a pick's `url` is Civitai-hosted, so `{ url, width, height }` passes the generation body's source-image URL check. Nothing more is promised: the generation body's own rules still apply, including 64 to 2048 pixels per side, which a generated pick can exceed.
  - New exports from `@civitai/blocks-react`: `useImagePicker`, `IMAGE_PICKER_MULTIPLE_MAX`, and the types `UseImagePicker`, `ImagePickerOpenOptions` and `ImagePickerMultiple`.
  - `@civitai/app-sdk`: the message union gains `OPEN_IMAGE_PICKER { requestId, sources?, multiple? }` and `IMAGE_PICKER_RESULT { requestId, selected?, selectedImages?, error? }`, plus the types `BlockImagePickerSource` and `BlockPickedImageInfo` on `./blocks`. `OPEN_IMAGE_PICKER` is added to `BLOCK_TO_PARENT_MESSAGE_TYPES`. Use this `@civitai/app-sdk` release or later with this `@civitai/blocks-react` release: an older one does not have the two types.
  - The reply validator accepts `IMAGE_PICKER_RESULT` with a string `error`, or with `selected` / `selectedImages` whose every entry has a known `source`, a non-empty `url`, positive `width` and `height`, a numeric `nsfwLevel`, and an `imageId` that is either absent or a positive whole number. A list with one malformed entry is dropped whole.
  - **Mock host (`createMockHost` / `Harness`, `@civitai/blocks-react/testing`):** answers at once, with no picker to click through. New option `cannedImagePicks` is the viewer's library; it defaults to one posted image and one generated image. The mock keeps the images matching the request's `sources`, then answers a single pick with the first and a `multiple` pick with the first `max` (capped at 20). `null` or `[]` simulates a viewer who closes the picker. Like the host, it offers a repeated image once and drops an `imageId` from a generated image. It does not model browsing settings: it returns whatever `nsfwLevel` an entry carries. It answers an invalid `sources` or `multiple` with an error, and `unsupported on this host` on a model-slot `context`. It can be changed at runtime through `setScenario`.
  - **`dev:live`:** refuses the request, because nothing a dev token can call lists the viewer's images. `open` rejects with `the image picker is not supported in dev:live — use dev:mock`.

## 0.69.1

### Patch Changes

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

## 0.69.0

### Minor Changes

- 469e645: **`BLOCK_READY` now reports which SDK the block was built with, and its version.**

  The `BLOCK_READY` payload gains two optional fields:

  - `sdkName`: which package's transport sent the message. `'blocks-react'` for `@civitai/blocks-react`, `'sdk'` for `@civitai/sdk`. The two packages version independently, so a version alone cannot tell them apart.
  - `sdkVersion`: that package's plain semver, with no package name and no `v`.

  Both transports now send them, so the host can see which SDK versions are in use.

  They are informational. Neither is a protocol version and nothing is negotiated on them. They are optional in both directions: blocks built before this release omit them, and a host that does not read them ignores them. No migration is needed.

  `@civitai/app-sdk`: type only. `BlockToParentMessage`'s `BLOCK_READY` payload is now `{ height: number; sdkVersion?: string; sdkName?: 'blocks-react' | 'sdk' }`.

## 0.68.0

### Minor Changes

- 92f854d: **A registered-step estimate with no price quote now fails with an `errorCode` instead of showing the step's declared price.**

  `KnownBlockWorkflowErrorCode` gains three values. They apply to a REGISTERED `kind: 'step'` body (one with a `step` id), not the pass-through `$type` arm. Each arrives on `estimate()` (which rejects with `WorkflowEstimateError`) and on that body's cell of a batch estimate, as `{ workflowId: 'failed', status: 'failed', error, errorCode }` with no `cost`:

  | `errorCode`                | Means                                                                       | `error`                                                                                                                                                                                                                                                                  |
  | -------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `'step_quote_rejected'`    | the orchestrator refused the request; resending the same body will not help | `No price quote for this step: the orchestrator rejected the request: <reason>` when the reason is safe to show, else `No price quote for this step: the orchestrator rejected the request; check the step inputs and references (retrying the same body will not help)` |
  | `'step_quote_unavailable'` | no usable answer; the one a retry can clear                                 | `No price quote for this step: none could be obtained; try again`                                                                                                                                                                                                        |
  | `'step_quote_unpriced'`    | the orchestrator answered without a price                                   | `No price quote for this step: the orchestrator answered without one`                                                                                                                                                                                                    |

  `submit()` is unchanged.

  `@civitai/blocks-react`: README only — a refusal table for the three codes. The mock host always quotes a registered step, so it does not send them.

## 0.67.0

### Minor Changes

- 61c1cae: **Confirmed steps: a pass-through job priced above the per-call budget can run once the viewer confirms its exact price. Plus labelled 3D outputs.** Mirrors the host contract of civitai/civitai#5786. Additive: nothing changes for a host that does not carry it, and nothing changes for a body within the budget.

  🔴 **Availability.** The host side is behind the per-viewer flag `app-blocks-confirmed-step`, which ships off, and requires a civitai.com host carrying civitai/civitai#5786. Page apps only, `ai:write:budgeted`, a signed-in viewer. Refused for development, dev-tunnel and review tokens, so **`dev:live` cannot exercise it** — build the flow against the mock host. Where the feature is unavailable nothing errors: the estimate simply carries no `stepQuote`.

  **`@civitai/app-sdk`** (`@civitai/app-sdk/blocks`)

  - `BlockWorkflowSnapshot.stepQuote?: BlockStepQuote` (`{ quoteId, total, stepType, expiresAt }`) — on a pass-through `step` estimate whose **fixed** price (positive, not variable or metered) is above the token's per-call budget and at most `BLOCK_CONFIRMED_STEP_MAX_BUZZ_PER_JOB` (5,000). `total` is the price the viewer confirms and is charged. Single-use; expires after 15 minutes.
  - Only a **single** estimate carries `stepQuote`; a batch-estimate cell never does. Where a quote would be granted, the estimate fails instead (the `'failed'` snapshot, which `estimate()` rejects with) for a training `$type` in any casing — `a training step type cannot run as a confirmed step — use kind:'training'` — and for an `input` that is not plain JSON (including an empty slot in a sparse array) — `a confirmed step needs plain JSON input (objects, arrays, strings, finite numbers, booleans, null) — <path> is <what>` (match on the text before the dash). Both are server messages with no `errorCode`.
  - `WorkflowBodyPassThroughStep.quoteId?: string` — set only on a confirmed run. `BLOCK_STEP_QUOTE_ID_REGEX` (`/^sq_[a-f0-9]{32}$/`) is its shape.
  - New message pair: `RUN_CONFIRMED_STEP { requestId, body }` → `CONFIRMED_STEP_RESULT { requestId, snapshot? , error? }`, and `BlockRunConfirmedStepHostError` for the host's own codes: `review-mode`, `block is not ready`, `sign in to run`, `invalid confirmed step request`, `no block token`, `declined`, `daily-limit-exceeded`, `submission-unconfirmed`. `RUN_CONFIRMED_STEP` joins `BLOCK_TO_PARENT_MESSAGE_TYPES`.
  - `KnownBlockWorkflowErrorCode` gains `'daily-limit-exceeded'`: a viewer-confirmed job (a training run or a confirmed step) would exceed what remains today of the daily Buzz limit the viewer set for the app. Nothing was charged. ⚠️ Adding a member to this union is a compile error for a consumer with an exhaustive `switch` over it and no `default`; the field itself was always an open string, and its docs have always said to keep one.
  - `BlockWorkflowSnapshot.model3dOutputs?` and `AppWorkflow.model3dOutputs?`: `BlockModel3dOutput[]` (`{ url, format, variant }`) — which entry of `imageUrls` / `images` is which 3D model (`polyGen`). Every labelled url is still in the image list, unchanged. Omitted when there are none.

  **`@civitai/blocks-react`**

  - **`useRunConfirmedStep()`** → `{ runConfirmedStep(body), pending, error }`, modelled on `useRunTraining()`. `estimate(body)` → `runConfirmedStep({ ...body, quoteId: stepQuote.quoteId })` → `watch(workflowId)`. Sent under the 10-minute human-interaction bound. It rejects with a `RunConfirmedStepError` whose flags carry the money meaning: `.declined` and `.dailyLimitExceeded` (no job), `.refused` (a refunded spend-cap refusal; no job), `.unconfirmed` / `.timedOut` (a job **may** be running and charged), `.signInRequired`. Also exported: `RUN_CONFIRMED_STEP_ERROR_CODES`, `isRunConfirmedStepErrorCode`, `isStepQuoteId`, and the types `UseRunConfirmedStep`, `QuotedStepBody`, `RunConfirmedStepErrorCode`.
  - 🔴 **No automatic retry of any kind.** Every confirmation is its own job — there is no idempotency key — so after `submission-unconfirmed` a retry is a new, separately charged job. The hook never re-sends and never prompts for consent.
  - `runConfirmedStep` refuses, before sending anything, a body whose `quoteId` is missing or not `sq_`-shaped. `useBuzzWorkflow().submit()` refuses a `step` body that carries a `quoteId`, the way it already refuses a training body: only the host's dialog can confirm a quote.
  - The inbound validators accept `CONFIRMED_STEP_RESULT`, `stepQuote` and `model3dOutputs`, and refuse a present-but-malformed value, as for the other optional snapshot fields.
  - **Mock host** (`createMockHost` / `Harness`): a pass-through `step` estimate carries a `stepQuote` whenever the mock's price (`generation.costPerGen`, or `cost`) is above `buzzBudget` (default 200) and at most 5,000, for a signed-in viewer. ⚠️ A test that estimates such a body against the mock and asserts the whole snapshot now sees the extra field. New options: `runConfirmedStepError` (`'declined'`, `'daily-limit-exceeded'`, `'submission-unconfirmed'`, or a server message; `?confirmedStep=declined|daily-limit|unconfirmed` in the dev harness), `runConfirmedStepCapRefusal`, and `generation.model3dOutputs`. As on the server, a batch-estimate cell carries no `stepQuote`, and an over-budget estimate of a training `$type` or of non-plain-JSON `input` fails with the server's message. The mock stores its quotes and refuses an unknown, expired or already-run one, a changed body (compared in canonical form, so key order does not matter), and a plain `SUBMIT_WORKFLOW` carrying a `quoteId`. It has no dialog and prices every estimate as fixed.
  - **`dev:live`** answers `RUN_CONFIRMED_STEP` with a refusal immediately rather than leaving the request to time out.

  No peer-range change: `@civitai/blocks-react` imports the new `@civitai/app-sdk` surface as types only, so its runtime still loads against the existing floor. Install the matching `@civitai/app-sdk` minor to get the new types.

- 07a6986: RELEASE HOLD: mirrors civitai/civitai#5812, which is merged but not yet deployed. Until civitai.com runs it, an estimate of an unpriced `kind: 'workflow'` body still resolves with the spend ceiling as `cost.total`; release this once #5812 is live.

  **A `kind: 'workflow'` estimate with no price quote now fails with an `errorCode` instead of showing the spend ceiling as the price.**

  `KnownBlockWorkflowErrorCode` gains three values. Each arrives on `estimate()` (which rejects with `WorkflowEstimateError`) and on that body's cell of a batch estimate, as `{ workflowId: 'failed', status: 'failed', error, errorCode }` with no `cost`:

  | `errorCode`                    | Means                                                                    | `error`                                                                                                                                                                                                                                                                          |
  | ------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `'workflow_quote_rejected'`    | the orchestrator refused the body; resending the same body will not help | `No price quote for this workflow: the orchestrator rejected the request: <reason>` when the reason is safe to show, else `No price quote for this workflow: the orchestrator rejected the request; check the step inputs and references (retrying the same body will not help)` |
  | `'workflow_quote_unavailable'` | no usable answer; the one a retry can clear                              | `No price quote for this workflow: none could be obtained; try again`                                                                                                                                                                                                            |
  | `'workflow_quote_unpriced'`    | the orchestrator answered without a price                                | `No price quote for this workflow: the orchestrator answered without one`                                                                                                                                                                                                        |

  `submit()` is unchanged: the same unquoted body still proceeds, reserved at the app's per-generation budget × the number of steps. A failed estimate does not predict a refused submit. A workflow with a training step or a `repeat` is still refused on both, with the codes it had (`training-quote-*`, `workflow_repeat_unbounded`); the message now states the cause (`workflow step N: a workflow with a repeat needs a price quote and <cause>`), and only `none could be obtained; try again` is one a retry of the same body can clear.

  **Migration.** An app that renders `cost.total` from a workflow estimate should catch `WorkflowEstimateError` and branch on `err.snapshot.errorCode`. The docs no longer say that an estimate equal to the ceiling may be unpriced; that remains true only of a host without #5812.

  **Mock host (`@civitai/blocks-react/testing`).** `generation.workflowUnpriced` now also takes the cause, `'rejected' | 'unavailable' | 'unpriced'` (type `MockWorkflowQuoteFailure`); `true` keeps working and means `'unavailable'`. With it set, `estimate()` of a workflow with no training step or `repeat` now FAILS with `workflow_quote_<cause>` and the host's message, where 0.71.0 priced it at `buzzBudget` × steps; `submit()` still proceeds at that ceiling with no fee. The training and `repeat` refusals carry the chosen cause (`training-quote-<cause>`). A test that asserted the ceiling as the mock's unpriced estimate now sees a rejection.

## 0.66.0

### Minor Changes

- ec7a8a6: RELEASE HOLD: do not release this until civitai/civitai#5795 (branch `zach/app-blocks-workflow-kind`) is merged and deployed to civitai.com. A host that predates it refuses a `kind: 'workflow'` body, so `estimate()` and `submit()` reject for every app that sends one.

  **A new `WorkflowBody` kind, `kind: 'workflow'`: several orchestrator steps submitted as one workflow, where a later step can consume an earlier step's result.**

  ```ts
  const body: WorkflowBody = {
    kind: "workflow",
    arguments: { prompt: "a lighthouse at dusk" },
    steps: [
      {
        name: "draw",
        $type: "imageGen",
        input: {
          engine: "google",
          model: "nano-banana-2",
          prompt: { $ref: "$arguments", path: "prompt" },
        },
        suppressOutput: true,
      },
      {
        name: "cutout",
        $type: "imageBackgroundRemoval",
        input: { image: { $ref: "draw", path: "output.images[0].url" } },
      },
    ],
  };
  ```

  It goes through the existing messages and hooks: `useBuzzWorkflow().estimate / submit / watch / cancel`, a `useBatchEstimate()` cell, and `useWorkflowBatch()`. There is no new bridge message and no new hook.

  - **The body.** 1 to 8 steps (`BLOCK_WORKFLOW_MAX_STEPS`), each `{ name?, $type, input, suppressOutput? }`, plus optional `arguments`. A value anywhere in `input` may be a reference `{ $ref, path, default?, format? }`, where `$ref` is `'$arguments'`, an earlier step's `name`, or an earlier unnamed step by position (`'$0'`). A step cannot reference itself or a later step. A `name` matches `/^[a-z][a-z0-9_-]{0,31}$/`, is unique within the body and is not `block-step`. `suppressOutput: true` marks an intermediate step whose images are not surfaced. There is no `maxBuzz`: the ceiling is the app's per-generation budget × the number of steps, enforced by the host. Any orchestrator `$type` is accepted except the platform-internal ones (scanners, moderation classifiers, hashing, web scrape/search, and the retired `textToImage` step type).
  - **`repeat` over `arguments` only, at most 16 iterations** (`BLOCK_WORKFLOW_REPEAT_MAX_ITERATIONS`, nested repeats multiplied). Its input is exactly `{ for: { $ref: '$arguments', path, as }, template: { $type, name?, input? } }`, `path` naming an array in `arguments`, nested at most 4 deep; the `as` name may not equal a step name. Repeat children appear in `snapshot.steps` as `<name>.<n>`. The single-step pass-through `kind: 'step'` arm now refuses `repeat` outright, since it has no `arguments` to iterate.
  - **`merge`**: every `fields` entry needs a string `$ref` (`$arguments` or an earlier step, never a repeat variable) and a `reduce`; each counts toward the 64-reference cap.
  - **Velocity**: the app's velocity limit counts one unit per step, and a `repeat` step one per iteration.
  - 🔴 **The estimate is not a maximum.** The orchestrator re-prices a step once the values it references are known and charges the difference.
  - **A workflow the host cannot price still proceeds**, reserved at the ceiling — except one containing a training step (refused without a quote, as on the single-step arm) or a `repeat` step at any depth (also refused without a quote, before any reservation, as `workflow_repeat_unbounded`).
  - **One author fee per workflow**, on the quoted base, itemised as `cost.authorFee` on the estimate. If the workflow bills more, the fee charged is held to the fee shown; a workflow that does not succeed has its whole fee reversed, even if earlier steps delivered output.
  - **`BlockWorkflowSnapshot.steps`** (optional): each step's `name`, `$type`, `status`, `imageUrls`, `output` and `error`. Top-level `imageUrls` is the union of the steps that did not set `suppressOutput`; `cost` stays workflow-level. 🔴 A `failed` snapshot can carry `cost.total > 0` and usable `imageUrls`, because steps that succeeded before the failing one stay charged.
  - **Four new `errorCode` values** on `KnownBlockWorkflowErrorCode`: `workflow_step_denied`, `workflow_ref_invalid`, `workflow_too_many_steps`, `workflow_repeat_unbounded`.

  `@civitai/app-sdk` adds the types `WorkflowBodyWorkflow`, `WorkflowBodyWorkflowStep`, `WorkflowStepRef`, `WithWorkflowStepRefs<T>` (a typed input with references allowed in it) and `BlockWorkflowStepSnapshot`, and the constants `BLOCK_WORKFLOW_MAX_STEPS` and `BLOCK_WORKFLOW_REPEAT_MAX_ITERATIONS`. Adding a member to `WorkflowBody` is a compile error for code that `switch`es exhaustively over `kind`; add a `'workflow'` case.

  `@civitai/blocks-react`:

  - The inbound validator accepts `snapshot.steps` and drops a snapshot whose `steps` is malformed or carries a step status outside the six workflow statuses.
  - The mock host (`createMockHost` / `Harness`) estimates, submits and polls the kind. It prices each step with `generation.costPerGen` (a function now receives the step as a second argument, `MockWorkflowStepInfo`, exported from `/testing`) multiplied by a `repeat` step's iteration count, and adds `generation.authorFee` once. It refuses more than 8 steps; a bad step name or a malformed `repeat`; an unbounded `repeat`; a self, forward or unknown reference, a bad `merge` source or a repeat `as` name equal to a step name; and a platform-internal `$type` — with the four codes above and in that order, on estimate, batch estimate and submit. Polls report `steps`, finishing them in order, with `suppressOutput` honoured. The new `generation.failWorkflowStep` knob fails one named step so a partial failure can be tested. The spend-scope refusal applies to this kind as to every other. The mock checks where a reference points, not whether its `path` exists; it never re-prices and does not expand repeat children. `generation.workflowUnpriced: true` simulates a workflow the host could not quote: one with a training step is refused (`training-quote-unavailable`), one with a `repeat` at any depth is refused (`workflow_repeat_unbounded`), and any other is reserved at `buzzBudget` × steps with no fee.

## 0.65.1

### Patch Changes

- f7f4697: Docs only: the `useWorkflowBatch` README and two doc comments said each grid cell is submitted "with its own confirmation". The host shows no confirmation dialog for a submit; any confirm step is the app's own UI. No behaviour change.

## 0.65.0

### Minor Changes

- 9cb2cef: **A training price-quote refusal now carries a machine-readable `errorCode`.** `BlockWorkflowSnapshot` gains an optional `errorCode`, a stable companion to `error` for a block to branch on instead of matching the prose. The host already sends it (civitai/civitai#5689 is live); until now the SDK did not declare it.

  - **Where it appears:** the refusal for a pass-through `step` body whose `$type` is a training type (`'training'` or `'imageResourceTraining'`) when the host could not get a price quote: `{ workflowId: 'failed', status: 'failed', error, errorCode }` with no `cost`. That is the reply to `estimate()` (rejects with `WorkflowEstimateError`), to `submit()` (rejects with `WorkflowSubmitError`, before anything is reserved), and to that body's cell in a batch estimate. Read it from `err.snapshot.errorCode`. The `kind: 'training'` arm does not set it.
  - **Known values** (new exported type `KnownBlockWorkflowErrorCode`): `'training-quote-rejected'` (the request itself was refused; resending it will not help), `'training-quote-unavailable'` (no usable answer; a retry may succeed), `'training-quote-unpriced'` (answered without a price).
  - 🔴 **An unknown value is possible.** The field is typed `KnownBlockWorkflowErrorCode | (string & {})`, the host may add codes, and the inbound validator accepts any string. Keep a default branch.
  - **Absent** on every other reply and from a host that predates the field.
  - The inbound snapshot validator accepts the field and refuses a present value that is not a string, as it does for the other optional snapshot fields. (Earlier `@civitai/blocks-react` releases already delivered the field untouched at runtime, since the validator does not strip unknown keys; it was just untyped and unchecked.)
  - **Mock host:** unchanged. It does not quote training steps, so it has no refusal to attach a code to.

## 0.64.1

### Patch Changes

- 7e188ca: Re-vendor the canonical App Block manifest schema from
  https://civitai.com/schemas/app-block/v1.json.

  The vendored schema is published — it ships in the tarball, is exported as
  `./schemas/app-block/v1.json`, and `defineBlock` validates against it at
  runtime — so mirroring the bytes only takes effect once the package is
  released. This changeset is what releases them.

  `patch` is the automated default for a vendored-schema parity fix, correct when
  the re-vendor is permissive-only, which the reviewer checks before merging. The
  rule and what counts as a tightening are in `RELEASING.md`:
  https://github.com/civitai/civitai-app-starters/blob/main/RELEASING.md

  (That is an absolute URL on purpose: this text is copied verbatim into the
  published CHANGELOG, where a relative repo path resolves to nothing — and
  `RELEASING.md` is not in the npm tarball.)

## 0.64.0

### Minor Changes

- d642754: **`useBatchEstimate()` prices a grid of generations in one request (#578, item 1).** `const { estimateBatch } = useBatchEstimate()`, then `estimateBatch(bodies)` sends up to 16 workflow bodies, each exactly what `useBuzzWorkflow().estimate()` takes. It resolves with `{ cells, aggregate }`: `cells[i]` answers `bodies[i]`, either `{ ok: true, cost, snapshot }` or `{ ok: false, error, timedOut, snapshot }`, where `error` is the same `WorkflowEstimateError` a single `estimate()` of that body rejects with. `aggregate` is `{ total, pricedCells, cellCount }`. `total` sums the cells that priced and covers the whole list only when `pricedCells === cellCount`.

  - 🔴 **RELEASE HOLD: do not release this until civitai/civitai#5696 is merged and deployed to civitai.com.** A host without it does not answer the message at all, so `estimateBatch` waits out its timeout (120 s by default) before rejecting.
  - **Estimate only.** Nothing is submitted and no Buzz is held or spent. There is no batch submit, watch or cancel. Each cell is still submitted with `useBuzzWorkflow().submit()` and its own confirmation.
  - **One request against the estimate allowance per call**, however many cells. Cells are metered on an allowance of their own, shared the same way (on a page app, by every viewer of the app). A call over either limit is refused whole.
  - `kind: 'training'` bodies are refused per cell; estimate a training run with `estimate()`.
  - **Whole-call failures reject with `BatchEstimateError`**, whose `code` is one of `'unsupported'` (the host answered `unsupported on this host`), `'timeout'` (no reply in time), `'invalid-request'` (empty, or more than `BATCH_ESTIMATE_MAX_CELLS` = 16 bodies, refused before sending) or `'failed'` (anything else, with the host's text on `hostError`). Fall back to one `estimate()` per cell only on `'unsupported'`; the README shows how. A `'timeout'` usually means a slow host, not an old one: show the estimate as unavailable and retry later rather than sending one estimate per cell. An app that must detect a host predating the message can probe once with a one-body batch and a short `estimateBatch(bodies, { timeoutMs })`.
  - **The host bounds the time one call takes.** When its budget runs out the call still resolves, with the cells that priced and `ok: false` cells with `timedOut: true` for the rest. Branch on `timedOut`, not on `snapshot.error`: the hook maps the host's wording so apps never match it.
  - New exports: `useBatchEstimate`, `BatchEstimateError`, `BATCH_ESTIMATE_MAX_CELLS`, and the types `UseBatchEstimate`, `BatchEstimateResult`, `BatchEstimateCell`, `BatchEstimateErrorCode`, `EstimateBatchOptions`, `BlockEstimateBatchAggregate`.
  - `@civitai/app-sdk`: the message union gains `ESTIMATE_WORKFLOW_BATCH { requestId, bodies }` and `ESTIMATE_BATCH_RESULT { requestId, snapshots?, aggregate?, error? }`, plus the `BlockEstimateBatchAggregate` type on `./blocks`.
  - The reply validator accepts `ESTIMATE_BATCH_RESULT` with either a bare string `error` or `snapshots` (each a valid workflow snapshot) plus a numeric `aggregate`. It refuses anything else.
  - **Mock host (`createMockHost` / `Harness`):** prices each cell exactly as it prices one `ESTIMATE_WORKFLOW` of that body. `costPerGen` and `failEstimate` apply per cell, and a training cell is refused as the server refuses it. New option `generation.batchEstimate`: `'supported'` (default), `'unsupported'` (replies `unsupported on this host`) or `'silent'` (never replies, like an older host). New option `generation.batchEstimateTimedOutCells`: cell indices answered with the host's per-cell snapshot when its time budget runs out (they come back `timedOut: true`). Both can be changed at runtime through `setScenario`.
  - **`dev:live`** forwards the call to `blocks.estimateWorkflowBatch`. Against a civitai.com without that procedure it rejects with `'failed'` (the server's not-found text), not `'unsupported'`.

- 0a049d8: **A price quote now itemises the app fee: `cost.authorFee` (civitai/civitai-app-starters#579).** `BlockWorkflowSnapshot['cost']` was `{ total }`, and `total` includes the app author's per-generation fee, so an app could not show "generation X + app fee Y". `cost` gains an optional `authorFee`: the part of `total` that is the fee, in whole Buzz. `total` keeps its meaning and value, so an app that never reads the new field is unaffected.

  - 🔴 **RELEASE HOLD: do not release this until civitai/civitai#5688 is merged and deployed to civitai.com.** The field is sent by the host. Against a host that predates that change `cost.authorFee` is **absent** on every reply and `total` is exactly what it is today, so nothing breaks, but the documented field would not appear.
  - **A number** on the `estimate()` result for a `textToImage` or registered-`step` body, and on the refusal `submit()` resolves for those kinds when a budget, spend cap or rate limit refuses the quoted price. **`0` means a fee was looked up and none applies** to the request.
  - **Absent** when the total is not itemised: an older host; every snapshot of a submitted workflow (`submit` success, `poll`, `cancel`), whose `total` is the generation's realized cost; the registered-`step` `submit()` refusal for a missing orchestrator price quote, which refuses before any fee is looked up; and `customComfy`, pass-through `step` and `training` quotes, which price no fee. Do not read absent as `0`.
  - The inbound snapshot validator accepts the field and refuses a present value that is not a finite number `>= 0`, as it does for the other optional snapshot fields.
  - **Mock host (`createMockHost` / the dev harness):** new `generation.authorFee` (a number, a `(body) => number`, or `false`; URL `?authorFee=<n>` / `?authorFee=off`). The fee is added into the quote's `cost.total` on top of `costPerGen` and itemised beside it, on the estimate and on the `submitCapRefusal` reply, for `textToImage` and registered-`step` bodies. A simulated balance is debited `costPerGen + authorFee`. 🔴 **The default is `0`, so those two replies now carry `authorFee: 0`** where they carried `cost: { total }` alone; a test that deep-equals the mock's `cost` needs the extra key, or `authorFee: false` to simulate an older host.

- 94f3c2b: **`useResourcePicker()` can collect several LoRAs in one picker session (#580).** Pass `multiple: { max }` and `open` resolves with a **list** of the picked resources, in the order the viewer picked them, instead of a single resource: `const loras = await open({ resourceType: 'LORA', multiple: { max: 3 } })`. Dismissing the picker resolves with `[]`. Each entry is the same `BlockResourceInfo` a single pick returns, and every id is still re-validated at estimate and submit.

  - 🔴 **RELEASE HOLD: do not release this until civitai/civitai#5687 is merged and deployed to civitai.com.** A host that predates it ignores `multiple` and opens the single-pick picker. `open` still resolves with a list there, of the one LoRA the viewer picked or `[]`, so nothing breaks, but the viewer cannot pick several until the host ships.
  - **Without `multiple`, nothing changes.** `open` sends the same message and resolves with one resource or `null`, exactly as before.
  - **LoRA only.** `multiple` with `resourceType: 'Checkpoint'` is a type error, and at runtime `open` rejects before sending anything. It is never treated as a single pick.
  - **`max` is a whole number of at least 1, capped at 5**, the cap on `additionalResources`. A larger value is clamped to 5; `0`, a negative number or a fraction makes `open` reject. The cap is exported as `RESOURCE_PICKER_MULTIPLE_MAX`. The host applies the same clamp and the same refusals.
  - `baseModelGroup` works with `multiple` as it does for a single pick.
  - If the host refuses a `multiple` request, `open` rejects with the host's message.
  - New exports from `@civitai/blocks-react`: `RESOURCE_PICKER_MULTIPLE_MAX` and the types `ResourcePickerOpenOptions` and `ResourcePickerMultiple`.
  - `@civitai/app-sdk`: the `OPEN_RESOURCE_PICKER` payload type gains `multiple?: { max: number }`, and `RESOURCE_PICKER_RESULT` gains `selectedResources?: BlockResourceInfo[]` and `error?: string`. All optional, so existing callers are unchanged. A single-pick reply still carries only `selected`.
  - The reply validator checks every entry of `selectedResources` the way it checks `selected`. A list with one malformed entry is dropped whole.
  - **Mock host (`createMockHost` / `Harness`, `@civitai/blocks-react/testing`):** a `multiple` request resolves with two curated LoRAs by default, cut to the request's `max`. New option `cannedMultiPicks` sets the list; `null` or `[]` simulates a dismissed picker, and `cannedPicks: { LORA: null }` dismisses both pick modes. The mock answers a raw `multiple` + Checkpoint request, or an invalid `max`, with the host's error.
  - **`dev:live`:** the in-harness picker has a multi-select mode. A card click stages or un-stages a LoRA, and the "Add" button sends the staged list in the order it was staged.

- 7bffea3: **Rate-limited shared-storage writes now say when to retry (#597).** When the server refuses a shared write because the viewer's per-app budget is empty, `useSharedStorage()`'s `append`, `update`, `vote`, `unvote`, `withdraw` and `report` reject with the new **`SharedStorageRateLimitError`**, carrying `retryAfterSeconds` (whole seconds, at least 1) and `retryAt` (an ISO-8601 instant). It extends `Error`, the class every other shared-storage refusal is thrown as, so existing `catch` code keeps working and `.message` is still the server's text (`Too many submissions — retry in 312s`). A refusal without the metadata (an older host, or a refusal that is not a rate limit) is still a plain `Error`.

  - `@civitai/app-sdk`: new type `SharedStorageRateLimit` on `./blocks`, and an optional `rateLimit?: SharedStorageRateLimit` on the six shared write replies (`SHARED_APPEND_RESULT`, `SHARED_UPDATE_RESULT`, `SHARED_VOTE_RESULT`, `SHARED_UNVOTE_RESULT`, `SHARED_WITHDRAW_RESULT`, `SHARED_REPORT_RESULT`).
  - **Tolerant of a bad value.** No reply validator checks `rateLimit`, so it can never cause a reply to be dropped. The hook parses it: a malformed one (wrong types, a non-integer or a value below 1, a missing field, an unparseable `retryAt`, a non-object) is ignored and the refusal is thrown as a plain `Error`.
  - **`dev:live`** forwards `error.data.rateLimit` from the tRPC refusal onto the bridge reply. It does not retry a shared-storage write: only POLL retries transient statuses, and a 429 on POLL is still retried.
  - **Mock host:** new `shared.rateLimitNext` (refuse the next N writes as rate-limited) and `shared.rateLimit` (`{ retryAfterSeconds?, retryAt? }`, defaulting to 60 s from now), both settable through `setScenario`.
  - README: a new "Shared-storage write limits" section under `useSharedStorage()` lists the per-(viewer, app) write limits, the refusal shape and how to handle the error.

## 0.63.0

### Minor Changes

- 02242ee: **The manifest gains an optional `analytics` (custom events) declaration, typed and validated.** `analytics.events` maps an event name to an optional `description` and a `properties` map, and each property is `{ type: 'enum', values: string[] }`, `{ type: 'number' }` or `{ type: 'boolean' }`. There is no free-text string type.

  - **Types.** `BlockManifestV1.analytics`, plus the exported `BlockAnalyticsDeclaration`, `BlockAnalyticsEventDeclaration` and `BlockAnalyticsPropertyDeclaration` from `@civitai/app-sdk/blocks` and `@civitai/app-sdk/manifest`.
  - **Schema.** Re-vendors the canonical App Block manifest schema from https://civitai.com/schemas/app-block/v1.json, which now declares `analytics`. `defineBlock` validates against it: event and property names must match `^[a-z][a-z0-9_]{0,63}$`; at most 50 events and 10 properties per event; an enum declares 1 to 50 distinct non-empty values of at most 64 characters; a `description` is at most 200 characters; no other keys are allowed at any level.
  - 🔴 **This is a tightening, which is why the bump is `minor`.** The schema root allows undeclared keys, so until now a top-level `analytics` key of any shape passed `defineBlock` unvalidated. A manifest that already carries an `analytics` key that does not match the declaration above now fails.
  - The platform's manifest validator remains authoritative.

### Patch Changes

- 5f60c53: **`defineBlock` now reports the right error for a rejected `analytics` property declaration.** A property declaration is one of three shapes selected by its `type`, and a rejected one used to be reported with the first shape's rule whichever `type` it named. It is now reported against the shape its `type` names:

  - `{ type: 'number', min: 0 }` and `{ type: 'boolean', label: 'x' }` used to say `…values is required`. They now name the unknown key: `…min is not a known property when \`type\` is "number"`.
  - `{ type: 'number', values: ['1'] }` used to say `…type must be equal to constant`. It now says `…values is not a known property when \`type\` is "number"`.
  - An unknown key on an `enum` declaration keeps its field and now ends `when \`type\` is "enum"`instead of`here`.

  `BlockManifestError.field` moves with the message in the first two cases (to the offending key). **No verdict changes:** every manifest is accepted or rejected exactly as before, and every other message is unchanged.

## 0.62.0

### Minor Changes

- e1912ed: **`useUploadImageBytes()` uploads an image the block produced in the tab, so the app can post it (#582).** `const { upload } = useUploadImageBytes()`, then `upload(bytes, { filename? })` sends an `ArrayBuffer` to the host with no picker. It resolves with the same moderated image a picked `useImageUpload()` upload returns (`imageId`, `nsfwLevel`, `contentRating`, `url`). Post it through the existing `useCreatePostFromApp()` as `{ kind: 'published', imageIds: [image.imageId] }`. The contract is civitai/civitai#5639.

  - 🔴 **RELEASE HOLD: do not release this until civitai/civitai#5639 is merged and deployed to civitai.com.** That PR is still gaining commits and will merge whole, so no intermediate head of it is enough. A host that predates the variant ignores `bytes` and opens its upload picker instead, so the call settles on whatever the viewer picks.
  - **Page apps only, and the token needs `posts:write:self`.** On a slot (model) host the call rejects at once with the host's generic `unsupported on this host`. The server refuses the upload without the scope, and the hook does not prompt for it: ask first with `useRequestConsent()` and upload once `useBlockToken().scopes` holds it.
  - **Images only:** PNG, WebP or JPEG by magic bytes, else `file type is not allowed`. The cap is 40 MiB; the hook refuses a larger buffer before sending it, with the host's error `file exceeds the maximum upload size`. The host also allows 3 uploads and 80 MiB per 60 seconds per page (`busy`). A `Blob`, a typed array or an empty buffer is `invalid image-upload request`. The upload is blocking: the host replies once the scan settles.
  - `upload` rejects with the host's error string, or a server message passed through verbatim, on every refusal. It rejects with `the host returned no uploaded image` when a reply carries neither an image nor an error. With no reply in 10 minutes it rejects with a `RequestTimeoutError`; the image may still have been stored, so a retry after a timeout can create a duplicate.
  - `@civitai/app-sdk`: the `OPEN_IMAGE_UPLOAD` payload type gains `bytes?: ArrayBuffer` and `filename?: string`, and `IMAGE_UPLOAD_RESULT` gains `error?: string`. Both are optional, so existing callers are unchanged.
  - The reply validator now accepts `IMAGE_UPLOAD_RESULT { requestId, error }` and refuses a non-string `error`. Without that, a refusal would have been dropped and the hook would have waited out its timeout.
  - **Mock host (`createMockHost` / `Harness`, `@civitai/blocks-react/testing`):** the `bytes` variant runs the host's checks in the host's order: the request shape (`invalid image-upload request`), the cap, the 60-second window (`busy`), then the type. New options: `uploadImageBytesResult` (the image an accepted upload returns), `uploadImageBytesError` (a forced refusal after those checks; live-tunable via `setScenario`, and `undefined` clears it), `onUploadImageBytes` (the sniffed type, the stored filename and a copy of the bytes) and `postableImageIds` (ids seeded as already issued and postable, as production treats an image this app stamped for the viewer in an earlier session that is not in a post yet). `workflow` sources are unchanged. The mock does not model the page-only rule, the scope check, the real scan or an older host's picker.
  - 🔴 **BREAKING (dev host): the mock's `CREATE_POST_FROM_APP` now refuses a `{ kind: 'published' }` source naming an id it did not issue.** It uses the refusal strings of the server's `resolveAppPublishedImages`, but not its data. Production accepts the viewer's own images that this app stamped and that are not in a post yet, from this session or an earlier one. The mock accepts only ids it issued as postable in this session (an accepted bytes upload or a `PUBLISH_GENERATION_OUTPUTS` reply) plus the ids seeded with `postableImageIds`, each in one post only. Anything else is refused with `an image is not available to post` (or `no valid image ids in a published source` when the source has no positive integer id).
    **What breaks.** A test or harness that posted a `published` id the mock never issued now gets that refusal. That includes a picked `useImageUpload()` id, which production also refuses because it leaves picked uploads unstamped.
    **Migration.** For an image the block uploaded before the test started, seed it: `createMockHost({ postableImageIds: [id] })`. Otherwise drive the id through the mock first, with `PUBLISH_GENERATION_OUTPUTS` (`usePublishGenerationOutputs().publish()`, ids from `publishImageIds`) or an accepted `useUploadImageBytes()` upload. A picked `useImageUpload()` id cannot be posted as `published` in production either, so a test relying on that should change.
  - `dev:live` has no bytes path: it replies dismissed, as it does for the picker, so `upload` rejects with `the host returned no uploaded image`. Its console message for a bytes upload now says so and names `createMockHost({ uploadImageBytesResult })`.

## 0.61.0

### Minor Changes

- 529e5b2: **`useSaveImage()` can save a file the block produced in the tab (#583).** `saveImage({ bytes, filename? })` hands an `ArrayBuffer` to the host, which downloads it from its unsandboxed top frame. This is the sanctioned way for an in-tab tool, such as a metadata healer or an exporter, to deliver a file. A blob-anchor `<a download>` does nothing in a block, because its sandbox lacks `allow-downloads` and the validator refuses that token for unverified blocks.

  - **Page apps only.**
  - **The host classifies by content.** PNG, WebP and JPEG are recognised by magic bytes. Anything else must be valid UTF-8 with no NUL byte: it is saved as JSON when it parses and `filename` ends `.json` (case-insensitive) after the host replaces each `?` and `#` with `_`, and as text/plain otherwise. Everything else is refused with `file type is not allowed`. An empty buffer is refused with `invalid save-image request`. The saved extension is forced from the classified type.
  - **The cap is 50 MiB.** The hook refuses a larger buffer before sending it, with the host's error `file exceeds the maximum save size`. That is the hook's only client-side refusal: every other input is forwarded and judged by the host, which replies `invalid save-image request` to a request that is not exactly one of `url` / `imageId` / `bytes`, or whose `bytes` is not a non-empty `ArrayBuffer` (pass `await blob.arrayBuffer()`, not the `Blob` or a `Uint8Array`). The buffer is copied across `postMessage`, never transferred.
  - 🔴 **A host that predates this variant replies `invalid save-image request`.** Until the civitai.com host ships it, `saveImage({ bytes })` rejects with that string in production.
  - `@civitai/app-sdk`: the `SAVE_IMAGE` payload type gains `bytes?: ArrayBuffer`.
  - **Mock host (`createMockHost` / `Harness`, `@civitai/blocks-react/testing`):** it applies the same request-shape gate and content classification to `bytes`, including the empty-buffer refusal. It also gains a `saveImageError` knob (forced refusal; live-tunable via `setScenario`, and `undefined` clears it) and an `onSaveBytes` callback reporting what would have been downloaded (the classified type, the filename with its forced extension, and a copy of the bytes). Its invalid-request error is now the host's string `invalid save-image request`, where it used to be `INVALID_REQUEST`. A `SAVE_IMAGE` without a routable `requestId` is now dropped, as its sibling handlers already did. The mock does not model the page-only refusal or the host's `busy` concurrency cap; force `busy` with `saveImageError`.
  - `dev:live` still refuses every `SAVE_IMAGE`, the `bytes` variant included.

## 0.60.0

### Minor Changes

- a207b1e: Catalog sync: two step types the orchestrator accepts are now in `WORKFLOW_STEP_TYPES`.

  - `liveTextToSpeech`: streaming text-to-speech. Inputs mirror `textToSpeech`, limited to low-latency streaming voices; the step's output gives an input URL you post text chunks to and one continuous audio stream (`pcm` or `ogg`) for the whole session.
  - `promptModeration`: listed under "Platform internals" — it serves Civitai's own pipelines and is not meant for third-party apps. It moderates a positive / negative prompt pair and returns a calibrated score, threshold and flag per label, along with the model and policy version used.

  **Why `minor`.** `WorkflowStepType` is `keyof typeof WORKFLOW_STEP_TYPES`, so this widens an exported union. It is purely additive: nothing that compiled before stops compiling, and there is no runtime change. Both types sit in the `CatalogStepTypesWithoutAGeneratedType` ledger until `@civitai/client` republishes with templates for them.

## 0.59.0

### Minor Changes

- 2a0f4c9: Sync the vendored App Block manifest schema + SDK constants with the canonical server-published schema (https://civitai.com/schemas/app-block/v1.json). Adds the 4-segment App Store sub-listing scope `apps:store:items:write` (civitai/civitai#5511 — publish the viewer's own app items as store cards under the calling app) to `BLOCK_SCOPES` (`APPS_STORE_ITEMS_WRITE`) and the schema's `scopes` enum, and names it in the schema's `scopeJustifications` sensitive-scope list. The scope is SENSITIVE (a declaring manifest must justify it, or the server rejects it at submit — not checked by `defineBlock`, see `KNOWN_GAPS`) and consent-exempt on the server (gated per call). Additive for authors: `defineBlock` now accepts a manifest declaring it; nothing previously accepted is rejected.

### Patch Changes

- e174afd: Docs only. `@civitai/components` MARKUP.md: correct which in-repo pages set an ancestor text colour — no in-repo page sets `#1a1a1a` / `#e6e6e6` any more — every `starters/examples/*` app sets `color: var(--civitai-color-text)` on `:root` and `civitai-block-starter` on `body`, so they join `demo/` and `playground/` as pages that inherit the token. `@civitai/app-sdk` README: the `blockManifestPlugin` sentence no longer counts "six" examples (there are eleven, and all register it).

## 0.58.0

### Minor Changes

- 830aa0e: App Blocks `kind: 'training'` — train a LoRA from a page app, priced by a real quote and confirmed by the viewer in Civitai's own dialog.

  Requires a civitai.com host carrying civitai/civitai#5434 and civitai/civitai#5438, with the host flag `app-blocks-training-kind` enabled for the viewer (it ships off). Page apps only, `ai:write:budgeted`, and refused from development and review sessions.

  **`@civitai/app-sdk`**

  - `WorkflowBodyTraining` (`kind: 'training'`) joins the `WorkflowBody` union, with `AiToolkitTrainingParams` mirroring the host's ai-toolkit schema. No `maxBuzz`, no timeout knob.
  - `BlockWorkflowSnapshot.trainingQuote` — `{ quoteId, total, imageCount, expiresAt }` on a training estimate.
  - Messages `PREPARE_TRAINING_DATASET` → `TRAINING_DATASET_RESULT` and `RUN_TRAINING` → `TRAINING_RESULT`, with `BlockTrainingDatasetItem`, `BlockTrainingDatasetResult`, `BlockTrainingRejectionReason`, and the host refusal codes `BlockPrepareTrainingDatasetHostError` / `BlockRunTrainingHostError`.
  - The host bounds as constants: `BLOCK_TRAINING_MAX_BUZZ_PER_RUN` (5000), `BLOCK_TRAINING_DATASET_MAX_ITEMS`, `BLOCK_TRAINING_CAPTION_MAX_CHARS`, `BLOCK_TRAINING_SAMPLE_PROMPTS_MAX`, `BLOCK_TRAINING_SAMPLE_PROMPT_MAX_CHARS`, `BLOCK_TRAINING_TRIGGER_WORD_MAX_CHARS`, `BLOCK_TRAINING_MODEL_KEY_MAX_CHARS`.

  **`@civitai/blocks-react`**

  - `usePrepareTrainingDataset()` → `prepareDataset(items)` with `PrepareTrainingDatasetError`. A resolved dataset always admits at least one image; when nothing is admitted the server's refusal rejects the call. Prompts for `ai:write:budgeted` and retries once on a grant. Sent under the 120s server-work bound (the server's image import alone may take 60s).
  - `useRunTraining()` → `runTraining({ ...body, quoteId })` with `RunTrainingError` (`.declined` = no run; `.refused` / `code: 'refused'` = a spend-cap or temporary-availability refusal of the confirmed run, refunded (the quote is used up), `.message` is the server's reason; `.unconfirmed` = a run may exist, check before retrying). A resolved snapshot is always a submitted run. Ten-minute consent bound; never auto-retried.
  - `useBuzzWorkflow().estimate()` returns the quote; `useBuzzWorkflow().submit()` now refuses a `kind: 'training'` body before sending anything.
  - Inbound validators for both replies and for `trainingQuote` (error fields shape-checked only, rejection reasons checked as strings).
  - Mock host: a kind-faithful training path (stored datasets and quotes, the 5,000 ceiling, single-use quotes) with knobs `trainingDatasetRejected`, `trainingDatasetError`, `trainingQuoteTotal`, `runTrainingError`, `runTrainingCapRefusal`; a dataset with nothing admitted is refused as on the server; `generation.trainedEpochs` now also applies to a `kind: 'training'` run.
  - `dev:live` refuses both training bridges, as the server refuses development tokens for training.

- 206a7b3: Add `trainedEpochs` to `AppWorkflow` rows.

  **`AppWorkflow.trainedEpochs` (`@civitai/app-sdk`).** The app-queue read
  (`useAppWorkflows` / `QUERY_APP_WORKFLOWS`) can now report a training run's
  epochs on each row, so a block can offer "publish epoch n" from its queue
  without polling each run. Same shape and rule as
  `BlockWorkflowSnapshot.trainedEpochs`: only moderation-approved runs are listed,
  the checkpoint itself is not exposed, and the field is omitted when there are no
  epochs. Optional, and absent on hosts that do not emit it yet.

  **Validator (`@civitai/blocks-react`).** The `AppWorkflow` row guard (used by
  both `APP_WORKFLOWS_RESULT` and `CANCEL_APP_WORKFLOW_RESULT`) now shape-checks
  `trainedEpochs` when present, through the same helper as the snapshot guard:
  absent is valid, present-but-malformed drops the reply, and `$type` is checked as
  a string so a host adding a value does not break shipped blocks.

  **Mock host.** The app-queue read still replies with the canned `appWorkflows`
  rows verbatim — they carry no body, so the mock cannot tell a training row from
  any other. Put `trainedEpochs` on the rows you pass there; it reaches the hook
  intact.

## 0.57.0

### Minor Changes

- 1d0d37d: Add the nested-document `srcdoc` helper, and document why a block cannot frame
  its own bundled content.

  **The constraint (#532).** A nested `<iframe src="…">` pointing at an app's own
  bundle can never load, and nothing in the manifest fixes it. Two platform
  policies combine: outside the internal trust tier the sandbox withholds
  `allow-same-origin`, so the block document's origin is **opaque** (measured,
  `window.origin === "null"`); and every path served from
  `https://<blockId>.civit.ai/` carries `Content-Security-Policy: frame-ancestors
…` plus `X-Frame-Options: SAMEORIGIN`, stamped at the platform edge rather than
  by the app's own server.

  An **opaque ancestor matches no `frame-ancestors` source list at all** — `*`
  included, because CSP3 ASCII-serializes the ancestor origin and URL-parses it,
  and `"null"` fails that parse before any source matching happens. So widening
  the allowlist is not a fix either.

  The table below is an **external platform measurement taken on 2026-10-03**, in
  a local two-origin Chromium replica of the platform's frame topology. That
  replica is deliberately not committed — it would be a second, drifting model of
  a platform these packages do not own — so **no test here exercises any row, and
  a green suite says nothing about them.** Treat it as a dated observation, and
  re-measure it if the platform changes its sandbox trust tiers or the response
  headers its static host stamps. Within the replica the no-headers positive
  control is what makes the BLOCKEDs attributable to the headers rather than to
  the harness; that is a claim about the replica's internal consistency, not that
  the replica matches production.

  | nested document's headers                        | result (replica, 2026-10-03) |
  | ------------------------------------------------ | ---------------------------- |
  | _(none)_ — positive control                      | **LOADED**                   |
  | `frame-ancestors *`                              | BLOCKED                      |
  | `frame-ancestors <app-host> <top-host>`          | BLOCKED                      |
  | `frame-ancestors <unrelated>` — negative control | BLOCKED                      |
  | `X-Frame-Options: SAMEORIGIN` only               | BLOCKED                      |

  **`@civitai/app-sdk/blocks` gains two values and three types** — minor, not
  patch, because the `./blocks` subpath grows public surface:
  `fetchNestedDocument(options)` and `NestedDocumentError`, plus
  `FetchNestedDocumentOptions`, `NestedDocument` and `NestedDocumentErrorCode`.
  Zero new dependencies; the module is browser-safe and the subpath stays
  runtime-agnostic. The `<base href>` rewrite itself stays **module-internal**:
  nothing in or out of the tree calls it on its own, and an export is far cheaper
  to add later than to remove once published.

  The helper does the one thing that works: fetch the document's markup (the
  static host answers `Access-Control-Allow-Origin: *`, so a null-origin `fetch`
  succeeds where a frame load does not), rewrite its base URL to the absolute
  location it came from, and hand the string to an iframe's `srcdoc` — which
  inherits the parent's opaque origin and carries no response headers of its own.

  **The `<base href>` is the whole mechanism, and it fails silently.** A `srcdoc`
  document's base URL is `about:srcdoc`, inheriting the embedder's, so every
  relative `src=` in the fetched markup resolves to nothing and no error message
  mentions a base. One rule covers both directions: with no `<base href>` the base
  becomes the **directory of the response's final URL** (`…/game/index.html` →
  `…/game/`), so a redirect is followed rather than resolved one directory too
  high; with a `<base href>` already present it is **resolved against that URL and
  replaced**, so the author's intent survives and its form becomes absolute. A
  `<base target>` with no `href` sets no base URL per spec and is left alone.

  🔴 **An EMPTY `href` IS base-setting, and the first revision of this branch got
  that wrong in the harmful direction.** The spec keys the document base URL on
  the first `<base>` that HAS an `href` content attribute, and `""` parses
  successfully against the document's own URL — so `<base href="">` sets the base
  to the document, not to nothing. Reading it as absent left the tag a parser
  actually honours pointing at the embedder: for `<head><base href=""><base
href="/real/"></head>` the scan skipped past the empty tag to the second one, so
  the helper rewrote the DECOY and left the empty tag first: it reported
  `hadExistingBase: true` with a `/real/` base while Chromium resolved every
  asset against the embedder's URL — the opaque-origin failure this module
  exists to prevent, and a `baseHref` the caller was told was in use when it was
  not. The empty tag is now the one rewritten. Whitespace-only is the same case
  (the URL parser strips leading and trailing spaces) and both are pinned
  together. Measured in real Chromium rather than read off the spec, in
  `useNestedDocument.browser.test.tsx`: with `<base href="">` present the later
  `/decoy-real/` tag has no effect, and deleting the empty tag from the fixture
  makes the decoy win — which is what shows the measurement discriminates.

  **It is NOT a de-duplication, and an earlier draft of this changeset said it
  was.** The claim "the output never carries two `<base>` tags" was false at five
  surfaces and is corrected at all of them. What is guaranteed is that **the
  `<base href>` an HTML parser USES — the first base-setting one — is absolute**.
  Markup declaring `<base href="/a/"><base href="/b/">` comes back with two, the
  first rewritten and the second left exactly as it was (inert, as it already
  was); and a `<base target>` left in place sits beside the inserted one, which
  the suite has asserted all along.

  **Only real markup is rewritten.** A `<base href>` or a `<head>` inside an HTML
  comment, or inside a `<script>`/`<style>` body, is ignored; tag names match
  case-insensitively (`<HEAD>`, `<Base>`); and a quoted attribute value may
  contain `>`.

  **`@civitai/blocks-react` gains `useNestedDocument({ src, baseUrl })`** →
  `{ srcDoc, status, error }`, with `status` in
  `'idle' | 'loading' | 'ready' | 'error'`. The three fields come from one state
  object, so `srcDoc` is non-null exactly when `ready` and `error` exactly when
  `error`. A mount with a `src` starts at `loading` rather than flashing `idle`;
  unmounting aborts the fetch and writes no state.

  Changing `src` restarts and aborts the previous fetch, and `status` returns to
  `'loading'` **in the same render that changes `src`** — so no frame ever shows
  the previous document as `'ready'` beside a new `src`.

  The fetch carries a **30-second deadline**. The hook owns its `AbortController`
  and never exposes it, so without one a response that never arrived left the hook
  on `'loading'` forever with nothing a caller could cancel. On the deadline the
  request is aborted and `status` becomes `'error'` with a message naming the
  timeout. 30 seconds matches this package's existing `'protocol'`-class bound
  (`DEFAULT_REQUEST_TIMEOUT_MS`, `ENTITLEMENTS_TIMEOUT_MS`): a static-host round
  trip with no person in the loop. A timeout is reported; the hook's own aborts
  (unmount, a `src` change) stay silent, as they must.

  **Prefer a single-document design, and the docs now say so first.** An engine
  build (Defold, Unity WebGL, Phaser) is a `<canvas>` plus a JS loader that
  normally mounts straight into the block's own document, which avoids the problem
  class entirely. The helper is the fallback for when a separate document is
  genuinely required. `docs/build-your-first-app-block.md` carries that guidance
  in full, immediately after the manifest's sandbox rules — where an author
  designing the app actually hits it. Every other surface (both package READMEs,
  the barrel comments, the three test headers) states the constraint in one sentence
  and points at a single canonical derivation instead of restating it. It had been
  duplicated across 11 surfaces with nothing checking them for agreement — which
  is how two measured claims in the test headers beside it went stale.

  **The returned string is deliberately NOT sanitized**, and that is stated at
  every surface rather than left implicit: it is the app's own bundled markup and
  scripts, and stripping them would remove the thing the nested document exists to
  run. The consequence is the contract — pass a `src` you control, and put your own
  `sandbox` attribute on the nested iframe.

  **Coverage.** 53 unit tests in `@civitai/app-sdk`
  (`test/blocks/nestedDocument.test.ts`) over every branch — base injection with
  and without a `<head>`, with and without an existing `<base>`, quoted/unquoted/
  empty/whitespace-only hrefs (including an empty one declared AHEAD of a real
  one), doctype-only and empty documents, a `<base href>` and a `<head>`
  hidden in an HTML comment, a `<base` inside an inline `<script>` and inside a
  `<style>` body, `>` inside a double- and a single-quoted attribute value,
  uppercase and mixed-case tags, two `<base href>` tags, relative-src resolution
  against an explicit base / `document.baseURI` / `location.href` / nothing at
  all, a redirected response, a response carrying no `url`, non-OK status,
  rejected fetch, failed body read, abort pass-through, and a missing `fetch`
  global. Every expected value is a literal string, never derived from the
  implementation.

  17 browser-mode tests in `@civitai/blocks-react`
  (`test/useNestedDocument.browser.test.tsx`) cover the hook's state machine and —
  this is why they are in the browser tier — mount the produced string as a real
  `srcdoc` and assert `img.src` **as Chromium resolved it**, so the base-href claim
  is a measured resolution rather than a restatement of the string the
  implementation built. A negative control renders the same markup _without_ a
  base and shows it resolving to the embedder instead. One case mounts a document
  whose inline script holds a `<base …>` **string literal** and asserts the script
  still RUNS and the literal is byte-identical — a property only a real JS engine
  can show, with a positive control proving a `srcdoc` script can set the title in
  this harness at all. Suites that assert a zero carry a positive control beside
  it.

  7 unit-tier tests in `@civitai/blocks-react`
  (`test/useNestedDocument.test.tsx`) pin the two properties the browser tier
  structurally cannot see — the 30-second deadline (at the deadline, and a
  29,999 ms boundary on the other side of it; an unmount abort NOT reported as a
  timeout; the timer released synchronously on cleanup; and a control showing an
  ordinary HTTP error still reports the host's own message) and that no render
  pairs a new `src` with the previous document.

  🔴 **A `Response` stub with no `url` is why the requested-vs-final URL defect was
  invisible to both tiers**, so every stub in both files now carries one and the
  redirect cases pass a different one on purpose.

  **Mutation-checked, 21 mutant SPELLINGS over the two implementation files (15 in
  `nestedDocument.ts`, 6 in `useNestedDocument.ts`), all killed** — 17 if
  same-defect spellings are collapsed into families. Unmutated baseline run as the
  positive control (53/53, 7/7, 17/17). Exact-literal replacement with the
  occurrence count asserted to be 1, restoring from a `cp -a` copy and re-checking
  its sha256 after every restore, so a failed restore cannot score a borrowed kill
  for the next mutant.

  ⚠ **This line read "17 mutants" and that number is not derivable under any one
  convention** — it came from splitting the prefix-match bullet into two while
  collapsing the three "stop replacing" spellings and the two quote spellings into
  one each, i.e. two conventions in one tally. Counted from the records below:
  **21 spellings, 17 families**. The convention is now stated rather than implied,
  and both numbers are given so neither has to be re-derived. The per-mutant
  records were correct; only the headline was wrong. Re-run from scratch on
  2026-10-04 after the empty-`href` fix changed the base-detection path, so every
  count below is a fresh measurement and the previously recorded ones are
  superseded. Several produced findings worth recording rather than a tick:

  - **Delete the `<base>` insertion** (`return { html, … }` instead of
    `insertInto(html, tag, scan)`) → 19 of 53 unit tests red, and 5 of 17 browser
    tests, including the in-browser mechanism test with exactly the production
    symptom: `expected 'http://localhost:…/sprite.png' to be
'https://nested-fixture.example/engine/sprite.png'`.
  - **Base on the document instead of its directory** (`docUrl.href` instead of
    `new URL('.', docUrl).href`) → 25 of 53 unit tests red, first with
    `expected '<base href="…/engine/boot.html">' to be '<base href="…/engine/">'`.
    🔴 **But only 2 of the 17 browser tests see it** — the two that assert the
    whole `srcDoc` string; every in-browser `img.src` assertion SURVIVES it. That
    is not a gap in the test: a `<base href>` naming the document resolves a
    relative URL identically to one naming its directory, so the two are
    behaviourally equivalent for asset loading and no amount of resolution testing
    can separate them. The directory form is kept because it is what the caller is
    handed as `baseHref`; the literal-string assertions are what pin it, and that
    division is stated in both test headers rather than left to look like
    redundant coverage.
  - 🔴 **Treat an EMPTY `href` as absent** (`href !== ''` back on `scanDocument`'s
    `wantHref` test) → 2 of 53 unit red and 1 of 17 browser. **This was the
    implementation, and both tiers asserted it, until 2026-10-04** — which is the
    one mutant in this battery that was a real shipped defect rather than a
    hypothetical. The browser red is the one that shows the harm instead of the
    bytes: `expected 'http://localhost:…/?sessionId=…' to be
'https://nested-fixture.example/engine/boot.html'`, i.e. `document.baseURI`
    landing on the EMBEDDER. The whitespace-only case is NOT red under it
    (`'   ' !== ''`), which is exactly why the two are now pinned side by side.
  - **Stop replacing an existing `<base href>`** → killed in every faithful
    spelling, but the count **depends on the spelling**, so there is no single
    number for this mutant: inserting alongside immediately after `<head>` → 9
    unit tests red; the scan reporting no base at all → 13; detecting the tag,
    ignoring its href and inserting the directory base alongside with
    `hadExistingBase: true` → 13. Nine assertions are red in **all three** — among
    them the two that count `<base` occurrences — which is what makes the guard
    sound rather than any one of the numbers. The third spelling's own count moved
    6 → 13 between sweeps because the spelling is not recoverable from a
    paraphrase, so the replacement is now written out.
  - **Mis-handle the quoted-attribute state** → also spelling-dependent, because
    the state has two characters in it: honouring only `'` → 12 red; honouring
    only `"` → 2 red. Each spelling is blind to the other quote character, which
    is why both a double- and a single-quoted `>` fixture are present.
  - **Stop skipping HTML comments** → 2 red. 🔴 **This mutant SURVIVED the first
    sweep, and finding that is what the sweep was for.** The two plainest
    commented-`<base>`/`<head>` fixtures cannot see it: with the comment skip
    gone, the markup-declaration branch (`<!…>`) still swallows the comment,
    because it ends at the first `>` and those fixtures have none before the
    decoy. The guard was unreachable and scored a false green. Two fixtures with a
    `>` early in the comment reach it, and those are the two reds.
  - **Stop skipping `<script>`/`<style>` bodies** → 2 unit red, and exactly 1
    browser red: the script-runs case, the only assertion anywhere that a real JS
    engine executed the rewritten document.
  - **Drop tag-name case-insensitivity** → 2 red. **Match the tag name as a
    prefix** rather than whole (the scanner's equivalent of dropping a `\b`) → 1
    red each for `head` and `base`, the `<header>`/`<basefont>` test.
  - **Ignore the response's final URL** → 2 red, the two redirect cases.
  - **Reinstate a quadratic regex existing-base walk** (`html.matchAll(
/<base\b[^>]*>/gi)` plus an `href` pattern per match) → 5 red, including the
    pathological-input timing guard with its own message, while the 576 KB
    **benign control stayed green**. That pair is what attributes a failure to the
    input's SHAPE rather than to a loaded machine.

                                                                                                                                                                                                                                    🔴 **No millisecond figure is quoted, deliberately.** This bullet previously
                                                                                                                                                                                                                                    stated `expected 2722.071061 to be less than 500` and a `10-15 ms` control, and
                                                                                                                                                                                                                                    the test header built a `~5.4x margin` out of them. Re-measured twice since, the
                                                                                                                                                                                                                                    same quantities read 1,969 ms and then 1,790-2,886 ms, with the control at
                                                                                                                                                                                                                                    1.8-5.3 ms — so a margin MULTIPLIER is a property of the box's load, not of the
                                                                                                                                                                                                                                    code. The durable statement is the 500 ms bound and the three-orders-of-magnitude
                                                                                                                                                                                                                                    gap it sits in; the observed ranges live in the `LINEAR_BUDGET_MS` docblock in
                                                                                                                                                                                                                                    `packages/civitai-app-sdk/test/blocks/nestedDocument.test.ts`, labelled as
                                                                                                                                                                                                                                    single measurements on one machine.

  - **In the hook:** the deadline wired to the shared controller but not
    distinguished from an unmount (the swallowing described below) → 1 red,
    `expected 'loading' to be 'error'`; flagging without aborting → 1 red, same
    assertion, different cause; the constant 30_000 → 5_000 → 2 red (the message
    and the boundary); dropping the render-phase reset → 2 red; keeping the reset
    but returning the stale state → the same 2.
  - 🔴 **Dropping `clearTimeout` from the effect cleanup also SURVIVED the first
    sweep**, and for a reason worth keeping: it changes no state at all, because
    `abort()` on an already-aborted controller is a no-op and `.finally` clears
    the timer a microtask later anyway. What it does change is that every unmount
    leaves a 30-second timer holding the effect's closure — so the pending-timer
    COUNT is the observable, and that assertion had to be added rather than
    assumed.

  **Two real defects were fixed in this branch rather than worked around.**

  1. **`js/polynomial-redos` (CodeQL, high) — and the alert was only half of it.**
     The first revision found the existing `<base href>` with a single pattern,
     `/<base\b[^>]*?\bhref\s*=\s*(…)[^>]*>/i`: a lazy `[^>]*?` nested inside a
     match that also ends in `[^>]*`, so the engine retries the inner scan from
     every start position. The second revision split it into two linear-looking
     regexes, which **cleared the alert and left the asymptotics quadratic** —
     `/<base\b[^>]*>/g` still rescans `[^>]*` from every `<base` start when the
     document holds a long run with no `>`. That is 4× per doubling, and measured
     in **seconds** on a 192 KB input (1.8-2.9 s across three sittings — the spread
     is machine load, which is why the figure is given as a range and the
     asymptotic shape, not as a single number). The fix is a single left-to-right
     scanner that advances its cursor by at least one character per iteration and
     never restarts, pinned by the timing guard above: single-digit milliseconds
     at that same 192 KB, against a 500 ms bound.
  2. **Finding a `<base>` in the wrong places was actively harmful, not merely
     over-eager.** A `<base href>` in an HTML comment was "found" and the
     replacement spliced _inside_ the comment, leaving the document with **zero**
     base elements where ignoring the comment inserts after `<head>` and works; a
     `<base` in an inline script string was rewritten into a syntax error, so the
     script did not run at all; and a `<base>` whose attribute value contained `>`
     was read as having no `href`, silently discarding the author's declared base.
     The scanner tracks comments, raw-text bodies and quoted attribute values, so
     all three are now the documented behaviour with a literal-string test each.

- 8bde67a: Catalog sync: two step types the orchestrator accepts are now in `WORKFLOW_STEP_TYPES`.

  - `liveTranscription`: live speech-to-text from audio streamed while the user talks. The step's output gives an upload URL for raw 16 kHz PCM chunks and a transcript URL that streams partial and final text.
  - `merge`: combines fields from earlier steps' outputs into one result.

  **Why `minor`.** `WorkflowStepType` is `keyof typeof WORKFLOW_STEP_TYPES`, so this widens an exported union. It is purely additive: nothing that compiled before stops compiling, and there is no runtime change. Both types sit in the `CatalogStepTypesWithoutAGeneratedType` ledger until `@civitai/client` republishes with templates for them.

- 5279f8f: Mirror the host's workflow-snapshot fields, and add the training-publish pair.

  **`BlockWorkflowSnapshot` now types every field the host emits (#524).** Five
  fields the host has sent for several releases were missing from the SDK type, so
  a block could only read them through a cast: `modelSubstitutions`,
  `textOutputs`, `textOutputWithheld`, `toolCalls` and `stepOutputs`.
  `snapshot.textOutputs` — the reply of a `chat-completion` step — now
  type-checks without one. New exported types: `BlockModelSubstitution`,
  `ModelSubstitutionReason`, `BlockStepToolCall`.

  **Training-publish fields (host support pending).** `trainedEpochs` on
  `BlockWorkflowSnapshot` lists the epochs of a pass-through `training` /
  `imageResourceTraining` step that produced a checkpoint; the checkpoint itself
  is deliberately not exposed. The viewer publishes one by being navigated
  (`useCivitaiNavigate`, `scope: 'site'`) to
  `models/train/from-orchestrator?workflowId=<id>&epoch=<n>`. `publishedModel`
  (on both `BlockWorkflowSnapshot` and `AppWorkflow`) then reports the resulting
  model. Both are optional and absent on hosts that do not emit them yet. New
  exported types: `BlockTrainedEpoch`, `BlockPublishedModel`.

  **Validator (`@civitai/blocks-react`).** The inbound snapshot and `AppWorkflow`
  guards now shape-check every new field when present, on the same terms as
  `autoClaim`: absent is valid, present-but-malformed drops the message. The
  open-ended string unions (`modelSubstitutions[].reason`, `trainedEpochs[].$type`,
  `toolCalls[].type`) are checked as strings rather than against today's members, so a host adding a
  value does not drop polls in already-shipped blocks.

  **Mock host.** A pass-through `training` / `imageResourceTraining` body can now
  succeed with `trainedEpochs` (new opt-in `generation.trainedEpochs` knob, default
  `0`, which omits the field) and, when `generation.trainingPublishedModel` is set, a
  `publishedModel`. Only those two `$type`s get them. The mock never fabricates a
  checkpoint url, and it does not simulate the real `maxBuzz` timeout.

  **Docs.** `training` and `imageResourceTraining` were described as
  platform-internal, "not an invitation". The host explicitly allows both on the
  pass-through arm; the README and the orchestrator docblocks now say so, with the
  bounds that apply (see `WorkflowBodyPassThroughStep.maxBuzz`).

### Patch Changes

- 220aa39: docs: delete the unverifiable host citations from the App Storage error docblocks

  `appStorageErrors.ts`'s header and two of its member docblocks cited the host's
  internals twice over: one host error string presented as _the_ App Block storage
  kill-switch refusal, and a walk-through of the host code that raises it, down to
  line numbers in a file in another repository.

  Both are **deleted rather than re-pointed**, and the deletion is the fix:

  - A line number in another repository's file is a citation nothing here can
    check. There is no test, guard or CI job in this repository that reads the
    host's router, so an unrelated insertion upstream silently invalidates every
    offset — and re-pointing them would only reset the clock on the same defect.
  - The string was never load-bearing. `classifyAppStorageError` matches only the
    six messages this module exports — five by containment, the per-value one by
    pattern — so it answers `null` for the cited string exactly as it does for
    every other non-ceiling rejection. The docblocks already labelled it an
    _illustration, not a bound_, and the structural claim it illustrated — every
    rejection outside the classified family arrives on the same `error` field and
    classifies `null` — stands on the bridge's blanket catch arms, not on any
    example.

  What is kept: the retraction history of the two enumeration attempts, including
  that the second missed four more messages and that one of those fit neither of
  its published tables. That is the reason this module carries no list of host
  strings, and it needs none of the deleted specifics to make its point. Nothing
  replaces the removed illustration — inventing a fresh one would re-create a
  citation with the same expiry.

  Prose only, in both packages — no runtime behaviour changed and no export moved.
  Patch releases because the published artifacts _are_ these documents: the
  docblocks ship inside `@civitai/app-sdk`'s `.d.ts` (and so reach IDE hover), and
  the `@civitai/blocks-react` README ships in its tarball.

- 8589877: Docs: correct how the host bounds a pass-through step (`kind: 'step'`, bare
  `$type`). It asks the orchestrator for a `whatif` quote on both `estimate` and
  `submit`. When quoted, it reserves `max(maxBuzz, quote)` — gated against the
  token's per-call budget, so it can exceed 250 — and stamps no step timeout;
  `maxBuzz` is the step timeout only when there is no quote. `estimate` returns
  that reservation, not a bare echo of `maxBuzz`. The `WorkflowBodyPassThroughStep`
  and `trainedEpochs` docblocks, the README, the orchestrator step-catalog notes
  and the mock host's `trainedEpochs` knob said otherwise. Docs only; no runtime
  change.

## 0.56.1

### Patch Changes

- b8c6a18: Publish the re-vendored canonical App Block manifest schema, which now carries
  `goods[].justification`.

  The bytes were mirrored by #529 but never released, and the vendored schema is
  **published**: it ships in the tarball, is exported as
  `./schemas/app-block/v1.json`, and `defineBlock` validates against it at
  runtime. So every installed copy of this package was still validating manifests
  against the previous schema.

  That was not a cosmetic lag. `goods.items` sets `additionalProperties: false`,
  so the stale copy **rejected** `justification` rather than merely failing to
  check it — while the server **requires** that field when `kind` is
  `"app_unlock"`. An author declaring the first paid app therefore had a manifest
  the platform demands and this SDK refused.

  The TypeScript side of the field shipped separately in `0.56.0`; this releases
  the schema that validates it.

  **Why `patch`.** This is a vendored-schema parity fix and it is permissive-only,
  which `RELEASING.md` now names as a `patch` carve-out. The change ADDS an optional
  property under `goods.items`, which has `additionalProperties: false`, so it can
  only make a manifest that previously FAILED start validating — no manifest that
  validated before this change fails after it. And pre-1.0 a caret pins the minor,
  so a `minor` here would withhold the corrected schema from every caret-pinned
  consumer, leaving them with a package that rejects manifests the platform
  requires. That is the opposite of the fix.

## 0.56.0

### Minor Changes

- 0f4eca4: Type `justification` on `BlockManifestGood`, and document the three extra rules
  the platform applies to an `app_unlock` good.

  **Minor, not patch**: `BlockManifestGood` gains a public optional field,
  `justification?: string`. Without it a manifest the platform _requires_ cannot be
  written in TypeScript — `goods[].justification` is mandatory on an `app_unlock`
  good server-side, so an author declaring a paid app would have had their
  `defineBlock` call rejected at compile time for writing the field the submit
  gate demands.

  **This lands AHEAD of the schema bytes on purpose, and that ordering is the
  point.** The canonical schema in `civitai/civitai` grows the matching
  `justification` property in the same arc, and the re-vendor bot that pulls those
  bytes in gates its PR on `pnpm --filter @civitai/app-sdk test`. That gate
  includes `canonical-derivation.test.ts`'s nested-property guard, which fails on
  any schema property not typed on the interface modelling it. Measured both arms
  against the vendored schema with the property added:

  - schema has `justification`, interface does not → **red**, with
    `goods.justification (missing on BlockManifestGood)`
  - schema has it and the interface types it → **green**

  So without this change the bot's gate fails, it opens no PR at all, and
  `Canonical schema drift-check` stays red on every PR in this repo until someone
  adds the field by hand. With it, the re-vendor is a clean byte-only follow-up.

  **No schema re-vendor here.** `packages/civitai-app-sdk/schemas/app-block/v1.json`
  is left byte-identical to the live canonical. The drift-check compares the
  vendored copy against the **live published URL**, so vendoring the new bytes now —
  before a `main` → `release` cut publishes them — would turn that job red
  _immediately_ rather than at the deploy. Verified green with the type change
  alone: 429 tests across 27 files.

  Existing manifests are unaffected: the field is optional, and the platform
  requires it only for `kind: 'app_unlock'`, which no published app declares.

  The `kind` doc comment now also records the three `app_unlock`-only rules the
  platform validator enforces and the JSON Schema deliberately does not express —
  `priceBuzz` at most 5000 (not the 50000 the general bound allows), at most one
  `app_unlock` good per manifest, and the mandatory `justification` — so a local
  validation pass is visibly necessary rather than sufficient.

## 0.55.0

### Minor Changes

- c13383d: **Refuse a malformed `idempotencyKey` before it reaches the host.**

  A block composed its key as `sheetId:panelId:nonce`. It passed 201 local tests,
  the dev harness and review, then failed **every** save in production:

  ```json
  {
    "code": "invalid_format",
    "format": "regex",
    "pattern": "/^[A-Za-z0-9_-]{1,64}$/",
    "path": ["idempotencyKey"],
    "message": "Invalid string: must match pattern /^[A-Za-z0-9_-]{1,64}$/"
  }
  ```

  `BAD_REQUEST` / 400 on `blocks.submitWorkflow`. Nothing in this repository
  modelled the rule: the SDK's key _generator_ was tested against the charset, but
  `crypto.randomUUID()` and the `idem-<base36>` fallback both conform by
  construction and always did — so the only guard that existed covered the half
  that cannot fail, while a **caller-supplied** key went through unexamined at
  every hook and the dev mock host had no concept of `idempotencyKey` at all.

  - **`@civitai/app-sdk`** — new `blocks/idempotency.ts`, exported from
    `@civitai/app-sdk/blocks`: `BLOCK_IDEMPOTENCY_KEY_REGEX`,
    `BLOCK_IDEMPOTENCY_KEY_MAX_LENGTH`, `isValidBlockIdempotencyKey` and
    `blockIdempotencyKeyRejection`. It records the provenance (the host's
    `block-gen-idempotency.ts:77`), the **four** host entry points that enforce it,
    why the 64 bound is derived from the orchestrator's 128-char `externalId`
    ceiling, and why the colon ban is a correctness invariant: the host composes its
    per-`(user, app, key)` redis keys with `:` as the delimiter and documents them
    as injective _because_ the key is colon-free.
  - **`@civitai/blocks-react`** — `useBuzzWorkflow().submit`, `useTip().tip` and
    `useGoodPurchase().purchase` now **refuse** a malformed caller-supplied key
    before anything is sent, throwing the new exported
    `InvalidIdempotencyKeyError`. The dev mock host gained a format gate ahead of
    its message switch, so the defect surfaces in `pnpm dev` and in the suite
    instead of in production.
  - **`TipButton` is fixed — it was a second, live production defect.** It composed
    `${useId()}:${toUserId}:${amount}:${entityType}:${entityId}`, and it always
    supplies a key, so **every tip it posted was rejected by the host with the same
    400**. The delimiter is now `_` and the seed is normalised. Measured on the
    React resolved here (19.2.6): `useId()` returns `_r_0_`, which clears the
    charset alone, while `_r_0_:123:50:Image:99` does not — so here the delimiters
    were the whole fault. Reported separately, not measured by this change: React
    18.3.1 returns `":R0:"` and early React 19 a guillemet-wrapped id, both of
    which fail on their own. The peer range admits `^18.0.0 || ^19.0.0`, so the
    seed is normalised either way.
  - **`useTip`'s `@example` recommended `React.useId()` as the key** — a live
    defect for the same reason: anyone copying it on React 18 shipped a guaranteed 400. Replaced with a stable domain id (the better key — it identifies the
    logical tip rather than the component instance, so it survives a remount) and,
    as a second example, `generateIdempotencyKey()`, which is now **exported** from
    the package, because a documented alternative has to be reachable.
  - **`composeTipIdempotencyKey` is exported from `TipButton`**, so the
    React-version dimension is testable at all. While the composition was inline,
    deleting the seed normalisation changed nothing any test could observe — the
    suite pins one React, whose `useId()` already conforms, so it was structurally
    blind to the dimension the bug lives on. Measured: that mutation SURVIVED a
    fully green 37-test file. A pure function can be fed React 18's `":R0:"` and
    early React 19's guillemet form without installing them, and the same mutation
    now fails 3 tests.
  - **All three `idempotencyKey` JSDocs now state the constraint** — charset, the
    64 bound, no colons, and that the host 400s otherwise, with the right error
    envelope per path. `civitai-developer-docs` generates its public hook reference
    from these JSDocs, so the constraint could not reach the published docs until
    the JSDoc carried it.

  ### Why MINOR and not patch

  **It refuses input that was previously forwarded.** A block passing a
  non-conforming key used to get a 400 from the host; it now gets a thrown
  `InvalidIdempotencyKeyError` from the SDK. The outcome was already a failure in
  both cases — no working call becomes a failing one — but the _failure mode_,
  _type_ and _timing_ all change, and a caller with a `try/catch` around `submit()`
  that branched on `WorkflowSubmitError` will now see a different class. That is a
  behaviour change at a public boundary, so it is not a patch.

  **It is not a major.** Pre-1.0, a major would mean `1.0.0`, and these packages are
  deliberately still v0 — the same reasoning the storage-scope gate shipped under
  in `0.62.0`.

  ### Why REFUSE and never sanitise

  An idempotency key is an **identity**. Silently rewriting a caller's key breaks
  the exact property the key exists to provide: two distinct logical submits could
  collapse onto one slot (one charge for two intended operations), or a retry could
  be normalised differently from its first attempt and mint a **second**
  reservation. Both are money bugs and both are quieter than a rejection, so the
  SDK refuses and says so. `InvalidIdempotencyKeyError` is a distinct class rather
  than a reuse of the existing money-path errors because those are all
  money-_ambiguous_ by design — `WorkflowSubmitError`'s `'exception'` arm covers "a
  lost response or an in-progress idempotency conflict", and the abort/timeout
  rejections say the charge may or may not have landed. A key refused at the
  boundary is unambiguous: nothing left the iframe, so the caller gets a type that
  says so.

  ### Peer floor

  `@civitai/blocks-react`'s `@civitai/app-sdk` peer floor moves `>=0.49.0` →
  `>=0.55.0`, because its transport value-imports three symbols that first exist in
  this app-sdk release. Measured absent from 0.49.0, 0.53.0 and 0.54.0 (the newest
  published), with `BLOCK_SCOPES` present as the positive control and an impossible
  symbol absent as the negative one. `changeset version` cannot do this
  automatically — `onlyUpdatePeerDependentsWhenOutOfRange` only rewrites a range the
  computed version _fails_.

## 0.54.0

### Minor Changes

- 08318a6: feat: make `baseModelGroup` OPTIONAL on `useCheckpointPicker` — an unconstrained checkpoint pick

  `useCheckpointPicker().open()` required `baseModelGroup`, and the wire type in
  `@civitai/app-sdk` declared it required too. That made "pick a checkpoint from
  any ecosystem" inexpressible: the only family a block can name is the one it is
  already in, so the picker could only ever offer the ecosystem the user was
  trying to leave. Every other family was unreachable for the life of the session.

  The host never required it. `resolveCheckpointPickerRequest` in
  `PageBlockHost` treats the field as optional and its unit tests already pin that
  a bare `requestId` is a valid request; an absent or unresolved group produces
  `baseModels: []`, which the picker's three consuming layers each special-case as
  _no narrowing_ — the emitted clause is the bare `type = Checkpoint`, i.e. ALL
  generation-covered checkpoints, not none. The model-slot host behaves the same
  way. The `required` was an SDK-side restriction only.

  `baseModelGroup` is now optional in both packages, and omitting it sends the key
  ABSENT from the wire payload. An empty or whitespace-only string is normalized to
  absent too, and the reason differs by host: on a **model slot** any string is
  passed through `getBaseModelGroup`, which collapses an unrecognised value to the
  real ecosystem key `'Other'`, so `''` would NARROW the picker to that one family;
  on a **page** the host drops a zero-length value before that lookup, so `''` is
  already equivalent to omission there. A whitespace-only string narrows on **both**
  — the page host's guard is `length > 0`, which `'  '` passes. Absence is the only
  spelling that means "unconstrained" on both surfaces.

  Backward compatible **for CALLERS**: existing callers that pass a family keep
  the exact behaviour they have today.

  Not unconditionally backward compatible for **IMPLEMENTERS**. `open` is relaxed
  from `(opts: {…})` to `(opts?: {…})`, so anything that _implements_ the exported
  `UseCheckpointPicker` type — a test double or fake typed as it, not a consumer
  of the hook — now has to accept a missing argument and stops type-checking
  until it does. Enumerated: the only references to the exported type are its own
  declaration, the `index.ts` re-export and the `Exact<ReturnType<typeof
useCheckpointPicker>, UseCheckpointPicker>` row in `returnTypeLedger.ts` — which
  the hook itself satisfies. No independent implementer exists here, and the
  `civitai/cli` page-money scaffold's picker double is an untyped `vi.fn()`. That
  is why this is `minor` rather than `major` per RELEASING.md — a new
  optional argument and looser input acceptance. If one appears before release,
  re-grade it.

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

### Patch Changes

- 8bd5801: `useCivitaiNavigate` no longer tells authors to declare a sandbox token the host strips.

  civitai.com derives a block's iframe `sandbox` attribute by filtering the manifest's
  declared tokens through a fixed allowlist (`ALLOWED_SANDBOX_TOKENS` in
  `src/components/AppBlocks/sandbox.ts`). That filter is tier-independent —
  `trustTier` only decides whether `allow-same-origin` is _added_ — and
  `allow-popups-to-escape-sandbox` is not in the allowlist, so it is dropped for
  every block at every trust tier. Both the `useCivitaiNavigate` README entry and
  its JSDoc said `'new_tab'` "requires" that token, and the block starter declared
  it, so every scaffolded app inherited a declaration that could not do anything.

  The docs now state only what is verifiable: the hook sends a `NAVIGATE` message,
  `target` is a request rather than a guarantee, the host is the authority on how it
  acts on one, and nothing in the manifest enables `'new_tab'`. The starter manifest
  drops the token (and `allow-popups`, which it never used), leaving
  `"allow-scripts allow-forms"` — the same value all six shipped examples already
  declare. `@civitai/app-sdk`'s `SCHEMA_DIVERGENCES['iframe.sandbox']` prose stops
  citing the starter as its worked example, since the starter no longer declares it.

  A new deterministic guard (`tests/guards/manifest-sandbox-tokens.test.mjs`) pins all
  of it: every manifest and documented `"sandbox"` literal must declare only grantable
  tokens, and the set of files naming a silently-stripped token is an asserted ledger
  that fails when it grows _or_ shrinks.

## 0.53.0

### Minor Changes

- 51a978a: Catalog sync: the orchestrator spec accepts 1 entry the SDK catalogs did not list.

  - `WORKFLOW_STEP_TYPES`: add the `soniloAudioGen` step type

  `WORKFLOW_STEP_TYPES` / `IMAGE_GEN_ENGINES` are hand-maintained mirrors of the `discriminator.mapping`s in `https://orchestration.civitai.com/openapi/v2-consumers.json`, which moves per orchestrator build — so they drift without anyone touching this repo. Read on 2026-09-30.

  **Why `minor`.** `WorkflowStepType` is `keyof typeof WORKFLOW_STEP_TYPES`, so this widens an exported union. Purely additive: nothing that compiled before stops compiling, and there is no runtime behaviour change.

## 0.52.0

### Minor Changes

- 4242e15: Add `useGoodPurchase` and `useEntitlements` — the app-side half of the App Blocks digital-goods rail shipped in `civitai/civitai`#5171.

  `useGoodPurchase().purchase({ goodId })` buys a manifest-declared good for the viewer through the block-token-gated `POST /api/v1/blocks/goods/purchase` (scope `goods:purchase:self`), and `useEntitlements()` reads what the viewer already owns from this app through `GET /api/v1/blocks/entitlements` (scope `goods:read:self`, which is consent-exempt — a read-only app needs no purchase power and triggers no re-consent prompt).

  Both are direct-fetch hooks against the validated host origin with the block bearer token, the same reviewed pattern as `useTip`. The buyer is always the token subject; no user id is ever sent from the block.

  `purchase()` optionally adopts the existing top-up modal: `{ topUpOnInsufficientFunds: true }` opens `useBuzzPurchase()` on an `insufficient_funds` refusal and retries **once, with the same idempotency key**, but only if the viewer actually bought Buzz. Buying a good (Buzz out, to the app owner) and buying Buzz (fiat in, to the viewer) are opposite rails — this is the one place they meet.

  Refusals reject with a `GoodPurchaseRefusal` carrying `status` and, where the server sends one, a machine-readable `reason` — so apps branch on that rather than on viewer-facing copy. Note `reason` is `undefined` for the endpoint's own refusals (the 404, the 429, the daily-cap 400 and every idempotency refusal); only service-level ones populate it, so always fall back to `status` and `message`.

  `@civitai/app-sdk` gains the two block scopes these hooks require — `goods:read:self` and `goods:purchase:self` — in `BLOCK_SCOPES` and in the vendored canonical schema. They were live on the server and in the published canonical schema while absent here, so `defineBlock` rejected them and no app scaffolded from this repo could declare either one. Without this the hooks above are unreachable.

  `@civitai/app-sdk` also gains `BlockManifestGood` and a `goods?` property on `BlockManifestV1`. The canonical schema has carried `goods` for a while, but the TYPE did not — so `defineBlock`'s documented inline-literal form rejected a goods declaration with TS2353 while Ajv accepted the same manifest from a JSON file. Two new guards pin the canonical's properties against the interfaces' keys — one for the top level, one for the NESTED object shapes (`goods[]`, `iframe`, `page`, `targets[]`) — so neither level can grow a property the types lack again. The nested half is not a nicety: adding `goods.items.properties.badgeUrl` to the schema passed a fully green suite under the top-level guard alone, which is the identical TS2353 failure one level down.

  `useEntitlements()` returns an `unauthenticated` flag alongside `error`. A page App Block is a public surface, so a logged-out viewer is the common path rather than an edge. Branch on `unauthenticated` before `error` or every anonymous first paint shows a retry button that cannot succeed.

  🔴 `unauthenticated` is **derived from the viewer, not from a response**: `isSignedIn(useBlockContext().viewer) === false` once `BLOCK_INIT` has landed. That makes it knowable before any request fires, so an anonymous viewer costs no round trip — the hook skips the GET entirely and settles with `error === null`, because nothing failed. It stays `false` until init lands, since a pre-init viewer is _unknown_ rather than absent; a block that never gets embedded therefore reaches its host-origin error and not a sign-in screen.

  🔴 It is **not** "the status was 403", and a response-derived predicate cannot work here. `src/pages/api/v1/blocks/entitlements.ts` runs under `withBlockScope(…, { requiredScope: 'goods:read:self' })`, and that middleware puts a `:self` scope with an anonymous subject in its `context_binding` arm — so the anonymous refusal arrives **coded**, there is no reachable uncoded 403 on this route, and an earlier `status === 403 && code == null` predicate could never fire for the one case it existed for. Re-keying it on `context_binding` would be worse still: the same code covers a wrong `modelId` and an array-form query param, so a signed-in viewer would be told to sign in. Every 403 now surfaces on `error` with the server's own wording — including the likeliest one in practice, `insufficient_scope`, a manifest that simply omits `goods:read:self`.

  `useGoodPurchase()` distinguishes its two non-refusal rejections. The 30s bound now rejects with a plain `Error` naming the timeout (a real failure a caller must handle), while an unmount rejects with `name === 'AbortError'` — the discriminator a caller uses to ignore a rejection its component no longer cares about. Both messages still carry the same-key retry advice, since the charge may have landed either way.

  🔴 That classification is decided by the **abort state**, not by whether a body happened to parse, so it holds when the abort lands during the body read — the ordinary shape, since response headers arrive before the body. Swallowing that `AbortError` got both cases backwards: a 200 cut off by an unmount was reported as `malformed_success` ("the charge may have landed") to a caller told to ignore navigate-away aborts, for a purchase that had **succeeded**; and a 4xx cut off by the timeout became `purchase request failed (<status>)` with `reason` and the timeout advice lost. The one deliberate exception runs the other way: a refusal the hook had already parsed stays a `GoodPurchaseRefusal` even if an abort fires in the same tick, because `reason` is what the top-up branch needs.

  `useGoodPurchase()` also validates `purchase` on a 2xx alongside `entitlement`: `GoodPurchaseResult` declares both required, so a body missing `purchase` used to resolve and then `TypeError` at `result.purchase.id`.

## 0.51.2

### Patch Changes

- 203bcef: JSDoc corrections that ship to IDE hover, plus a restored drift guard.

  Documentation only — no API, type or behaviour change. Verified by compiling
  base and head with
  `tsc --removeComments --sourceMap false --declarationMap false` and diffing the
  emitted trees: identical, with a one-line code mutation confirmed to make that
  comparison go red. `pnpm typecheck` exits 0.

  (The two `false` flags are load-bearing. Without them the `.map` files differ —
  `--removeComments` strips comments from the OUTPUT while the mappings still
  encode ORIGINAL line numbers, which added JSDoc lines shift. No map ships:
  `package.json`'s `files` carries `"!dist/**/*.map"`. Every emitted `.js` and
  `.d.ts` is byte-identical either way.)

  ⚠ Note for anyone re-running this: comparing the ORDINARY build output does not
  work and an earlier draft of this note said it did. `tsconfig.json` sets no
  `removeComments`, so `tsc` emits the JSDoc into both `.js` and `.d.ts` — which
  is exactly how these corrections reach IDE hover in the first place, so the
  artifacts differ by construction. The comment-stripping comparison is the one
  that reproduces.

  **(a) `BLOCK_SCOPE_PATTERN` said "the 12 values in {@link BLOCK_SCOPES}".** There
  are 13, in the same file fifty lines above. The figure is **removed, not
  corrected**: a count in prose is unguarded by every check in this repo, and this
  vocabulary has both gained and lost members (`media:read:owned` and
  `block:settings:*` were each declared in `BLOCK_SCOPES` and then removed). The
  sentence now reads "exactly the values in `BLOCK_SCOPES`", which stays true
  across any future change to the set.

  **(b) The maturity docblocks conflated the DOMAIN ceiling with the VIEWER's.**
  `maxBrowsingLevel`'s docblock called `isSfwCeiling(maxBrowsingLevel)` "the
  canonical test" for surfacing mature affordances, eight lines above a warning
  saying that field _cannot_ answer that question. The same conflation was in the
  sibling `domain` docblock and in `ColorDomain`'s own — which matters, because
  `ColorDomain` is the declared type of `domain`, so the wrong advice was one
  hover away from the right one on the same line.

  The `domain` and `ColorDomain` docblocks now carry the same recipe;
  `maxBrowsingLevel`'s says what it can and cannot answer and points at
  `{@link effectiveBrowsingLevel}`:

  ```ts
  const eff = effectiveBrowsingCeiling(
    maxBrowsingLevel,
    effectiveBrowsingLevel
  );
  // 🔴 OPPOSITE POLARITIES — do not copy these two lines as a uniform pair.
  if (isSfwCeiling(eff)) hideMatureAffordances(); // true = SFW  ⇒ HIDE
  if (isLevelAllowed(BrowsingLevel.R, eff)) showR(); // true = allowed ⇒ SHOW
  ```

  Two things worth knowing if you gate on these:

  - `effectiveBrowsingCeiling` returns a **bitmask, not a boolean**. An SFW
    ceiling is `3`, which is truthy — branching on it directly shows mature
    content to a viewer who may not see it. It needs one of the two predicates.
  - Both predicates are **ceiling-generic**: they test whatever ceiling you pass.
    The domain-ness is in the argument, never in the function. Their `@param`
    docs previously described the parameter as the domain mask, which is how the
    wrong call site looks right; they now say to pass the effective ceiling when
    gating for a viewer.

  ⚠ The fail-closed enumeration on both predicates covers missing / null /
  non-finite ceilings. A **negative** ceiling is none of those and fails OPEN
  (`isSfwCeiling(-1)` is `false`; `isLevelAllowed(XXX, -1)` is `true`), and
  `effectiveBrowsingCeiling` guards a negative _viewer_ level but not a negative
  _domain_ ceiling. That behaviour is unchanged here and is now stated rather than
  implied; tightening it is a behaviour change and belongs in its own release.

  **(c) A drift guard a refactor dropped is restored.**
  `test/manifest/canonical-derivation.test.ts` again asserts that `BLOCK_SCOPES`
  and the vendored canonical schema's `properties.scopes.items.enum` hold exactly
  the same strings, failing if either side grows or shrinks, plus a duplicate
  check.

  `test/blocks/schema-parity.test.ts` carried this claim until `d41293d` (#352)
  deleted that file, rewriting schema-parity as an Ajv-backed differential which
  judges fixtures rather than constant sets. ⚠ Not byte-for-byte the same
  assertion: the historic form compared two `Set`s, which structurally cannot see
  a duplicate.

  It earns its place independently of the docs: `BLOCK_SCOPES` is a live
  enforcement surface in a second package — `civitai-blocks-react`'s
  `src/internal/consent.ts` builds `isKnownBlockScope` from
  `Object.values(BLOCK_SCOPES)` — while the server and `defineBlock` gate on the
  schema enum. Divergence means a scope the server grants that blocks-react
  rejects as unknown.

- d0794eb: README: the `BLOCK_SCOPES` row claimed **15** block scope strings. There are
  **13**, and the number is now gone rather than corrected.

  Documentation only — no API, type or behaviour change. The README ships inside
  the published tarball and reaches the npm package page and IDE hover, so a stale
  hand-typed figure there is a defect a consumer reads.

  The true value was derived from three independent authorities, which agree
  exactly (same 13 strings, same set):

  - `BLOCK_SCOPE_TO_OAUTH_BIT` in civitai/civitai
    (`src/shared/constants/block-scope.constants.ts`), whose keys are the type
    `BlockScopeString` — the server-side source of truth;
  - this package's own `BLOCK_SCOPES` (`src/blocks/scopes.ts`);
  - the vendored canonical schema at the `./schemas/app-block/v1.json` subpath,
    whose `properties.scopes.items.enum` is what actually validates a manifest.

  **No figure is quoted in its place, deliberately.** A count in README prose is
  unguarded by every check in this repo — `pnpm typecheck:readme` typechecks
  snippets, not assertions about the code — so it rots silently and is then read
  as authoritative. This particular count has moved repeatedly (scopes were added
  _and_ retired: `catalog:read`, `media:read:owned` and `block:settings:*` were all
  declared and then removed, each leaving a NOTE in the server constant), which is
  why the remedy is a claim that stays true across those changes. The row now
  points the reader at `BLOCK_SCOPES` itself, which is the enumerable surface and
  is drift-checked against the canonical schema by CI.

  > Out of scope for a README change, and **fixed in this same release** — see the
  > entry above: the JSDoc on `BLOCK_SCOPE_PATTERN` in
  > `packages/civitai-app-sdk/src/blocks/scopes.ts` said "the 12 values in
  > {@link BLOCK_SCOPES}", a third stale figure, in source, on a comment that ships
  > to consumers via the emitted `.d.ts` and therefore reaches IDE hover too. It
  > now reads "exactly the values in `BLOCK_SCOPES`".

## 0.51.1

### Patch Changes

- 86a1701: Retract a false security claim about the `customComfy` inline arm.

  `WorkflowBodyCustomComfyInline`'s doc comment, the `WorkflowBodyCustomComfy` and
  `WorkflowBody` union summaries, the `useBuzzWorkflow` docstring and the app-sdk
  README all said the inline arm was **app-developer-only** — that the host runs
  `assertViewerIsAppDeveloper` on every `customComfy` estimate and submit, so a
  non-developer viewer of a published block could not submit one.

  That is false. Neither `customComfy` arm runs any app-developer check, on the
  estimate or on the submit; the host's own schema module carries the same
  retraction. The claim matters because it is a security claim: an author who
  believes the platform gates the arm by developer status will ship an inline graph
  to a surface every viewer of their published block can reach.

  The replacement text names no audience. It enumerates the refusals the host
  actually runs before either arm's body is inspected — page tokens only, the
  `ai:write:budgeted` consent scope, a signed-in viewer whose token subject
  resolves, the per-user Apps kill-switch, and (submit only) a positive per-call
  Buzz budget minted from the app's own `page.buzzBudgetPerGen`, not from the
  viewer. The related "a registered recipe is the way to reach every viewer" line
  is corrected too: a recipe buys a reviewed graph, not a wider audience.

  Docs only — no runtime behaviour changes. These doc comments and the README are
  the source the generated `/apps/` reference on developer.civitai.com is built
  from, which is why the correction has to land here.

## 0.51.0

### Minor Changes

- b79e12f: Re-vendor the canonical App Block manifest schema, which has grown a top-level
  `auth` property, and add it to `BlockManifest`.

  The live canonical at `https://civitai.com/schemas/app-block/v1.json` now
  declares:

  ```json
  "auth": {
    "type": "string",
    "description": "Which credential the host hands the block: \"block-token\" (default when omitted) is the block-scoped JWT; \"oauth\" opts the block into a real OAuth access token for its own OauthClient, accepted unchanged by /api/v1, the orchestrator and the MCP.",
    "enum": ["block-token", "oauth"]
  }
  ```

  That one property is the **entire** delta between the vendored mirror and the
  live canonical — measured with a full `diff -u`, not a spot check.

  **Minor, not patch**, for two consumer-visible reasons:

  - `BlockManifest` gains a public optional field, `auth?: 'block-token' |
'oauth'`. Before this release the schema and the types disagreed: the canonical
    already tolerated `auth` (the top-level object declares no
    `additionalProperties`, so it accepted _any_ value), while `BlockManifestV1`
    rejected the property outright at compile time. A manifest that the platform
    accepts could not be written in TypeScript.
  - `defineBlock` derives its runtime check from the vendored schema via Ajv, so
    re-vendoring **tightens** validation: `auth` is now constrained to the two
    enum members. `auth: "api-key"` was silently accepted locally and refused by
    the server; it is now refused locally too, on the `auth` field path.

  Optional on purpose — the canonical does not list `auth` in `required`, and its
  own description states that omitting it means `"block-token"`. Existing
  manifests are unaffected.

  This also unbreaks the `Canonical schema drift-check` CI job, which byte-compares
  the mirror against the live URL and had been red on every PR in the repo since
  the canonical changed.

## 0.50.0

### Minor Changes

- ad8cb28: State the root-barrel/subpath relationship and assert it, and derive the workflow step-type counts instead of typing them (#377, #382).

  **`minor`, and the only reason it is not `patch`: three types gain a second
  import path.** `@civitai/app-sdk/oauth` now re-exports `OAuthTokens`,
  `OAuthTokenResponse` and `OAuthClientConfig`. Nothing is removed, nothing is
  renamed, and the root specifier's surface is unchanged — byte for byte, the same
  68 symbols — so no existing import can break. Everything else here is
  documentation and tests.

  ## #377 — the root barrel was a half-barrel

  Measured at `f913811`, through the TypeScript API over the built `.d.ts` of every
  `exports` key: the root exposed **68 symbols, 65 of them also reachable from a
  subpath**, and 3 — the `types.ts` trio above — reachable from the **root only**,
  because `src/index.ts` re-exported `src/types.ts` directly and no subpath did.
  That was nobody's decision; it fell out of which file happened to be re-exported
  where. The practical cost landed on the subpath: `exchangeCode` and
  `refreshToken` live on `./oauth` and **return** `OAuthTokens`, so a consumer of
  that subpath could not name their own return type.

  The fix is additive on purpose — removing a published export costs a major under
  semver, and this package is pre-1.0, where a minor breaks too. `./oauth`
  re-exports `types.ts`; the root reaches the trio through that barrel instead of
  directly. The root is now **exactly** the union of `./oauth` + `./scopes` +
  `./cookies` + `./orchestrator`, and `src/index.ts` says so, along with why each
  of the other five subpaths is deliberately _not_ on it (module side effects,
  node-only APIs, an optional peer that the root would make mandatory).

  The README gains an "Entry points, and what the root barrel is" section, and the
  three subpaths that had no published-specifier mention anywhere in it — `/oauth`,
  `/scopes`, `/cookies` — now appear in the subpath-import example.

  `test/export-surface.test.ts` pins all of it: the `exports` key set against a
  ledger that carries a reason per key (failing when the set grows _or_ shrinks),
  root-vs-subpath set equality in both directions, the one deliberate name
  collision (`BuzzAccountType` is a different, narrower type on `./blocks`), and
  the root's 68 symbols enumerated so a future removal cannot be silent.

  ## #382 — sixteen prose sites said 47; there are 50

  `44a79dc` (#315) synced `WORKFLOW_STEP_TYPES` to the live orchestrator spec and
  left every prose "47" behind. The stale number was the visible symptom; the real
  defect was the argument built on it. The docs claimed a `$type`-keyed lookup "is
  only sound as a lookup if it is total over `WorkflowStepType`" — and the same
  commit made the map partial, so `WorkflowStepTemplateFor<'imageScanning'>` has
  been a live `TS2344` for three documented step types, undocumented. The
  compile-time ledger said "Empty (`never`) today" eleven lines above its own
  populated gap list.

  The gap cannot be closed here: `@civitai/client@0.2.0-beta.98` generates no
  template for `imageScanning`, `preprocessVideo` or `yuE2`. So the totality claim
  is **removed** and replaced with the measured state, stated identically in
  `src/orchestrator/steps.ts` and the README, and the three `TS2344`s are pinned as
  `@ts-expect-error` aliases so the consequence is demonstrated rather than
  asserted.

  No count is typed by hand any more. `test/orchestrator/step-count-prose.test.ts`
  derives the catalog size from `WORKFLOW_STEP_TYPES`, the map size from
  `StepTemplateMap`'s own AST, and the gap from the difference, then pins each
  prose claim **as a whole normalised sentence** with the derived values
  substituted — a guard on the digits alone is walkable by rewording. A coverage
  sweep then fails on any remaining integer in `[30, 199]` that no claim or
  allowlist entry accounts for, so a seventeenth site cannot arrive unpinned.

### Patch Changes

- e993cf0: Name every hook's return type, move the entry's transport modules out of `internal/`, and replace two stale docblock claims (#378, #380, #381, #388).

  **`minor`, because the public type surface GREW (#380).** 19 hooks gained an exported `Use<Hook>` return type and roughly 25 new type exports landed on the package entry. Nothing was removed and nothing changed shape, so no consumer needs to do anything — but new exported API is a feature, not a patch. `@civitai/app-sdk` takes a `patch`: a comment-only correction that nevertheless ships, because JSDoc travels in `.d.ts`.

  **Every hook exported from `@civitai/blocks-react` now ships a named, exported return type (#380).** Whether one existed was a coin flip — measured on `bcc24bf`: 37 files under `src/hooks/use*.ts`, 17 with an exported `Use<Hook>`, 20 without. A consumer wrapping `useBlockContext()` had to hand-copy a ten-field `Pick<BlockSnapshot, …>` that existed only on the function's own return annotation. `UseBuzzWorkflowReturn` — which existed but was never exported, the same defect from the other side — is now `UseBuzzWorkflow`.

  The rule is "every hook **exported from the package entry**", not "every `use*.ts` file". `useRequestSequencer` is a hook-shaped file that #413 added as the shared request sequencer the public hooks build on; publishing a return type for it would publish an implementation detail to satisfy a guard. It is recorded as internal with that reason, and a separate assertion fails if it ever reaches the entry.

  Inside the rule there are no exceptions: `UseBlockResize = void` and `UseBlockTheme = Theme` are aliases, because an exception list is a thing to remember and get wrong. `useImageUpload` is overloaded, so its return type is a family — each public overload names its own, and the implementation signature's type is asserted to stay OFF the entry.

  Three checks, three different failure modes, none subsuming another: a guard asserts the hook SET against written ledgers (failing when the set **grows** as well as when a type is deleted), the same guard reads the return **annotation** and requires the name, and `src/hooks/returnTypeLedger.ts` asserts `Exact<ReturnType<typeof useX>, UseX>` for all 36 entry hooks. The third does not subsume the second — measured, not assumed: re-inlining an annotation as a literal of the same shape leaves `tsc` completely green.

  **Nine modules moved from `src/internal/` to `src/transport/` (#378).** `src/index.ts` published 14 symbols out of a directory named `internal/`, six of them deliberately public per README § "Lower-level transport". The name told contributors that `IframeTransport`, `sendTypedRequest`, `getTransport` and `RequestTimeoutError` were private and free to move. **Nothing is removed and no import path a consumer can legitimately write has changed** — the exports map publishes `.`, `./ui`, `./testing` and `./live`, and all four are unchanged. Only the layout under `dist/` moved, which is not a supported import surface.

  `src/internal/` keeps what the main entry does not reach — the mock host, the live host, the picker overlay, the catalog client, consent, the reply-error shaper — so the split now matches the export reality rather than a wholesale rename that would have filed the live host under `transport/`.

  **Two stale docblock claims, both about things a reader would believe (#381, #388).** `useBuzzWorkflow`'s docblock said `WorkflowBody` has "THREE members" and then certified the list "otherwise unchanged"; it has four — `WorkflowBodyPassThroughStep` landed in #310. The count is now stated structurally or not at all: the prose states none, and a mutual-assignability assertion against the union fails `tsc` when it changes in either direction.

  And `waitSeconds` was documented as "🔴 CURRENTLY ADVISORY … a host that does not yet read the field simply answers immediately". The deployed host honours and clamps it. The real contract is now written down, read off `civitai/civitai` @ `b0eb2820b5` (5.1.120): `MAX_BLOCK_POLL_WAIT_SECONDS = 15`, `Math.floor` applied **first** (so `0.9` is no hold at all, not a short one), a floored value `<= 0` meaning no hold, and otherwise `Math.min(floored, 15)`. Practically: only whole seconds are expressible, and asking for more than 15 buys nothing — `intervalMs` remains what bounds your request rate. The sha is quoted because this is prose about another repo and no guard in this one can check it; the honest check is a human read at a named revision.

- bcc24bf: Publish first-party deps as caret ranges instead of exact pins, and stop shipping sourcemaps that cannot resolve their sources (#374, #376).

  **#374 — exact inter-package pins duplicated `@civitai/theme` and `@civitai/components`.**
  `@civitai/components`, `@civitai/components-react` and `@civitai/blocks-react` declared
  their first-party deps as `workspace:*`. pnpm rewrites the workspace protocol at pack
  time, and `*` publishes an **exact** pin — measured off the real tarballs:
  `@civitai/components@0.4.2` shipped `"@civitai/theme": "0.3.1"`, not `"^0.3.1"`.

  Two exact pins from two different releases can never intersect, so co-installing
  adjacent releases produced duplicate physical copies. Measured outside this workspace
  with a real `npm install --package-lock-only` over a closed registry built from the
  actual packed tarballs — an app on `@civitai/components-react@0.4.0` that also pulls
  `@civitai/blocks-react@0.56.1`:

                                                                                                                                          before   @civitai/theme       0.3.0 (nested) + 0.3.1  — 2 copies
                                                                                                                                                   @civitai/components  0.4.0 (nested) + 0.4.2  — 2 copies
                                                                                                                                          after    @civitai/theme       0.3.1                   — 1 copy
                                                                                                                                                   @civitai/components  0.4.2                   — 1 copy

  That is not only bloat. `injectTokens()` is DOM-marker idempotent and **first copy
  wins**, so the first token bump that changes a _value_ would have shipped stale tokens
  underneath new component CSS — silently, and only in the duplicated install.

  The three manifests now use `workspace:^`, which publishes `^<version>`.

  **Scope of the fix, stated rather than implied.** `^` on a `0.x` version locks the
  minor, so this removes duplication across patch-adjacent releases only. Measured at
  the second point too: an app on `@civitai/components-react@0.3.1` (theme `0.2.1`)
  alongside `@civitai/blocks-react@0.56.1` (theme `0.3.1`) still resolves 2 copies,
  before and after. That is correct and deliberate — a `0.x` minor is a breaking change
  under this repo's own convention, so those two releases genuinely disagree about which
  theme they need, and widening the range to `>=x.y.z <1.0.0` would trade a duplicate
  copy for an incompatible pairing of component CSS with theme tokens.

  One consequence worth knowing at release time: because `^0.3.1` already admits
  `0.3.2`, `changeset version` no longer cascades a re-release of every dependent on a
  theme patch bump (verified against both manifest shapes — with `workspace:*` a theme
  `0.3.1 → 0.3.2` bump dragged `@civitai/components` and `@civitai/components-react` to
  `0.4.3`; with `workspace:^` it leaves them at `0.4.2`).

  **#376 — every shipped sourcemap dangled.**
  All five packages build with `sourceMap` + `declarationMap`, so `dist/` fills with
  `*.js.map` and `*.d.ts.map` whose `sources` point at `../src/*.ts`. No package lists
  `src` in `files`. Measured off the real packed file lists at the previous state: **270
  shipped maps, 270 dangling source references, zero resolvable** — `@civitai/blocks-react`
  160, `@civitai/app-sdk` 46, `@civitai/components-react` 48, `@civitai/theme` 12,
  `@civitai/components` 4. A consumer's devtools loaded each map and then had nothing to
  show.

  The maps are now excluded from the tarballs (`"!dist/**/*.map"`) and still emitted into
  `dist/`, where they are _not_ dangling — inside this repo `src` sits right beside them,
  so go-to-definition from a starter still lands in the real `.ts`. **No consumer
  debuggability is lost, because there was none.** Shipping `src` instead was measured
  and rejected: `packages/civitai-blocks-react/src` alone is 879,895 B, in a package
  whose design constraint is that every app inherits its install graph.

  Tarball delta across the five packages: **−114,574 B gzipped, −580,786 B unpacked**
  (`@civitai/blocks-react` alone: −77,441 B gzipped, −413,492 B unpacked).

  Enforced going forward by `scripts/check-shipped-sourcemaps.mjs` (`pnpm
check:shipped-sourcemaps`), which reads the real packed file list and every real map's
  `sources` rather than grepping for the `files` entry — so shipping `src` or inlining
  `sourcesContent` satisfies it equally.

## 0.49.0

### Minor Changes

- d057664: **App Storage rejections now carry the host's own message, in the mock as well as in production.** The wire has never carried `PAYLOAD_TOO_LARGE` — that is the TRPC _code_, and the host's bridge forwards `err.message`. `createMockHost` emitted the code anyway, the contract doc described it, and the `kv-storage` example branched on it, so a block's error handling passed every local run and took the wrong branch live. Closes [#343](https://github.com/civitai/civitai-app-starters/issues/343).

  ### Measured

  `civitai/civitai` `main`, read 2026-09-20 via `gh api`. `src/server/routers/apps.router.ts` has five **`PAYLOAD_TOO_LARGE`** rejection sites, each with a distinct message:

  | site                        | message                                                  |
  | --------------------------- | -------------------------------------------------------- |
  | `:568` per-value cap        | `` `value exceeds ${PER_VALUE_BYTE_CAP / 1024}KB cap` `` |
  | `:783` app byte umbrella    | `app quota exceeded`                                     |
  | `:791` app row umbrella     | `app row limit exceeded`                                 |
  | `:845` per-user byte budget | `per-user storage quota exceeded`                        |
  | `:853` per-user row budget  | `per-user row limit exceeded`                            |

  and `src/components/AppBlocks/IframeHost.tsx:282` (same pair in `PageBlockHost.tsx`) returns `err.message` when it is a non-empty string, else `'storage request failed'` — a **sixth** string, reachable on reads and deletes too.

  🔴 **Those six are the `PAYLOAD_TOO_LARGE` family plus the bridge's fallback — not every string a block can receive, and not even every ceiling — and this changeset deliberately does not list the rest.** `storageErrorMessage(err)` is called from _blanket_ `catch (err)` arms (`IframeHost.tsx:2395` GET, `:2427` SET, `:2458` DELETE, `:2508` LIST, `:2535` QUOTA), so every rejection out of `apps.storage.*` arrives on the same `error` field — including tRPC's own zod input-validation messages, which never reach a handler at all. **All of them classify `null`.**

  🔴 **The six are a set this repository CHOSE, not a set the host guarantees closed.** The host enforces size ceilings zod-side too, which throw no `TRPCError` and so are invisible to a `grep "new TRPCError"` re-derivation: `const keyInput = z.string().min(1).max(200)` (`apps.router.ts:460`) on `get`/`set`/`delete`, and `prefix` ≤ 200 / `cursor` ≤ 400 / `limit` ≤ 200 on `list`. The **200-character key cap** is the one a real block hits with no local warning — nothing in this repo caps a key, so a key derived from a URL or a model name saves under `dev:mock` and fails forever live, classified `null`, where the recommended "try reloading" copy is permanently wrong. Recorded as [#370](https://github.com/civitai/civitai-app-starters/issues/370) and documented in `appStorageErrors.ts`, `messages.ts`, both READMEs, and the `kv-storage` example's `App.tsx`, where the "try reloading" copy actually lives.

  That claim is structural, and it is stated that way on purpose. Two earlier drafts of this section tried to enumerate the non-ceiling strings instead — the first missed the whole authorization family, the second added a table of eight and still missed four more (`Apps are not enabled`, thrown from two gates with one spelling: the `enforceAppBlocksFlag` middleware `.use()`d before `.input()` on all five storage procedures, _and_ `assertAppBlocksEnabledForTokenUser` at `:153`, which grepping the middleware name does not find; `block token subject could not be resolved`; `review token subject could not be resolved`; `Apps authoring is not enabled for this account`). The router carries **21** `throw new TRPCError` sites and **17** distinct messages. A third list would be the same mistake again, so the rule replaces it: _these six classify, everything else is `null`_ — true without enumeration, and still true after the host adds or rewords a message. Note it is deliberately **not** "every ceiling classifies" — see the zod caps above. The re-derivation recipe in `appStorageErrors.ts` beats any prose in this repo, but it is **necessary, not sufficient**: it greps `TRPCError` throws, so it cannot see a zod cap or the bridge's own fallback literal. The strings named anywhere in these docs are illustrations, never a bound.

  The consequence for block authors is the important part: **`null` does not mean "transient"**, and a `default:` arm that says "please try again" is wrong advice for an expired token or a revoked instance, which is the bucket's dominant production occupant. The docs, the `kv-storage` example and the `messages.ts` contract doc all say so now, and a test pins that a sample of known host strings classifies `null`.

  ### `@civitai/app-sdk` — new, additive (`minor`)

  `@civitai/app-sdk/blocks` gains the strings and the matcher, in a new `appStorageErrors.ts` next to `appStorageLimits.ts`:

  ```ts
  import { classifyAppStorageError } from "@civitai/app-sdk/blocks";

  try {
    await storage.set(key, note);
  } catch (err) {
    console.warn("[my-block] save failed:", err); // log the host's words
    switch (
      classifyAppStorageError(err) // never render them
    ) {
      case "value-too-large":
        return "That note is too long to save. Try shortening it.";
      case "user-row-limit":
        return "You have no note slots left. Delete one to make room.";
      case "request-failed":
        // The bridge's fallback — a transport fault. Genuinely retryable.
        return "Could not save that note. Please try again.";
      default:
        // `null`: an unknown ceiling, or (more often) an expired/revoked token.
        return (
          "Could not save that note. Try reloading the page — if that does " +
          "not help, storage may be unavailable for this app right now."
        );
    }
  }
  ```

  New exports from `@civitai/app-sdk/blocks`: `classifyAppStorageError`, the type `AppStorageRejectionReason`, and the four messages a mock host has to emit — `APP_STORAGE_ERROR_VALUE_TOO_LARGE`, `APP_STORAGE_ERROR_USER_QUOTA_EXCEEDED`, `APP_STORAGE_ERROR_USER_ROW_LIMIT`, `APP_STORAGE_ERROR_REQUEST_FAILED`. Nothing is removed or renamed.

  🔴 **The public branching surface is the REASON, not the string**, so the barrel deliberately exports less than `appStorageErrors.ts` does. `APP_STORAGE_HOST_ERROR_MESSAGES` is **not** published: it would invite `MESSAGES.includes(err.message)` — equality against a frozen snapshot, which stops matching the day the host moves its per-value cap, i.e. the exact matcher shape this change exists to eliminate. `isAppStorageHostErrorMessage` (a thin `classify(…) !== null` whose only caller is the guard, which imports by file path) and the app-wide pair `APP_STORAGE_ERROR_APP_QUOTA_EXCEEDED` / `APP_STORAGE_ERROR_APP_ROW_LIMIT` (no mock in this repo can emit them; a block reaches them through the `'app-quota-exceeded'` / `'app-row-limit'` reasons) stay module-internal for the same reason. Adding one to the barrel later is a `minor`; removing a published one is not.

  🔴 **The per-value message is DERIVED from `APP_STORAGE_MAX_VALUE_BYTES`, not written out.** It is a template literal on the host, so `'value exceeds 64KB cap'` is true only while the cap is 64KB — and a spelling that silently stops matching the host is this bug, again. A test feeds the builder a cap the constant cannot equal and watches the output move; `classifyAppStorageError` matches the per-value message as a **family** (`value exceeds <n>KB cap`) so a host that re-measures its cap still classifies against an older SDK.

  The `APP_STORAGE_SET_RESULT` contract doc in `messages.ts` and the `useAppStorage().set` doc now say the field is a host-authored **message**, name the ceiling set this module classifies (and say plainly that it is not a bound on what arrives, naming the zod key cap as the case it does not cover), and say not to render it to a viewer.

  🔴 **The "`getQuota()` is the authority" sentences are now scoped to the byte/row budget** — in the `blocks-react` README, the `kv-storage` README and the `useAppStorage` hook doc. They read as unrestricted before, and that is false for the key cap in a way a reader cannot recover from: the host's procedure returns exactly `{ usedBytes, rowCount, limitBytes, limitRows }`, so there is no key-length field for `getQuota()` to render and no quota reply that predicts the refusal. Each now names what it covers and points at the key cap for what it does not; the `getQuota()` doc says the reply carries those two ceilings and no others.

  ### `@civitai/blocks-react` — **BREAKING (minor, 0.x)** for tests that assert the old strings

  `createMockHost`'s storage rejections now draw from that module, chosen by which ceiling tripped:

  | gate                      | was                   | now                               |
  | ------------------------- | --------------------- | --------------------------------- |
  | `valueCapBytes`           | `PAYLOAD_TOO_LARGE`   | `value exceeds 64KB cap`          |
  | `quotaBytes`              | `PAYLOAD_TOO_LARGE`   | `per-user storage quota exceeded` |
  | `limitRows`               | `PAYLOAD_TOO_LARGE`   | `per-user row limit exceeded`     |
  | `failNext` (set + delete) | `STORAGE_UNAVAILABLE` | `storage request failed`          |

  A suite asserting `rejects.toThrow('PAYLOAD_TOO_LARGE')` or `'STORAGE_UNAVAILABLE'` against the mock goes red, and that is the point: those assertions were pinning a string production cannot send. Replace them with the exported constant, or with `classifyAppStorageError`.

  Three notes on what the mock still cannot do. It models no app-wide umbrella ([#368](https://github.com/civitai/civitai-app-starters/issues/368)), so it never emits `app quota exceeded` / `app row limit exceeded` — both remain reachable only in production, and a block must still handle them. 🔴 Note the _direction_: the host enforces two gates the mock has none of, so this is a **permissive** divergence — a write the host would refuse succeeds under `dev:mock`. It also enforces no **key-length** cap where the host refuses a `key` over 200 characters ([#370](https://github.com/civitai/civitai-app-starters/issues/370)) — permissive for the same reason, and invisible to the `TRPCError` recipe because the host's gate is a zod bound. And lowering `valueCapBytes` does **not** change the message ([#369](https://github.com/civitai/civitai-app-starters/issues/369)): it still names the host's real cap, because that is the string a block has to match live.

  🔴 **Peer floor raised `>=0.47.0` → `>=0.49.0`.** `internal/mockHost.ts` value-imports four new peer symbols, and `changeset version` does not raise a floor that is merely too low (`onlyUpdatePeerDependentsWhenOutOfRange: true`). The same class shipped or nearly shipped three times before — #309, #317, #344.

  ### Guards

  - `tests/guards/app-storage-error-strings.test.mjs` — new. Every rejection `createMockHost` and the `kv-storage` harness can emit must resolve to a constant exported by `appStorageErrors.ts`. Asserted **positively** (membership), not as the absence of one word: banning the literal `PAYLOAD_TOO_LARGE` is walkable by typing any other invented string, so a string literal in an `error:` position is refused outright and what remains must name an exported constant.
  - `mockHostScenarios.test.tsx` — drives the mock past each of the three ceilings and asserts the three messages, that they are **distinct**, and that the shared classifier separates them. The distinctness half is what kills a mutant returning one constant from every gate.
  - The `kv-storage` example's `storageFailureMessage()` branches on `classifyAppStorageError` and spells no host string; a guard asserts both, and that its `default:` arm survives — the classifier answers `null` for a message it does not recognise, and the host can reword one in any deploy.
  - `#343` is deleted from the mock/host divergence ledger; #368, #369 and #370 — all three already true, all three previously unlisted — are added, so the ledger and both README caveats now say **five** known divergences. `app-storage-mock-divergences.test.mjs` records #368 and #370 as **PERMISSIVE** (the mock admits a write the host's app-wide gates, respectively its 200-char key cap, refuse), so the READMEs no longer claim #347 is permissive "alone among them".

## 0.48.0

### Minor Changes

- d41293d: **`defineBlock` now validates against the canonical schema itself, instead of a hand-written copy of it** — and it finally runs somewhere (#330).

  It used to claim it was "a strict subset of what the civitai/civitai server enforces". It was not a subset in either direction: it required **11** fields where the canonical requires **5** (`appId` among them, which the canonical does not declare at all) while leaving `renderMode`, `buildCommand`, `outputDir`, `publicSettingsKeys`, `assetBundleUrl`, `repository`, `page` and `bootSkeleton` entirely unchecked. The clearest symptom: it **rejected every `block.manifest.json` this repo ships**, including the one `civitai app init` scaffolds, because it required `iframe.src` — the one field the platform assigns itself and refuses at submit.

  The fix is the one #330 proposed: **derive the rules from the schema.** `defineBlock` compiles the vendored `schemas/app-block/v1.json` (byte-identical to https://civitai.com/schemas/app-block/v1.json, CI drift-checked) with Ajv and validates against that. There is no parallel rule set left to diverge.

  **Moved — update your imports**

  - `defineBlock`, `DefineBlockConfig` → **`@civitai/app-sdk/manifest`** (was `@civitai/app-sdk/blocks`). The new subpath is **Node-only**: it reads the schema with `node:fs` and needs the optional peer `ajv` (`pnpm add -D ajv`). `./blocks` keeps **zero runtime dependencies** — it ships into sandboxed browser iframes and every app inherits its install graph, so a JSON-Schema engine has no business there. `BlockManifestError` is still exported from `./blocks` (same class, so `instanceof` is unchanged).
  - New: **`@civitai/app-sdk/vite`** exports `blockManifestPlugin()`, the same gate as a Vite plugin. Optional peers `ajv` (runtime) and `vite` (types only).

  **Removed**

  - `ManifestAsset` and `BlockManifestV1['assets']`. Not a canonical property, used by no manifest, no doc and no starter; the canonical's `assetBundleUrl` is its successor. The canonical top level is not `additionalProperties: false`, so the server ignored `assets` — meaning the rule could only ever reject a manifest the platform accepts.

  **Breaking, if you were typing a manifest by hand**

  - `$schema`, `appId`, `type`, `targets`, `iframe` and `minApiVersion` are **optional** on `BlockManifestV1`, matching the canonical's five-field `required` array (`blockId`, `version`, `name`, `contentRating`, `scopes`). Widening — existing manifests keep type-checking.
  - `iframe.src` and `trustTier` are typed `never` and **rejected at runtime**. Both are SERVER-OWNED; a manifest that declares either is refused at submit, so it is refused locally too. **If you were setting `iframe.src`, delete it** — the platform stamps `https://<blockId>.civit.ai/` at build/approve.
  - `manifest.type` narrows to `'block'`. The canonical enum has exactly one member; `'embed'` was never valid there.

  **Rules that are gone, because the platform does not apply them**

  - `$schema` no longer has to equal the canonical URL. The canonical types it as a plain string and its own description says it is _"ignored by the platform validator"_ — so pointing it at a vendored copy or a `v2` preview is fine, and used to fail your build.
  - `appId` is not validated at all. It is not a manifest property; it lives in `civitai.app.json`. The old "non-empty string when present" rule could not catch the one realistic mistake anyway — all seven shipped scaffolds carry `"app_REPLACE_ME"`, which it accepted.
  - `targets[].priority` is not validated (also not a canonical property).
  - `tagline` now takes the schema's verdict (`maxLength: 140` on the **raw** string) rather than measuring the trimmed one. The canonical documents that asymmetry as deliberate; trim your tagline.

  **Newly enforced, for free** — every canonical rule that was silently unchecked, now enforced because Ajv reads it out of the schema rather than because someone wrote it down: `iframe` bounds (40–4000 px) and its `additionalProperties: false`; `minApiVersion` format; `targets` `maxItems: 16`; `renderMode`; `bootSkeleton`; `repository`; `buildCommand` allowlist + its `outputDir` requirement; `outputDir` traversal rules; `publicSettingsKeys` bounds; `assetBundleUrl`; the `page` surface; `scopeJustifications` values.

  **Where it runs.** Every scaffold that ships a manifest (`starters/civitai-block-starter` and all six `starters/examples/*`) registers `blockManifestPlugin` in its `vite.config.ts`, firing from Vite's `configResolved` — so `pnpm dev`, `pnpm dev:harness` and `pnpm build` all fail on a bad manifest, with the offending field path. Previously `defineBlock` had **no caller outside markdown**.

  On top of the schema, `defineBlock` applies exactly five extra rules, each mirroring a server rejection the canonical states only in prose, each an entry in `SCHEMA_DIVERGENCES` with the prose it mirrors: rejecting a dev-set `iframe.src` and `trustTier`, rejecting `allow-same-origin`/`allow-top-navigation*` sandbox tokens, requiring `scopeJustifications` keys to be declared scopes, and validating `settings` against the W3 settings meta-schema. Every one is **strictly additive** — it can only reject something the schema accepted, never relax a canonical rule.

  `KNOWN_GAPS` records what only the server can check, including one that cuts the other way: the canonical's sandbox description is an _allowlist_ (unverified tier allows only `allow-scripts`, `allow-forms`) while the rule above is a denylist, so `allow-popups` and friends pass locally and may be refused at review. Passing `defineBlock` is necessary, not sufficient, and it is **not** a replacement for `civitai app validate`.

  > 🔴 **Maintainers — release sequencing.** `starters/civitai-block-starter` pins `@civitai/app-sdk` at a published caret and is in `.changeset/config.json`'s `ignore` list, so `changeset version` will not rewrite it. Its `vite.config.ts` now imports `@civitai/app-sdk/vite`, a subpath that does not exist in the currently-published version. **Merge → publish → bump the pin, in that order**, and do not leave a gap: between merge and the pin bump, a `tiged` / `civitai app init` copy resolves the old SDK and `pnpm build` fails on `Cannot find module '@civitai/app-sdk/vite'`. In-repo CI cannot see this — root `pnpm.overrides` redirects the caret to `workspace:*`, so the `Starter` matrix always exercises the new SDK. The same applies to the six examples after the `pnpm add @civitai/app-sdk` swap that `starters/examples/README.md` documents.

## 0.47.0

### Minor Changes

- 192ea9b: App Storage: the real ceilings, written once, and the mock now ENFORCES the row limit

  Every documented and simulated source of truth in this repo put the App Storage
  quota **25x too high on bytes and 1000x too high on rows**. Worse, the mock
  host's _defaults_ carried those figures, so a block that exceeded the real limit
  ran perfectly under `dev:mock` and failed only in production.

  ## The numbers, confirmed

  The audit that found this could not verify the host's figures from this
  repository. They are now confirmed, from `civitai/civitai` `main` on 2026-09-19
  via `gh api` (not a local checkout), `src/server/routers/apps.router.ts`, blob
  `654f2d6`:

  ```ts
  const PER_VALUE_BYTE_CAP = 64 * 1024; // :172
  const USER_QUOTA_BYTES = 2 * 1024 * 1024; // :204
  const USER_ROW_LIMIT = 1_000; // :205
  ```

  and `getQuota` returns `limitBytes: USER_QUOTA_BYTES, limitRows: USER_ROW_LIMIT`
  — so those are exactly the numbers a block reads back.

  **What the old docs were quoting.** The host has a second, app-wide pair
  (`APP_QUOTA_BYTES` / `APP_ROW_LIMIT`) sitting above the per-viewer clamp; the
  repo's figures were those. They are real, but nothing reports an app's usage
  against them and the per-viewer clamp binds long first.

  ## Scope: the namespace and the budget are different

  The docs said "(block instance, user)" and then quoted a per-**app** ceiling.
  Both halves were describing something real, which is why the contradiction went
  unnoticed:

  - **Namespace** — rows are keyed `(block_instance_id, user_id, key)`. "Per
    (block instance, viewer)" is correct and unchanged.
  - **Budget** — the host's quota counter is keyed `(app_block_id, user_id)`, so
    the byte and row budgets are per **(app, viewer)**: every instance of one app
    shares one budget for that viewer.

  ## Written once

  New: `APP_STORAGE_MAX_VALUE_BYTES`, `APP_STORAGE_MAX_BYTES` and
  `APP_STORAGE_MAX_ROWS`, exported from `@civitai/app-sdk/blocks`. Their
  definition file is the only place any **runtime or documentation** site spells
  the figures, and it carries their provenance plus the `gh api` one-liner that
  re-derives them. (Not literally the only place in the repo: this changeset, the
  guard that enforces the rule, and future CHANGELOGs all quote them, as history
  and as test data must.) Nine files
  (the SDK message contract, `useAppStorage`, both dev hosts, two READMEs, the
  `kv-storage` example and its harness, and a test) now reference the constants —
  29 hand-copied literals removed.

  The app-wide umbrella is deliberately **not** exported and its value
  deliberately not written down: nothing reports usage against it, so a constant
  for it could only be used to build a UI that lies.

  ## The mock now fails on the row limit, where it used to pass

  `createMockHost`'s storage defaults ARE the production ceilings, and — the part
  that turns a docs bug into a shipped-block bug — the write path now **enforces
  the row limit**. It was reported by `getQuota` and enforced by nothing, so the
  ceiling a block reaches _first_ was invisible to `dev:mock`. The same gap
  existed in the `kv-storage` example's own harness and is fixed there too.

  The gate is `isInsert`-guarded, matching the host: a store sitting at the
  ceiling must still accept an **overwrite**, or an app whose UI has no delete
  affordance would be permanently stuck with no way back under the cap (only the
  owning viewer may delete their own rows).

  This closes one gap; it does not make the mock gate-for-gate identical to the
  host, and the docs no longer claim it is. **Three** divergences are known and
  filed:

  - the error string a rejection carries (#343);
  - the byte gate's SHAPE — the host's is `!isNonIncreasing`-guarded, the mock's
    is not, so `dev:mock` still refuses a shrinking overwrite production admits
    (#345);
  - the byte gate's UNIT — the mock counts **wire** bytes
    (`TextEncoder(JSON.stringify(v)).length`), the host counts **stored** bytes
    (`octet_length(value::jsonb::text)`), which is larger for every container
    because `jsonb`'s canonical text inserts a space after each `:` and `,` (up
    to ~1.4999x for a long array). So the mock's budget is up to half again too
    generous (#347).

  🔴 **The third one runs the other way.** #343 and #345 are RESTRICTIVE — the
  mock shows a failure or a wrong string where production would be fine. #347 is
  **permissive**: a block can pass `dev:mock` and be rejected in production. That
  is the shape of the very bug this release exists to end, so it is called out
  rather than batched — and the unit fact behind it is one this diff already
  relies on, in `mockHost.ts`'s reason for not fixing #345. The conclusion had
  simply never been drawn for the budget gate.

  ## The `@civitai/blocks-react` peer floor moves 0.45.0 → 0.47.0

  `internal/mockHost.ts` now VALUE-imports `APP_STORAGE_MAX_BYTES`,
  `APP_STORAGE_MAX_ROWS` and `APP_STORAGE_MAX_VALUE_BYTES`, which first ship in
  the `@civitai/app-sdk` minor this changeset publishes. Left at `>=0.45.0`, the
  range admitted the published `0.46.0` — which has none of them — with no peer
  warning at all, and `@civitai/blocks-react/testing` then died at module
  evaluation:

  ```
  SyntaxError: The requested module '@civitai/app-sdk/blocks'
    does not provide an export named 'APP_STORAGE_MAX_BYTES'
  ```

  Measured against the real tarballs: the main entry still resolves (61 exports),
  so the failure lands on every dev harness and downstream test suite rather than
  on the block. This is the third time the class has come up (#309, #317), so the
  floor's derivation — `changeset status --verbose` on this branch, plus the
  measurement in both directions — is recorded in the package's
  `comment-peerDependencies`, and `tests/guards/blocks-react-peer-floor.test.mjs`
  now fails when the declared range admits an app-sdk version that lacks the
  constants. Note `changeset version` cannot fix this: with
  `onlyUpdatePeerDependentsWhenOutOfRange` a floor that is too LOW is still
  satisfied, so it is left alone and ships stale.

  ## 🔴 BREAKING FOR CONSUMERS OF `@civitai/blocks-react/testing` — a `minor`, not a `patch`

  `createMockHost` is published. This changes its **defaults** and adds a
  **rejection** to its write path, so a downstream block's existing test suite can
  go green → red with no change on its side:

  - `storage.limitRows` defaults from **1,000,000 to 1,000**, and is now enforced.
    A test that seeds or writes more than 1,000 distinct keys now gets
    `{ ok: false }` on the 1,001st INSERT where it previously got `{ ok: true }`.
  - `storage.quotaBytes` defaults from **50 MB to the per-viewer clamp** (25x
    smaller). A fixture holding more than the clamp now trips the byte gate.
  - A snapshot or assertion that pins `getQuota()`'s `limitBytes` / `limitRows`
    against the old defaults now reads different numbers.

  **That is the intended behaviour** — every one of those suites was green against
  a simulation 1000x more permissive than production, which is precisely the
  failure this release exists to end. But it is a behaviour change to a published
  API's observable output, so it ships as a `minor` rather than a `patch`.

  **To restore the old behaviour in a test that needs it** (e.g. a deliberate
  high-volume fixture), pass the ceiling explicitly:
  `createMockHost({ storage: { limitRows: 1_000_000, quotaBytes: 50 * 1024 * 1024 } })`.
  Prefer fixing the fixture: if the block really writes that many rows, it will
  fail in production too.

  ## Not changed: the error code

  The issue proposed splitting `PAYLOAD_TOO_LARGE` into a distinct
  `ROW_LIMIT_EXCEEDED`. Declined, and the reason is measured: the host returns
  `PAYLOAD_TOO_LARGE` for **all five** rejection sites. Inventing a code
  production never emits would make the mock diverge from the host in exactly the
  direction this change exists to close. The docs now say instead that a
  rejection does **not** imply the value was too big — the row ceiling has nothing
  to do with the size of the value being written.

  (Separately measured while confirming the above: the host bridge forwards the
  TRPCError's _message_, not its code, so a block actually receives strings like
  `per-user row limit exceeded`. Our docs and mock both say `PAYLOAD_TOO_LARGE`.
  That is a real divergence, it is a different defect from this one, and it is
  filed as #343 rather than batched here. The contract comment and the mock's
  docs now scope the "you cannot tell which ceiling tripped" statement to the
  MOCK and point at #343, so nobody writes a single generic retry arm on the
  strength of a claim we have already measured to be false of the host.)

- c577f71: `isSignedIn(viewer)` — the sign-in gate, spelled once in the SDK

  **New export:** `isSignedIn` from `@civitai/app-sdk/blocks`, alongside
  `isModelSlotContext` / `isPageSlotContext`. This is a MINOR (new public value
  export), not a patch.

  ```ts
  import { isSignedIn } from "@civitai/app-sdk/blocks";
  const { viewer } = useBlockContext();
  return <p>{isSignedIn(viewer) ? "signed in" : "anonymous"}</p>;
  ```

  **Why a function instead of a documented expression.** The gate was spelled in
  six places — `ViewerInfo`'s doc, the `blocks-react` README, the block-starter's
  `AGENTS.md`, two reference `App.tsx` files, and a repo guard — and the right
  spelling had already changed once (`viewer !== null` → `viewer?.signedIn ===
true`) as `civitai/civitai#3707` landed. Every one of those sites is COPIED by
  `tiged` into somebody's app, so each change of mind has to be chased through
  every copy ever made. One named predicate makes the next change a version bump
  instead of an archaeology exercise.

  **What it does, and why.** `isSignedIn` answers from PRESENCE
  (`viewer !== null && viewer !== undefined`), not from the `signedIn` flag.
  Three measured reasons, all of which point the same way:

  1. `signedIn` is `signedIn?: true` — OPTIONAL, and it must stay optional so the
     older payload shapes keep compiling. Against a host that omits it,
     `viewer?.signedIn === true` reads `false` for a viewer who IS signed in.
  2. Presence is what the trust boundary actually enforces.
     `isValidBlockInitPayload` pins `viewer` as object-or-null — a compatibility
     floor compiled into every already-deployed block bundle — and in the same
     guard, deliberately, does **not** reject a malformed `signedIn`, because
     failing the whole init over one advisory flag would cost the block its token,
     context and settings. A gate on `signedIn` is a gate on the one viewer
     property nothing validates.
  3. That guard names the future host mistake it refuses to brick for:
     `signedIn: !!user`. Under it, a flag-reading gate shows a sign-in CTA to
     someone already signed in; presence still answers correctly.

  The stated reason to prefer `signedIn` — that it outlives the `@deprecated`
  `id`/`username` — is delivered in full here: `isSignedIn` reads neither field,
  so nothing written through it changes when they are removed. That was the real
  requirement; reading `signedIn` was the weaker way to meet it. The field stays
  on `ViewerInfo` and stays on the wire; it is what this function would switch to
  if presence ever stopped meaning sign-in.

  **Docs corrected.** `civitai/civitai#3707` merged **2026-08-07**. Seventeen
  sites across both packages and two reference starters still asserted it was
  "OPEN and unmerged", including four occurrences inside `@civitai/app-sdk`'s
  published `dist/blocks/types.d.ts` — i.e. in the editor tooltip an author hovers
  while deciding which gate to write. Re-verified against `civitai/civitai` `main`
  (via `gh api`, not a local checkout): `src/components/AppBlocks/projectBlockInit.ts`
  exports `withSignedInFlag()`, which returns `null` for an anonymous viewer and
  `{ id, username, signedIn: true }` otherwise, from BOTH host surfaces
  (`IframeHost` and `PageBlockHost`); that repo's contract test pins
  `Object.keys(viewer).sort()` as exactly `['id', 'signedIn', 'username']` with
  the value literally `true`.

  **And the defect that made the whole question live.** All seven starter dev
  harnesses hand-build their `BlockInitPayload` (they do not go through
  `createMockHost`, so the existing `DEFAULT_VIEWER` fence could not see them) and
  every one posted `viewer: { id: 2, username: 'dev-viewer', status: 'active' }`.
  That is wrong in both directions at once: it OMITS `signedIn`, which production
  always sends, and it ADDS `status`, which the platform deliberately withholds
  from third-party iframes (civitai #2521) — so a block reading `status` passes
  every local run and gets `undefined` in production. All seven now post
  `{ id, username, signedIn }`.

  Also corrected: the `useBlockContext` JSDoc example rendered
  `viewer?.username ?? 'anon'` — an identity read on a `@deprecated` field
  standing in for a presence check.

  Two repo guards (not shipped in either package) hold the class rather than this
  instance: `tests/guards/civitai-pr-status-claims.test.mjs` fails on any source
  comment asserting a `civitai/civitai#NNNN` is open, unmerged or abandoned, and
  `tests/guards/starter-signin-gate.test.mjs` pins every starter harness's viewer
  key set against `createMockHost`'s `DEFAULT_VIEWER` (a relationship, so neither
  side can move alone) and requires every starter that reads `viewer` to gate
  through `isSignedIn` rather than open-code it.

### Patch Changes

- 56b62b4: oauth: guard the token response's `scope`, and wire `fallbackScope` up

  `shapeTokens` coerced `OAuthTokenResponse.scope` with `Number()` and used the
  result unchecked. Civitai's authorization server sends a decimal bitmask in a
  JSON string (`"scope": "114689"`), which coerces fine — but [RFC 6749
  §5.1](https://datatracker.ietf.org/doc/html/rfc6749#section-5.1) defines `scope`
  as a _space-delimited list_, and `Number('ai:write:budgeted user:read:self')` is
  `NaN`. `NaN & scope` is `0`, so `hasScope()` returned `false` for every scope
  and `scopesFromBitmask()` returned `[]` — a user who had just completed consent
  was told they granted nothing, with no error anywhere. Refs #326.

  A `scope` that is not a whole number in `[0, 2**31-1]` — `NaN`, `Infinity`, a
  fraction, a negative, a value wide enough to wrap under the signed 32-bit `|`,
  or one of the wrong _type_ entirely (`Number(['65537'])` is `65537` and
  `Number(true)` is `1`, i.e. a valid-looking but invented grant) — is now
  rejected. Rejected means **replaced by `fallbackScope` plus a `console.warn`
  naming the value received**, not thrown: on the token path an exception turns a
  degraded-but-working session into a hard login failure, and #326 explicitly
  left the choice open.

  The same predicate is applied to `fallbackScope` itself. It is typed `number`,
  which admits `NaN` — `fallbackScope: Number(stored.scope)` against an absent
  `stored.scope` is an easy way to pass one, and `??` does not catch it — so an
  unvalidated fallback would put the original `NaN` straight back into
  `tokens.scope`. An unusable `fallbackScope` is **discarded in favour of `0`**
  and warned about, on the absent-`scope` path too, which is otherwise silent.

  ### Absent and unreadable are not equally sound

  The two rejected-into-`fallbackScope` paths are documented separately because
  only one of them is safe by construction:

  - **Absent** `scope` — RFC 6749 §5.1/§6 make it optional _precisely when the
    grant matches the request_, so the requested scope **is** the granted scope.
    Silent, and correct.
  - **Present but unreadable** `scope` — no such guarantee. The server is saying
    something about the grant that this SDK cannot read, and it may be a
    _reduced_ grant, so falling back to the requested scope can **over-state**
    what the user actually granted. Every starter renders
    `scopesFromBitmask(tokens.scope)` to the user as "Granted scopes", so the
    over-statement is user-visible. #326 weighed this against `0` and against
    throwing and chose fallback ("more honest than 0"); that stands, and the
    `console.warn` is what keeps the trade visible rather than silent.

  ### `fallbackScope` is now reachable, and the starters pass it

  `shapeTokens` has always taken a `fallbackScope` parameter that neither call
  site passed — dead since the initial commit. It is now an optional
  `fallbackScope` on `ExchangeCodeOpts` / `RefreshTokenOpts`, and all four
  starters pass it: the requested scope from the sealed OAuth-state cookie on
  exchange, the previously granted `tokens.scope` on refresh.

  This matters most on refresh. RFC 6749 §6 lets a server omit `scope` when the
  refreshed grant is unchanged, and every starter replaces the whole token blob
  (`{ ...session, tokens: fresh }`), so that omission would be _persisted_ as
  `0` and lock the user out of features their token still grants. The default
  with no `fallbackScope` is unchanged (`0`).

  `patch`, not `minor`: the only surface change is a new optional
  `fallbackScope?: number` on the exported `ExchangeCodeOpts` /
  `RefreshTokenOpts` (it does appear in the emitted `.d.ts`). Nothing is removed,
  nothing existing changes type, no call that resolved before rejects now, and
  the package is pre-1.0. Both failure shapes are **latent** rather than live:
  Civitai's documented success response carries `scope` for both the
  authorization-code and refresh grants. They are reachable against a custom
  `baseUrl` (self-hosted or mock auth hub), and become live the day the server is
  made RFC-conformant.

## 0.46.0

### Minor Changes

- b3e4f35: **BREAKING (`minor` because this package is 0.x):** the orchestrator's
  `WorkflowStatus` type is renamed to `OrchestratorWorkflowStatus`.

  ```diff
  -import type { WorkflowStatus } from '@civitai/app-sdk';
  +import type { OrchestratorWorkflowStatus } from '@civitai/app-sdk';

  -import type { WorkflowStatus } from '@civitai/app-sdk/orchestrator';
  +import type { OrchestratorWorkflowStatus } from '@civitai/app-sdk/orchestrator';
  ```

  **Nothing else changes.** Same union, same members, still open-ended
  (`| (string & {})`). `WorkflowSnapshot.status` carries the renamed type. No
  runtime bytes move — this is a type-only rename.

  **`@civitai/app-sdk/blocks`'s `WorkflowStatus` keeps its name and is
  untouched.** That is the block-side hook lifecycle
  (`'idle' | 'estimating' | 'submitting' | …`), a different union with 27 call
  sites across the starters and the fleet apps. If your import is from
  `/blocks`, change nothing.

  **Why now.** Two unrelated unions shared one bare name, and the orchestrator
  one sat on the _default_ import surface because `src/index.ts` re-exports
  `./orchestrator/index.js` wholesale. Both widen to `string`, so the compiler
  could never flag a mix-up — the failure mode was a silently wrong annotation,
  not a build error.

  **Zero-consumer measurement.** A sweep of every `.ts` / `.tsx` / `.svelte` /
  `.js` / `.md` / `.json` file in this repository (excluding `node_modules`,
  `dist`, and changelogs) finds **seven** `WorkflowStatus` references. Two are
  the orchestrator declaration and its single internal use in
  `WorkflowSnapshot`; the other five are all the `/blocks` flavour
  (`src/blocks/types.ts`, `src/blocks/index.ts`, `useBuzzWorkflow.ts` ×3, and a
  README types list). **No consumer imports the orchestrator flavour by name**,
  so the rename needs no codemod here. That measurement covers this repository
  only — it cannot speak for npm consumers outside it, which is exactly why the
  rename is taken now, before external adoption, rather than later.

### Patch Changes

- d4f9da9: cookies: memoize the scrypt key and reject keyless-rejectable cookies before the KDF

  `scryptSync` is a deliberately expensive KDF — Node's defaults (N=16384, r=8)
  cost roughly 16MB and tens of milliseconds per call. `sealCookie` and
  `unsealCookie` each ran it on **every** call, for a constant salt and a
  long-lived secret whose derived key never changes.

  Two changes:

  - **Memoized.** `getKey` now caches the derived key in a `Map` keyed on the
    secret, so a server with one `SESSION_SECRET` derives once per process
    instead of once per request. Keying on the secret is load-bearing: a single
    global slot would hand secret B the key derived for secret A and silently
    make `unsealCookie` accept a cookie sealed under a different secret.

  - **Reordered.** `unsealCookie` now rejects a zero-byte ciphertext before
    touching `getKey`. `Buffer.from(x, 'hex')` decodes leniently — it stops at
    the first non-hex character — so a cookie of the shape
    `<24 hex chars>:<32 hex chars>:zz` passed every existing format check and
    bought an scrypt run. The sealed value comes from a cookie, i.e. from an
    unauthenticated client, so that was a free CPU/memory amplification lever.
    A zero-byte ciphertext was never unsealable anyway: `sealCookie('')` emits an
    empty ciphertext field, which the existing `!ctHex` guard already rejects.

  No API change. Behaviour for every well-formed cookie is identical.

## 0.45.0

### Minor Changes

- e3a5374: Count validator rejections — the one App Blocks bridge silence the host cannot see.

  Four of the bridge's drop paths are host-side and counted since civitai#4946 (`civitai_app_block_bridge_messages_total` over `{handled, no_handler, rate_limited, deduped, no_token}`). This adds the SDK-side one: an inbound reply that fails `internal/validate.ts` is dropped with nothing but a `console.warn`, the block's pending request never settles, and the UI hangs to its request timeout with no network call and no host-visible error. The host cannot see it — the check runs in the iframe _after_ the host has already replied, so from the host's side the exchange reads `handled`.

  ⚠️ **"the fifth and final silence" would be an overstatement, so this does not claim it.** `IframeTransport.handleMessage` still drops silently, uncounted, in at least three more places: an origin mismatch and a non-object/non-string-`type` body both bare-`return` before any validator runs, and a WELL-FORMED reply whose `requestId` matches no pending entry — or matches one awaiting a different `responseType` — falls off the end of the function and hangs the request identically. This closes the one path card 625 names and the one that caused the 2026-09-18 incident; it is not an enumeration of the class.

  **It is the drop path with a confirmed production incident.** On 2026-09-18 `custom-generators` served _"Couldn't load your kept images just now."_ from relist until a human found it by hand: since civitai#4895 a viewer's own unrated image returns `visible + ratingPending` with no `nsfwLevel`, `isValidGatedImage` still required the level, `isValidImagesResult` failed the whole reply on one entry, and `GET_IMAGES_BY_IDS` hung to its 30s timeout — while `civitai_app_block_renders_total` read `result=ok, error_class=none` throughout, because that metric fires once per mount and is blind to anything after ready. (The validator itself was fixed in #307; this is the instrumentation that would have surfaced it in a scrape interval instead of 15 days.)

  **`@civitai/app-sdk`**

  - New fire-and-forget block→host message `BLOCK_MESSAGE_REJECTED`, payload `{ type }`. No `requestId`: it reports a drop that already happened, so there is nothing to correlate and nothing to reply to.
  - New `BLOCK_TO_PARENT_MESSAGE_TYPES`, `OTHER_MESSAGE_TYPE_LABEL` and `boundBlockToParentMessageType` — the runtime mirror of the `BlockToParentMessage` union plus its clamp, held to the union in both directions by a bidirectional `Exclude` gate in `messages.ts` and by a runtime test that re-derives the union from that file's own source.

  **`@civitai/blocks-react`**

  - `IframeTransport` posts `BLOCK_MESSAGE_REJECTED` at the drop site, naming the block→host request left hanging (`'other'` for a rejected host push, which hangs nothing). The `console.warn` stays and now names the TOP-LEVEL validator that rejected plus the request that will hang — not the nested helper, which no validator reports at runtime and which therefore remains unavailable from any surface.
  - **No emit budget, and no undercount.** Magnitude on this path is unbounded exactly as it already is for `no_handler` and `deduped`: the host consumes the report in its shared dispatcher ABOVE the 30 msg/sec limiter, so a report burns none of the budget `BLOCK_ERROR` needs, and the host's own `BRIDGE_MESSAGE_COUNT_MAX` plus the beacon's coalescing are what bound a flood. A cap here would have made a flood read _small_, which is the one shape of wrongness `bridgeLabels.ts` explicitly rejects.
  - Nothing is reported before `BLOCK_INIT`: with no `parentOrigin` a report could only be queued, and the host's ~400ms init retry makes that queue a producer with no consumer. The gap is already covered by `civitai_app_block_renders_total{result="timeout"}`.

  **`type` is the REQUEST type, not the rejected reply's,** and that is load-bearing rather than a preference: the host bounds its `type` label against the code-owned block→host inventory, which contains no `*_RESULT` key (measured: 0 of 46), so reporting `IMAGES_RESULT` would clamp to `'other'` server-side and collapse every rejection in the protocol onto one label.

  **Why `minor` for both.** Additive on the wire and in the type surface: a host that does not handle the new message records one `no_handler` and, because the payload carries no `requestId`, sends no NACK. Nothing that compiled before stops compiling. Consuming the count requires the mirrored civitai change (a sixth `outcome` value `validator_rejected`, the new type in `hostHandlerParity.ts`'s `INVENTORY`, and the dispatcher branch): civitai/civitai#4977.

  ⚠️ **There is NO publish-ordering hazard, and an earlier revision of this changeset claimed one.** It said the civitai change "must land before this publishes", because that repo's compile-time gate asserts every _published_ SDK block→host type is an `INVENTORY` key. The gate is real and one-directional as described, but it reads the **installed** package — and civitai pins `@civitai/app-sdk` at `^0.14.0`, lockfile-resolved to `0.14.0`, while npm latest is already `0.44.0`. Its `INVENTORY` therefore runs **24** keys ahead of what it compiles against — 46 keys on civitai `main` against the 22 members the installed 0.14.0 union declares. (Two earlier revisions got this wrong in different ways: "~22" was the union SIZE rather than the gap, and "25 / 47 keys" used the count from _this_ PR's array, which is 47 only because this change adds one — civitai `main` has 46 and does not yet carry `BLOCK_MESSAGE_REJECTED`.), and publishing cannot redden its `main`; only a dependency bump inside that repo can. Either order is safe. Verified against `package.json` and `pnpm-lock.yaml`, not inferred.

## 0.44.0

### Minor Changes

- 44a79dc: Catalog sync: the orchestrator spec accepts 4 entries the SDK catalogs did not list.

  - `WORKFLOW_STEP_TYPES`: `imageScanning` — one scan over a single image returning every moderation signal at once (`nsfwLevel`, AI-generated and anime recognition, WD tags, human detection, joint age classification, `csam`). Filed under _Classification / tagging / moderation_; prefer it to chaining `wdTagging` + `ageClassification` + `xGuardModeration`.
  - `WORKFLOW_STEP_TYPES`: `preprocessVideo` — the video-side counterpart of `preprocessImage`: a ControlNet-style preprocessor (`canny`, `hed`, `mlsd`, `dwpose`, `depth-anything-v2`) over a source video, with `resolution` targeting the shorter edge. Filed under _Video gen_.
  - `WORKFLOW_STEP_TYPES`: `yuE2` — song generation from a `style` description plus `lyrics`, with optional ABC score planning (`mode`: `full` / `melody` / `off`). The third music engine alongside `aceStepAudio` and `miniMaxMusic3`. Filed under _Audio_.
  - `IMAGE_GEN_ENGINES`: `flux1-pro` — the FLUX.1 Pro family, `model` selecting `pro` or `ultra`.

  `WORKFLOW_STEP_TYPES` / `IMAGE_GEN_ENGINES` are hand-maintained mirrors of the `discriminator.mapping`s in `https://orchestration.civitai.com/openapi/v2-consumers.json`, which moves per orchestrator build — so they drift without anyone touching this repo. Read on 2026-09-19.

  **Why `minor`.** `WorkflowStepType` is `keyof typeof WORKFLOW_STEP_TYPES`, so this widens an exported union. Purely additive: nothing that compiled before stops compiling, and there is no runtime behaviour change.

  The mechanical half was written by `scripts/sync-orchestrator-catalogs.mjs`; the three placeholder descriptions it left (`imageScanning`, `preprocessVideo`, `flux1-pro`) have been written by hand from each step's `<Name>Input` / `<Name>Output` schemas, and every entry moved out of the auto-added block into its semantic section. `pnpm check:catalogs` is green: 50 step types and 14 imageGen engines, both matching the live mappings, no placeholders left. Watched red first on the pre-edit tree, where it named all three.

## 0.43.0

### Minor Changes

- 583e8ba: `WorkflowBody` gains the pass-through arm of `kind: 'step'` — `WorkflowBodyPassThroughStep`.

  The host shipped a second arm on the `kind: 'step'` wire member (`blockPassThroughStepBodySchema`): a body that OMITS `step`, names an orchestrator `$type` directly, and has the host forward `input` unmodified. The SDK did not type it, and **the SDK was the only thing stopping a block from authoring that body** — `@civitai/blocks-react`'s transport validator is inbound-only, so nothing validates an outbound body at runtime. A block author who wanted to reach an unregistered orchestrator step had to cast away `WorkflowBody`, which is exactly the shape that goes stale silently.

  **The type.** A fourth union member, `WorkflowBodyPassThroughStep`:

  ```ts
  {
    kind: 'step';
    step?: undefined;            // the ARM DISCRIMINATOR — omit the key
    $type: string;               // orchestrator step type, 1…64 chars
    input: Record<string, unknown>;   // forwarded UNMODIFIED, ≤256 KB serialized
    maxBuzz: number;             // integer 1…250, and ALSO the step timeout in seconds
  }
  ```

  `step` is typed `step?: undefined` rather than omitted, so omitting it satisfies the type while setting it is a compile error. The wire body carries no `step` key at all — JSON cannot express `undefined`, and the host's own fixture omits it. (The host spells the arm `step: z.undefined()` because zod's discriminated union needs a definite discriminator value per option; that is a schema-construction detail, not a payload one. Confirmed against production: a `blocks.submitWorkflow` with `{"kind":"step","$type":"imageBackgroundRemoval","input":{…},"maxBuzz":10}` and no `step` key was accepted and billed.)

  **ADDITIVE, hence `minor`.** `WorkflowBodyStep` is untouched — every deployed block and every published SDK body still satisfies the union and still behaves identically. Consumers that `switch` exhaustively over `kind` are unaffected too, since the new member shares `kind: 'step'`. What DOES change for a consumer is that `kind === 'step'` no longer narrows to one object type: `step` reads as `string | undefined` there, and `params` is not reachable until you narrow again with `'$type' in body`.

  **Two docstrings were wrong the moment this arm existed, and are corrected here.** `WorkflowBodyStep`'s docblock and its `step` field both claimed, unqualified, that _"an unregistered id is rejected fail-closed at the schema, before any translator, any spend reservation, or any orchestrator call."_ That is true of the REGISTRY arm only — on the pass-through arm an id the registry has never heard of is the supported case. Both sentences are now scoped to the registry arm and cross-reference the new member.

  **What the pass-through arm gives up, documented on the type** so it reads as a decision rather than an oversight: no per-step `.strict()` param schema (`input` is opaque, and the orchestrator's own validation runs after the spend reservation), no moderation posture or prompt audit (moderation moved to the publish boundary), no `urn:air:` resource scan, and no `billingMode`/price invariant. What still bounds it is a denylist of platform-internal `$type`s (scanners, moderation classifiers, hashing/model ingestion, web egress — refused by the host router before any spend), the `$type` and `input` size caps, and `maxBuzz`, which the host stamps as `stepTimeoutSeconds` so the ceiling is physically enforced rather than asserted.

  `@civitai/blocks-react` is deliberately NOT bumped: it does not re-export the `WorkflowBody*` types, and its only change here is a doc comment in `mockHost.ts` whose account-preference claim enumerated the host schemas by name.

## 0.42.0

### Minor Changes

- 4d5a27c: `BlockGatedImage`: an image nothing has rated yet is no longer reported as a maturity claim.

  `GET_IMAGES_BY_IDS` returned a two-member union, and `hidden` carried six different meanings — including _"the scan has not run yet"_. A block holding `{ status: 'hidden' }` could not tell "a rating exists and it is not for you" from "nothing has been decided", so it guessed, and it guessed maturity: a user generated images in a full-page block, published them into the shared grid, and the grid rendered their own lighthouse as **"Hidden — rated mature"**. A full page reload showed it normally, because by then the scan had finished. Nothing had rated it.

  **The type change.** `nsfwLevel` and `contentRating` are now OPTIONAL on a `visible` entry, and a new `ratingPending?: true` marks the case they are absent for. The host returns that shape for the image's OWN AUTHOR only: the url, and no rating claim. 🔴 **A missing `nsfwLevel` is not "rated G".** Branch on `ratingPending` and render a "still processing" affordance; substituting a default rating is the bug this exists to stop. Breaking for any block that dereferenced those fields on a `visible` entry — `minor` because these packages are 0.x.

  **`status` is still exactly `'visible' | 'hidden'`, and the host deliberately will not tell you why something is hidden.** The server's per-row verdict does distinguish "unrated" from "above your ceiling", and it consumes that distinction on the author's path alone. Reporting it for someone ELSE's image would turn every remaining `hidden` cell into a positive assertion that a rating exists and is above your ceiling — letting a SFW viewer of a shared grid enumerate which cells are mature-or-flagged rather than merely unscanned. There is no third status and no way to ask.

  🔴 **`@civitai/blocks-react`'s transport validator is the load-bearing half of this release, not a follow-on.** `isValidGatedImage` REQUIRED `nsfwLevel` + `contentRating` on every `visible` entry, so the host's new owner projection failed the shape check and `isValidImagesResult` **dropped the whole reply** — every image in the batch, not just the pending one — leaving `getImages()` unresolved until the transport timeout. A block would hang rather than render. That is strictly worse than the bug the host change fixes, so shipping the host change without this one is not an option. Reproduced as a mutation: reverting `validate.ts` alone turns the new mock-host seam test into a 5-second timeout.

  The validator now accepts the pending shape and enforces that the two `visible` shapes are MUTUALLY EXCLUSIVE — a `ratingPending` entry that also claims a rating is rejected (a host asserting a rating it just said does not exist), and so is a `visible` entry with neither a rating nor the marker (a host that dropped the field, leaving a block unable to tell "unrated" from "missing"). Presence is tested with `in`, not truthiness, because `nsfwLevel` is a bitmask whose unrated value is `0`; there is a positive control for that.

  **`createMockHost`'s default gated projection now emits all three shapes**, including the author's own not-yet-rated entry. The previous default only ever produced rated `visible` cells, which is precisely the fidelity gap that teaches a block author to read `nsfwLevel` unconditionally, test green locally, and break in production. A new test in `mockHost.test.tsx` drives the real hook against the real mock and asserts the reply survives the real validator — a seam neither file's own tests could see, since `mockHost.test.tsx` never drove this bridge and `useGatedImages.test.tsx` only ever fed the validator hand-written fixtures.

  Co-requisite of civitai/civitai#4895, which vendors this exact declaration in `src/server/services/blocks/blockGatedImageSdkParity.ts` and fails its typecheck when the two disagree — so this type and that file now have to move together.

## 0.41.0

### Minor Changes

- c90ae5a: Typed orchestrator step shapes via a new type-only subpath `@civitai/app-sdk/orchestrator/steps`.

  `WORKFLOW_STEP_TYPES` told you which `$type`s exist; the body builders took `input: unknown`. This adds the other half — the real per-step input shapes, keyed by wire `$type` over the orchestrator's own generated client (`@civitai/client`) so they track the OpenAPI spec by codegen instead of by hand.

  New exports (all types): `WorkflowStepTemplates` (`$type` → template, all 47), `WorkflowStepTemplateFor<T>`, `WorkflowStepInputFor<T>`, `AnyWorkflowStepTemplate` (discriminated union — `@civitai/client`'s base `WorkflowStepTemplate` has `$type` as a bare `string` and narrows nothing), `TypedWorkflowTemplate` (submit envelope with `steps` narrowed). The generated `*StepTemplate` and `*Input` names are deliberately not re-exported individually: using this subpath requires `@civitai/client` installed anyway, so import a name straight from there — and `WorkflowStepTemplateFor<T>` / `WorkflowStepInputFor<T>` take the wire `$type` you already have rather than the generated name you would have to look up.

  MODULE AUGMENTATION IS NOT SUPPORTED on these exports. They are type aliases, not interfaces, so `declare module '@civitai/app-sdk/orchestrator/steps' { interface WorkflowStepTemplates { … } }` fails with `TS2300: Duplicate identifier 'WorkflowStepTemplates'` rather than adding a row. If you need a `$type` this package does not type yet, declare the step shape locally, or open an issue once a republished `@civitai/client` carries it.

  TYPE-ONLY, ZERO RUNTIME. Every import and export is `type`; the built `dist/orchestrator/steps.js` is `export {};` and bundles to 0 bytes. The `.` and `./orchestrator` entry points are byte-identical before and after (12,986 and 6,438 bytes minified). Enforced by `test/orchestrator/steps-type-only.test.ts`, which compiles the module and asserts the EMITTED JavaScript carries no `@civitai/client` import — with positive controls, because a source-level "is it spelled `import type`" check is walkable by `import { type A, B }`.

  `@civitai/client` is an OPTIONAL PEER, not a dependency: `dependencies` stays empty, so an app that never imports this subpath installs nothing new. Install it only if you do:

  ```sh
  pnpm add -D @civitai/client@beta
  ```

  Use the `beta` tag. `@civitai/client`'s npm `latest` is `0.1.1-beta.0` while the version the orchestrator is generated against ships under `beta` (`0.2.0-beta.98`, matching what civitai/civitai resolves). A plain `pnpm add @civitai/client` silently installs ~97 betas behind, missing most step types; the peer range `^0.2.0-beta.98` excludes 0.1.x by construction.

  🔴 A COMPILE-TIME GUARD FOR THE PEER NOT RESOLVING. The unresolved import is in the shipped `steps.d.ts`, so `skipLibCheck: true` — the TypeScript-app default, and what every starter here sets — suppresses its `TS2307`, and the exports degrade to an error type that behaves like `any`: code compiles and nothing is checked. Measured on a consumer with the peer uninstalled, against the subpath as it stood before the guard: a deliberately wrong `$type` produced no diagnostic at all, while a planted type error in the same project did report.

  `keyof` over that error type is `string | number | symbol` rather than `any`, so `string extends keyof <template>` distinguishes the two states: `false` for every generated template (none of the 47 carries a string index signature — enumerated, both directions checked) and `true` for the error type. All five exports now collapse to a message type when it fires, so you get a `TS2322` in YOUR file naming `pnpm add -D @civitai/client@beta` instead of silence. Peer installed, the consumer's diagnostics are the same character for character as the pre-guard build's. `test/orchestrator/steps-peer-guard.test.ts` compiles a consumer against the emitted declarations with the peer resolvable and unresolvable — and reads the module's export list through the TypeScript API, failing if any export has no consumer file asserted to report, so a new export cannot arrive unguarded.

  🔴 USE `"moduleResolution": "Bundler"` FOR THIS SUBPATH. `@civitai/client@0.2.0-beta.98` is published with `"type": "module"`, no `exports` map, and extensionless relative re-exports, which Node's ESM resolution does not resolve — so under `NodeNext`/`Node16` the peer degrades to the same error type even when correctly installed (measured: before the guard, only the planted control reported). The guard names this case in its message, and a third test arm pins it, with the same directory compiled under `Bundler` as its control. Every starter here, and this package itself, use `Bundler`.

  THIS IS TYPE SURFACE, NOT PERMISSION SURFACE. Nothing here changes what can be submitted. App Blocks post a `WorkflowBody` to the host, which validates server-side against its own schema — that contract (`@civitai/app-sdk/blocks`) is untouched. Standalone apps submit with the user's OAuth token and the orchestrator applies its own authorization; a body that compiles can still be rejected. Several of the 47 exist to serve Civitai's own pipelines; they're in the consumer spec so they're typed, not as an invitation. (`WORKFLOW_STEP_TYPES` marks only two of its 47 entries as platform internals — the map covers all 47 because a `$type`-keyed lookup has to be total to be sound, not because the catalog flags the internals.)

  One deliberate divergence from the generated types: `currencies` is optional on `TypedWorkflowTemplate` where the spec marks it required. This package's own body builders have never emitted it, every starter submits through them, and civitai's orchestrator services pass it as `undefined`; requiring it would produce a type that contradicts working code. The spec describes the field as a limit on which currencies may pay for a workflow — that is what it does when present; what the orchestrator does when it is omitted is not verified. Pass it explicitly to scope payment. Pinned both ways in the type test, and reasoned from the spec and call sites rather than from a live submit.

  Also: corrected the README's stale "44 in total" step-type count to 47, and registered the new subpath with the README-snippet typecheck gate.

## 0.40.0

### Minor Changes

- 47c57df: Add the `posts:write:self` block scope and the `CREATE_POST_FROM_APP` /
  `CREATE_POST_RESULT` message pair — the App Blocks → Post bridge.

  `posts:write:self` lets a block ask the host to publish a **real, published Post
  on the viewer's profile** from the app's own outputs. It is **sensitive** and
  **consent-gated**: a manifest declaring it must carry a `scopeJustifications`
  entry or the server rejects it at submit, and the viewer is prompted to grant it.

  The vendored canonical schema is re-vendored byte-identical to the live
  `https://civitai.com/schemas/app-block/v1.json`, which now carries 13 scopes.

  New exported types: `BlockPostSource`, `BlockCreatePostRequest`,
  `BlockCreatePostResult`, `BlockCreatePostHostError`.

  Note for the `CREATE_POST_RESULT` reply: `error` is a **union of the host's
  closed refusal codes and arbitrary server text**. Test for a code by equality
  against `BlockCreatePostHostError`; never assume the string is one of them.

## 0.39.0

### Minor Changes

- 17d3e45: Surface the viewer's own browsing level to blocks as `effectiveBrowsingLevel`.

  `BLOCK_INIT`'s `maxBrowsingLevel` is a property of the DOMAIN — every viewer on
  `civitai.red` receives the same maximally-wide ceiling, including one whose own
  NSFW setting is off — so it cannot answer "may I show THIS viewer mature
  content". The host now also projects `effectiveBrowsingLevel`: that ceiling
  intersected with the viewer's own browsing level.

  - `BlockInitPayload.effectiveBrowsingLevel` (optional, additive) + a validator
    shape check that rejects non-finite and NEGATIVE values.
  - `effectiveBrowsingCeiling(maxBrowsingLevel, effectiveBrowsingLevel)` exported
    from `@civitai/app-sdk/blocks` — resolves the pair, and can only ever narrow.
  - `useDomainMaturity()` now returns `effectiveBrowsingLevel`, and `isSfw` /
    `isLevelAllowed` (and therefore `<SfwGate>`) gate on it. A red-domain viewer
    who turned NSFW off now closes the gate.
  - `createMockHost({ viewerBrowsingLevel })` drives the new field, clamped to the
    resolved ceiling exactly as the real host clamps it.

  Upgrading is safe: against a host that does not send the field the gates read
  exactly what they read before, and against one that does the ceiling is an
  intersection — so an existing caller can only ever end up with the same or a
  NARROWER permission, never a wider one. The viewer's raw level is deliberately
  never sent (on `blue` it is wider than the domain permits).

  Requires the platform side to ship first; until it does the field is simply
  absent and every consumer falls back to `maxBrowsingLevel`.

## 0.38.0

### Minor Changes

- dde2677: Add the collection-follow host bridge (`SET_COLLECTION_FOLLOW` → `COLLECTION_FOLLOW_RESULT`), the `useCollectionFollow()` hook, and two shared `/ui` controls: `FollowButton` and `TipButton`.

  The host half already merged in `civitai/civitai#4666` (handlers in both real hosts plus the `hostHandlerParity` inventory entry, which explicitly permits a forward-looking entry ahead of the published SDK union). This is the SDK half that energises it: until it publishes, the bridge is inert.

  ## What the bridge is, and why it is a TIGHTENING

  A block could already follow a collection over HTTP — `POST /api/v1/blocks/collections/[id]/follow`, gated on the block scope `collections:write:self`. That endpoint stays live and is untouched.

  🔴 **The scope was never a consent step.** `collections:write:self` is listed in `CONSENT_EXEMPT_SCOPES` server-side (_"server visibility/ownership is the gate, not a per-scope consent prompt"_), `partitionByConsent` puts it straight into `signable`, and no grant row is ever recorded. So on HTTP a block that merely _declared_ the scope could follow arbitrary collections for the viewer with **zero prompts**, at install time or ever. The bridge converts a zero-prompt path into a **one-prompt-per-action** path.

  What it costs, precisely, is the manifest `scopes` declaration — the ex-ante reviewability signal a moderator reads before install and a viewer inspects afterwards. An app on the bridge declares no write scope, so its permissions panel can read empty while it writes to the viewer's collections. The real trade is **"reviewable before install" → "consented at the moment of action"**, and it is worth stating plainly rather than as a security win.

  The replacement gate is the platform's other consent idiom (the same one `PUBLISH_GENERATION_OUTPUTS` uses): a **host-chrome confirm**, which a sandboxed cross-origin block can neither fake nor restyle. It names the collection **the host itself resolved from `collectionId`** — there is deliberately no `name` field on the wire, because a block-supplied one would let a card reading "Follow ⭐ Cute Cats" post a different id with the host's own chrome vouching for it.

  ## `useCollectionFollow()`

  `{ setFollow, pending, error }`. No block scope and no token on the wire: the host calls the session-authed `collection.follow` / `collection.unfollow` procedures, whose handlers pass `ctx.user.id` as both actor and target, so `collectionId` is the only thing a block influences.

  🔴 **`SET_COLLECTION_FOLLOW` is bucketed `'human'`, not `'protocol'`**, so it carries the 10-minute consent bound rather than the ~30s default. The wrong bucket here is not merely slow — the request would reject **while the dialog is still open**, so a viewer who then clicked Follow would get a followed collection and a block showing a failure, with nothing to reconcile them. That is `civitai/civitai#4158`'s shape in the follow axis. The `satisfies Record<BlockToParentMessageType, …>` totality gate in `internal/requestTimeouts.ts` forced the decision at `tsc` time; the behavioural half of `humanGatedRequestTimeouts.test.tsx` drives it past 120s and settles it on a late reply.

  🔴 **The error channel is NOT a discriminated enum**, unlike `WILDCARD_PACK_RESULT`'s. It carries either one of six closed host refusal codes OR a free-text server message the host forwards verbatim (`err.message` from the collection service — e.g. a `FORBIDDEN` on a private collection). Three consequences, all load-bearing:

  - The transport validator gates `error` on **shape only**. A membership check would drop every server failure, and a dropped reply on a REQUEST-style message hangs the block to its 10-minute bound — turning a legible "you may not follow that" into a wedged button.
  - "Is this a code?" is therefore a runtime **membership** question, exported as `isCollectionFollowErrorCode` / `COLLECTION_FOLLOW_ERROR_CODES`. A `switch` over the union type would silently treat prose as unmatched while a typo'd literal compiled fine, and a `.includes()` implementation would misclassify _"the request was declined by the server"_ as the `declined` code.
  - `CollectionFollowError.code === undefined` is **not on its own** a server message worth showing — a transport timeout lands there too, with an SDK-internal `.message`. Check `.timedOut` first; `code === undefined && !timedOut` is the renderable branch. (This bullet asserted the opposite until an audit caught it — the correction is below.)

  Two codes are not failures to render, and they are the reason this is a shared hook rather than eleven hand-rolled ones:

  - **`declined`** — the viewer dismissed the confirm, so **no write occurred**. It is trustworthy in the direction that matters: the host takes its consent latch synchronously before the write, so it can never be reported for a follow that landed. Surfaced as `err.declined`.
  - **`sign-in-required`** — no session, so the viewer's next step is signing in, not retrying. Surfaced as `err.signInRequired`.

  🔴 **`collection-unavailable` deliberately means four different things** — does not exist, not visible to this viewer, the lookup failed, _and_ the block exhausted its per-instance budget of 20 distinct collection ids. A distinct "not found" would let a block enumerate private collection ids by asking the host to name them; a distinct "rate limited" would hand back exactly the bit the cap withholds. Do not branch on it for anything but "we cannot act on this id".

  `error: ''` is a valid reply and is mapped to a code rather than thrown as a blank message — `||`, not `??`, and the opposite choice from `useWildcardPack` for the opposite reason.

  ## `FollowButton`

  `collectionId` + `followed` (+ `onChange`, `collectionName`, `disabled`, `size`, `variant`). Flips optimistically, adopts the **host's echo** rather than its own guess, and reverts on failure. `declined` reverts **silently**; `sign-in-required` routes into `REQUEST_SIGN_IN`; everything else reverts with a `role="alert"` note — `aria-pressed` reverting is indistinguishable from never having pressed, so without the alert a screen-reader user is told nothing at all about the failure.

  The `followed` prop stays the source of truth. While a write settles the control asserts its own value, and on success it **holds the echo until `followed` agrees**, so it never blinks back to a stale server value while the parent catches up — including when `onChange` is omitted entirely.

  ## `TipButton`

  `toUserId` + `amount` + `noun` (+ `entityType`/`entityId`, `tipped`, `remaining`, `disabledReason`, `onTipped`).

  🔴 **Its confirm is the component's, NOT host chrome** — say that rather than implying platform mediation. `useTip` posts to the block-token-gated tip endpoint directly, so unlike the follow bridge nothing outside the iframe asks the viewer anything and a one-press money spend is reachable by construction. The two-step handshake is the only thing between a stray tap and a transfer.

  🔴 **It mints one idempotency key per logical tip and reuses it on retry.** This is the property a hand-rolled tip button most reliably misses: `useTip` mints a _fresh_ key per call when none is passed, so retrying after a response that was merely **lost** sends a second transfer — and from inside the block a lost response is indistinguishable from a rejection, which is exactly where the retry path lives. Changing the target or amount correctly mints a new key. The key is not rotated after a success, which is safe **only** because a settled control is terminal; a test pins that terminality, so making the settled state re-armable fails rather than silently double-charging.

  `remaining` is a **prop, not an internal `useTipAllowance()`** — this control is rendered per card, so fetching inside it would fan one screen out into N identical HTTP reads. Hold one allowance read in the view and pass it down.

  ## Dev hosts

  - `createMockHost` gains `collectionFollowError` (a code _or_ free text) and `collectionFollows` (seeded, mutable, merged by `setScenario`), and **mirrors the real host's payload gate** — a numeric-string id is refused as `invalid-request`, not coerced. Without that the mock would be more permissive than production and a block bug would work in `dev:mock` and fail live.
    🔴 What it structurally cannot prove: the consent dialog is host chrome, so the mock settles immediately where the real host waits on a click. Nothing exercises the _timing_ of a confirm — only the outcomes.
  - `createLiveHost` **refuses** with `collection-unavailable`, and the refusal is the point. That harness holds a block token and could call the legacy scoped HTTP endpoint — a path with no consent confirm — so routing to it would let dev prove out a flow production does not have, and a block would ship having never once handled `declined`. `sign-in-required` was rejected as the code because it would send a block into a `REQUEST_SIGN_IN` loop against a harness that has no sign-in.

  ## What an adversarial audit changed (round 1)

  The audit found **no 🔴 and five 🟡**, and four of the five were a CLAIM that was narrower or wider than the code under it — the same shape that made the host-side PR wrong. Recorded rather than quietly fixed:

  - 🔴 **`FollowButton` adopted a reply about the WRONG COLLECTION.** One mounted instance whose `collectionId` prop changed mid-flight (a rail showing "the currently selected collection", an unkeyed recycled row) adopted the OLD collection's reply as the new one's state and reported it through `onChange` — so the app recorded a follow the viewer never made, on an account-write control. Now correlated on the host's ECHOED `collectionId`, which `isValidCollectionFollowResult` already pinned to a positive integer _for exactly this_ and which no consumer read.
  - 🔴 **The guard that was supposed to cover it did not exist.** The control carried an attempt COUNTER whose comment claimed to close "a settle arriving after the parent moved `followed`" — but it was incremented only inside `toggle()`, so it could not observe the parent at all. **Deleting all three of its lines left the file's suite fully green**, which is how the false claim survived review. It is replaced by the correlation guard, which the suite pins: removing the correlation mechanism fails the cases named for it. 🔴 **No count is quoted here on purpose** — an earlier revision said "four", audit round 2 measured three and corrected it, and audit round 3 measured four again because round 2's _own_ new test had changed the answer. A number nothing asserts on drifts every time the tests move; the property is what is stable, so re-derive the count if you want it rather than reading it here.
  - 🔴 **`TipButton` could swallow a transfer that LANDED.** If the viewer cancelled, or the parent flipped `tipped`, while the POST was in flight, the success path was suppressed: `onTipped` never fired, so the allowance was never refetched and no `tipped` record was written — and the control could then re-arm over money that was already gone. Cancel resets this control's UI; it does not abort the POST. **A landed transfer is reported rather than swallowed**; only the FAILURE path respects supersession, because there nothing moved. _(This bullet said "unconditionally" and then "once per mount"; both were superseded — the shipped rule is once per idempotency KEY. See the round-2 and round-3 sections.)_ ⚠️ The previous revision had a test asserting the OPPOSITE (`onTipped` not called after a cancel) — it pinned the wrong proposition and has been rewritten.
  - **The idempotency key omitted `entityType`/`entityId`**, which are sent in the body and recorded on the transaction. Changing the entity after a failed attempt reused the key, so a deliberate tip to a DIFFERENT object was collapsed into the first. Under-charge rather than double-charge, but wrong.
  - **`.code === undefined` conflated a server message with a transport timeout**, and the README told blocks to render `.message` on that branch — which would put `IframeTransport: request … timed out after 600000ms` in front of a viewer. There is now a `timedOut` flag, set from a **typed** `RequestTimeoutError` rather than by matching the message wording. 🔴 It also does not mean no write occurred, and says so: the reply is what was lost, not necessarily the work.
  - **Two unvalidated numbers on the money control**: `amount={0}` rendered "Tip 0" and posted it, and `remaining={NaN}` made `amount > remaining` false — so an unusable allowance did not merely fail to block, it silently REMOVED the ceiling.
  - **The mock's `collectionFollows` option was write-only** — the reply echoes the request, as both real hosts do, so nothing could ever read the map. Seeding, mutating and merging it were no-ops; deleting it entirely left the whole suite green, and three claims about it (a JSDoc, a test name, a test comment) were false. **Removed rather than repaired**: there is no read op on this bridge for such a map to feed. A test now pins the stateless-echo property so re-adding one has to contend with a test rather than a comment.

  **Known and NOT fixed here**, so it is open rather than absent: the SDK's copy of the closed refusal-code set is pinned against a literal _in this repo_, so it cannot detect the host gaining a code (verified by hand today; the repo has a cross-repo drift-guard pattern this could adopt). And the two new `/ui` controls ship no `*.browser.test.tsx`, unlike `ReportButton` and `ResourceCard` — both compose already-covered primitives, so this is a convention gap.

  🔴 **Also surfaced, and it is a precondition this PR never stated:** the host half is on `civitai@main` but NOT on `origin/release`, and `release` is what builds production. So publishing this SDK is **not** the last gate — against today's production host a `FollowButton` press waits the full 10-minute human bound before failing. Nothing here adopts the controls, so nothing regresses; but "until this publishes, the bridge is inert" was only half the story.

  ## Audit round 2 — a regression the ROUND-1 FIX introduced

  The delta re-audit dispositioned all ten round-1 claims: seven fixed, three partial. The partials matter more than the count:

  - 🔴 **The round-1 fix made `onTipped` fire TWICE for one transfer.** "Report a landed transfer unconditionally" was right about the first POST and never considered the viewer retrying: Cancel does not abort POST #1, the retry sends POST #2 with the **same** idempotency key, the server collapses them into ONE transfer — and both promises resolve. Since `onTipped` is handed the amount precisely so a caller can decrement an allowance with it, that double-counts. The answer is **at most once**, held in a REF not in `done` (two promises resolving in one turn both read the same stale state). ⚠️ This round scoped it per MOUNT, which round 3 then found was wrong in the other direction — the shipped rule is once per KEY.
  - **The `amount` guard covered the ARMING path only.** The prompt stays mounted across a re-render, so a parent moving `amount` to `0` after the viewer armed the control left an enabled Send that posted it — and an amount switcher mid-handshake is a flow this component's own JSDoc contemplates. Re-checked at the spend.
  - **`!Number.isFinite(remaining)` swept together two OPPOSITE readings.** `NaN` is unusable and must block (every comparison against it is false, so it silently removed the ceiling); `Infinity` means the viewer has no limit, and blocking it refuses someone who is allowed everything. Now `Number.isNaN`.

  **Two guards were passing with no killing test**, both found by mutation rather than by reading:

  - The **echo half** of `FollowButton`'s correlation — mutating `stillOurs` to drop the id comparison left the _entire_ suite green, because the case named for it was killed by the sibling ref check. The echo half is the only defence against a host echoing an id it was not asked about.
  - `TipButton`'s **failure-supersession** guard — its test asserted only that the prompt was absent, which is true either way at that instant; a stale failure surfaces on the NEXT arm. The test now re-arms and reads the copy.

  Also corrected: the class JSDoc, the hook's `@example` and this file's own bullet each still instructed the behaviour the `timedOut` flag exists to prevent (an IDE surfaces the first on hover); a count here quoted a number of failing cases that turned out to depend on where you draw the guard's boundary (independent re-derivations got 2, 3 and 4), so it is gone rather than corrected; and `RequestTimeoutError` is now exported, since `sendTypedRequest` — which throws it — already was.

  🟢 **Stated, not fixed:** a `collectionId` round-trip (1 → 2 → 1) while a write for `1` is in flight discards the successful reply, so `onChange` never fires. That is the deliberate cost of releasing the in-flight marker on a prop change, and it is the mirror of the TipButton fix in the same PR — a landed write not reported. Reachable only from a control whose id oscillates during a consent dialog.

  ## Audit round 3 — the round-2 fix regressed the spend path, and inverted the money-report bug

  Round 2's own fixes produced two more, which is the third consecutive round where a fix round introduced the next finding.

  - 🔴 **The new spend-time gate read three of its four inputs through a STALE CLOSURE.** `confirm`'s dependency array listed `amount` but not `remaining`, `disabled` or `disabledReason`, so the gate decided a SPEND on frozen values — and there is no eslint in this repo to catch it. It failed in **both** directions: a parent topping up `remaining`, or clearing `disabled` (the "view still loading" usage this component's own JSDoc names), left Send **permanently refusing a perfectly good tip** with a message that is false about the amount; while the mirror cases the gate's comment claims to cover — the allowance dropping, a `disabledReason` appearing after arming — sailed straight through. 🔴 **It was consumer-dependent, which is why no test saw it:** an inline `onTipped={() => {}}` recreates the callback every render and hides it completely; a consumer doing the idiomatic `useCallback` gets the wedge. Every new case for it uses a **stable** `onTipped`.
  - 🔴 **"At most once per mount" was wrong in the OPPOSITE direction from the bug it fixed.** Cancel does not abort POST #1, so if the parent then moves the amount a **new** key is minted and the server does _not_ collapse the two — 150 Buzz moves while the app is told 50. Since `onTipped` is where a caller refetches the allowance and records its `tipped` flag, the second transfer left no record, re-creating the exact harm round 1 cited. Now scoped once per **key**.
  - **`Number.isNaN` does not coerce**, so the round-2 `!isFinite` → `isNaN` fix silently dropped the type check and let `remaining: 'abc'` through — removing the ceiling, the wrong direction, and precisely what the comment it replaced claimed could not happen. There are **three** cases here, not two: non-number and `NaN` block, `Infinity` does not.
  - Two comments the round-2 fix falsified are corrected in place rather than deleted: the JSDoc still said the success path "reports unconditionally", and the guard block still claimed `Number.isFinite` protected `remaining` from a non-number.

  ## Audit round 4 — clean on behaviour; the ladder stops here

  Round 4 independently re-derived every round-3 claim by mutation, **including a positive control the earlier rounds' framing lacked**: reverting the dependency array _and_ swapping the tests' stable `onTipped` for an inline lambda makes the suite pass again — proving the stale-closure bug is genuinely consumer-dependent and that the stable callback in those cases is load-bearing rather than decorative. It found **no behavioural defect in the shipped code**.

  What it did find was a comment asserting `"once per mount"` directly above the line that implements once per **key** — the class that regenerates the bug, since a maintainer reading it would collapse the `Set` back to a boolean and 31 of 32 cases would still pass. Fixed, and **the shape was swept rather than the site**: two further instances turned up in this file's own round-1 and round-2 sections, both stating a superseded answer in the present tense. They now say so.

  Also fixed while there: the spend gate emitted `"That amount cannot be sent."` for every refusal reason — false when the amount is fine and a real `disabledReason` is in hand, on a path round 3 had newly pinned. 🔴 **And the fix for that had its own defect, found by mutating it:** `disabledReason ?? …` renders a BLANK refusal for an empty-string reason, which still blocks (`blocked` tests `!== undefined`). `||`, not `??` — the same distinction as the error channel, three files apart.

  **🔴 THE LADDER STOPS HERE, AND WHY IT WOULD NOT STOP ON ITS OWN.** Round 4's remaining findings are prose, so every fix round rewrites prose and manufactures the next prose finding; and because these comments live in shipped source, the attribution gate ("two consecutive rounds changing zero payload lines") can never fire on them. The stated criterion: no 🔴 · no blast radius beyond "a comment contradicts its code" · and the recurring SHAPE swept at every site rather than only the reported one. A round 5 whose entire input is a reworded sentence has nothing behavioural to audit.

  **Left open, deliberately, so it is recorded rather than absent:** the changeset still quotes a count of killed mutants; the refusal-message change is pinned by three cases but not mutation-swept beyond the two directions above; and everything in "Not verified" below is unchanged.

  ## Verification

  Suite 1355 → 1441 unit + 73 browser, typecheck and build clean across all five packages, README snippet gate 45/45 (positive-controlled: a deliberate type error in the new snippet fails it).

  **44 mutants, 44 killed** (20 before the audits, then 11 / 6 / 4 / 3 on the fixes of rounds 1–4) — 🔴 one of round 4's SURVIVED first and was right to: it showed `??` blanking a refusal message, so the mutant's form was adopted, each by the test whose name states the property, none via an import failure, with a positive control proving the harness can go red: the timeout bucket, the hook's own `timeoutMs` opt-out (the reachability check — the ledger pin alone would pass for a request never wired), `??`-for-`||`, both refusal flags, a `.includes()` code check, an enum-only validator, the id-sign check, an unmapped `payloadValidatorFor` case, the echo-vs-guess adoption, the silent-decline branch, the sign-in routing, the optimistic flip, the allowance boundary (`>` vs `>=`), the idempotency key's amount component, a one-click tip, the mock's payload gate, a live host fabricating success, and dropping the message from the SDK union.

  **Not verified, and not claimed:** no end-to-end run against a real host. The blocks in this repo cannot reach one, and `civitai#4666`'s own browser tier mocks `trpc.useUtils()`, so no real `collection.getById` response has ever been observed on either side of this bridge. Failure modes degrade to refusals by construction, so the failure direction is safe, but the happy path's rendered content is unproven against production.

  ## Pairing

  `@civitai/blocks-react@0.48` needs `@civitai/app-sdk@>=0.38` — the hook imports `BlockCollectionFollowErrorCode` / `BlockCollectionFollowResult` from it. 🔴 The `peerDependencies` floor is deliberately NOT tightened: #206 widened it to `>=0.29.0 <1.0.0` precisely so an SDK minor stops forcing a major on consumers, and reversing that here would be a worse trade than the warning it buys. The consequence, stated rather than hidden: **npm will not warn about an under-paired install** — it fails at `tsc` with `Cannot find name 'BlockCollectionFollowErrorCode'`. The compat table in the README carries the pairing.

  Adopting these in the first-party blocks is deliberately not part of this change — each needs the published version first.

## 0.37.0

### Minor Changes

- 882a5a5: `WORKFLOW_STEP_TYPES`: add `webScrape` and `webSearch` — the orchestrator accepts both and the catalog listed neither.

  `WORKFLOW_STEP_TYPES` is a hand-maintained mirror of `components.schemas.WorkflowStepTemplate.discriminator.mapping` in `https://orchestration.civitai.com/openapi/v2-consumers.json`. That mapping is the defining surface for a step's `$type` and it moves per orchestrator build, so the catalog drifts behind it without anyone touching this repo — same class as `miniMaxMusic3` (#238) and the `qwen` engine drift (#229).

  It had drifted by exactly two entries. Re-reading the live mapping gives **47** keys; the catalog listed **45**. The mapping was diffed in both directions: nothing else is missing, and nothing listed has been withdrawn. `IMAGE_GEN_ENGINES` was re-checked in the same pass and is unchanged at exactly the spec's 13.

  Neither is a rename of anything already present — `scrape` and `search` each matched **0** times in `src/orchestrator/index.ts` (case-insensitive; `comfy` matched 16 as a positive control on that search).

  **What they are.** Both are web-access steps, and neither carries a usable description in the spec: `WebScrapeStepTemplate.description` is the string `"WebScrape"` — what the generator emits when the source has no doc comment — so the descriptions below were derived from the input/output schemas, which do carry real prose.

  - **`webScrape`** — `url` and `formats` are both required; `formats` picks which representations come back (the spec names `markdown`, `html`, `links`). The output carries those plus the page `title`, `description` and `statusCode`, each null when not requested or unavailable.
  - **`webSearch`** — `query` and `limit` (1–10) are both required. Results come back in relevance order with `url`, `title` and the engine's snippet `description`. The optional `scrapeFormats` (e.g. `['markdown']`) also scrapes each result page; omit it and only titles, URLs and snippets are returned.

  **Why `minor`.** `WorkflowStepType` is `keyof typeof WORKFLOW_STEP_TYPES`, so this widens that union — purely additive. Nothing that compiled before stops compiling, and there is no runtime behaviour change: this is a typing and discoverability fix.

  The transcribed fixture (`test/fixtures/orchestrator-spec-catalogs.json`, `readOn` bumped to 2026-09-01) and the pinned expectation count in `test/orchestrator.test.ts` were updated in lockstep, which is what keeps the offline unit test and the live drift-check pinned to each other. `node scripts/check-orchestrator-catalogs.mjs` was observed exiting **1** on `origin/main` naming both missing keys, and **0** after this change.

  **This is the manual fix only.** Automating the mechanical half — a scheduled job that re-reads the spec and opens a PR — is deliberately a separate change, so clearing the live drift does not wait on getting the automation right.

## 0.36.0

### Minor Changes

- 5871331: fix(sdk): make `ok` (and `deleted`) optional on the seven `{ok, error}` `ParentToBlockMessage` reply payloads — the block-side reply validators early-accept an error reply that omits `ok`, so the type guaranteed a field the guard admits without

### Patch Changes

- 4dca38a: chore(sdk): add the `krea` image-gen engine to `IMAGE_GEN_ENGINES` and the transcribed spec fixture — the live orchestrator spec gained `KreaImageGenInput`, so the catalog drift-check was red on every PR

## 0.35.0

### Minor Changes

- da3a9dd: `WORKFLOW_STEP_TYPES`: add `miniMaxMusic3` — the orchestrator accepts it and the catalog did not list it.

  `WORKFLOW_STEP_TYPES` is a hand-maintained mirror of `components.schemas.WorkflowStepTemplate.discriminator.mapping` in `https://orchestration.civitai.com/openapi/v2-consumers.json`. That mapping is the defining surface for a step's `$type`, and it moves per orchestrator build — so the catalog drifts behind it without anyone touching this repo. Same class as the `qwen` drift in `IMAGE_GEN_ENGINES` (#229); this is the `WORKFLOW_STEP_TYPES` half.

  It had drifted by exactly one entry. Re-reading the live mapping gives **45** keys; the catalog listed **44**, missing **`miniMaxMusic3`**. The mapping was diffed in both directions: nothing else is missing, and nothing listed has been withdrawn. `IMAGE_GEN_ENGINES` was re-checked in the same pass and is unchanged at exactly the spec's 12.

  Not a rename of anything already present — `minimax` matched **0** times anywhere in `src/orchestrator/index.ts` (case-insensitive, fixed-string; `comfy` matched 10 as a positive control on that search), so it is genuinely new rather than a spelling change.

  **What it is.** `MiniMaxMusic3StepTemplate` — _"Generate a complete song from a structured caption and lyrics with MiniMax Music 3."_ It is the **second music engine alongside `aceStepAudio`**, and they are separate `$type`s rather than variants of one, so both belong in the catalog.

  Three details a caller cannot infer from the name, and which are now in the JSDoc:

  - `caption`, `lyrics` and `seed` are **all required** — `seed` in particular, which is optional on most steps.
  - `lyrics` takes section markers: `[Intro]`, `[Verse]`, `[Chorus]`, `[Outro]`.
  - `maxDuration` is an **upper bound, not a target** — the model may end the song earlier.

  **Why `minor`.** `WorkflowStepType` is `keyof typeof WORKFLOW_STEP_TYPES`, so this widens that union — purely additive. Nothing that compiled before stops compiling, and there is no runtime behaviour change: this is a typing and discoverability fix.

  The transcribed fixture (`test/fixtures/orchestrator-spec-catalogs.json`, `readOn` bumped to 2026-08-14) and the pinned expectation count in `test/orchestrator.test.ts` were updated in lockstep, which is what keeps the offline unit test and the live drift-check pinned to each other. That count guard was observed failing on this change before it was bumped (`expected … length 44, got 45`), so it is pinning something rather than passing vacuously.

## 0.34.0

### Minor Changes

- b797751: `IMAGE_GEN_ENGINES`: add `qwen` — the orchestrator accepts it and the catalog did not list it.

  `IMAGE_GEN_ENGINES` is a hand-maintained mirror of `components.schemas.ImageGenInput.discriminator.mapping` in `https://orchestration.civitai.com/openapi/v2-consumers.json`. That mapping is the defining surface for the `engine` field of an `imageGen` step, and it moves per orchestrator build — so the catalog drifts behind it without anyone touching this repo.

  It had drifted by exactly one entry. Re-reading the live mapping gives **12** keys; the catalog listed **11**, missing **`qwen`**:

  `comfy`, `fal`, `flux1-kontext`, `flux2`, `gemini`, `google`, `grok`, `openai`, **`qwen`**, `sdcpp`, `seedream`, `wan`

  `qwen` maps to `QwenApiImageGenInput` — Qwen image models hosted by Alibaba Model Studio (DashScope), distinct from running Qwen-Image on our own workers via `sdcpp`. It is now in the catalog with that description. The full mapping was diffed in both directions: nothing else was missing, and nothing listed has been withdrawn. `WORKFLOW_STEP_TYPES` was re-checked in the same pass and is unchanged at exactly the spec's 44.

  **Why `minor`.** `ImageGenEngine` is `keyof typeof IMAGE_GEN_ENGINES`, so this widens that union — purely additive. Nothing that compiled before stops compiling; `engine` was already accepted as a pass-through field, so this is a typing and discoverability fix rather than a new capability. No runtime behaviour change.

  The transcribed fixture (`test/fixtures/orchestrator-spec-catalogs.json`) and the pinned expectation count in `test/orchestrator.test.ts` were updated in lockstep, which is what keeps the offline unit test and the live drift-check pinned to each other.

### Patch Changes

- 690eeb2: Docs: stop the `imageGen` row of the step-type/builder table in the shipped
  `README.md` from carrying a hand-maintained engine list, and fix its
  characterisation.

  The row read:

  > Closed-source image-gen APIs — Nano Banana, Gemini, GPT-Image, Flux.1 Kontext,
  > Flux.2, Seedream, Grok, fal. `IMAGE_GEN_ENGINES` lists the engines.

  Two things were false. **The list was incomplete** — the live catalog has 12
  engines (`comfy`, `fal`, `flux1-kontext`, `flux2`, `gemini`, `google`, `grok`,
  `openai`, `qwen`, `sdcpp`, `seedream`, `wan`, per
  `components.schemas.ImageGenInput.discriminator.mapping`), the prose named
  roughly 8, and it was already non-exhaustive before `qwen` existed. **The
  characterisation was wrong** — `sdcpp` is `SDCpp (self-hosted diffusion)` and
  `comfy` is a Comfy graph run as an engine, neither of which is a closed-source
  third-party API.

  🔴 **The fix is deliberately NOT to make the list exhaustive.** An exhaustive
  prose list would be a third hand-maintained copy of an enumeration that already
  has a source of truth (`IMAGE_GEN_ENGINES`) and a CI drift-gate
  (`pnpm check:catalogs`, which pins the catalog to the live orchestrator spec).
  It would rot on the very next upstream engine addition and nothing would catch
  it — the drift-check reads the catalog, not the README. That is exactly the
  class that added `qwen` to the catalog while leaving this row stale.

  So the row is now explicitly illustrative (`e.g.`), names `IMAGE_GEN_ENGINES` as
  the authority, and says in-line that it is not exhaustive — a claim that stays
  true however the catalog grows.

## 0.33.0

### Minor Changes

- acea1ff: Add the `CONSENT_UNAVAILABLE` host→block push, and make both dev hosts emit it.

  The host now tells a block when a `REQUEST_CONSENT` can NEVER be granted
  (civitai/civitai #3733): the scope was clamped or withheld at mint, so no
  consent round-trip in that environment will ever add it. Until this release the
  SDK had no such message, so the signal was un-consumable by a typed block — the
  host posted it and nothing on the block side could branch on it, leaving the
  developer-visible bug it was meant to fix exactly where it was: an app's own UI
  saying "Confirm in the Civitai dialog. If you dismissed it, click Generate
  again" next to a host toast saying the permission is unavailable. Two
  contradictory messages on one screen, and the misleading one is where the
  developer is looking.

  `@civitai/app-sdk`

  - New `CONSENT_UNAVAILABLE` variant on `ParentToBlockMessage` carrying
    `{ reason, scopes }`, plus the exported `ConsentUnavailablePayload` /
    `ConsentUnavailableReason` types. Host-INITIATED with no `requestId` —
    documented and shaped like `TOKEN_REFRESH` / `THEME_CHANGE`, deliberately NOT
    a `*_RESULT` reply, because `REQUEST_CONSENT` carries nothing to correlate one
    against.
  - 🔴 **`scopes` can legitimately be `[]`.** The host decides to refuse on its own
    UNFILTERED un-grantable set, then filters the names it puts on the wire to the
    known block-scope vocabulary — the request's `scopes` hint is untrusted block
    input and this payload is rendered by block UI. A request naming nothing the
    platform recognises therefore produces a real refusal carrying `scopes: []`.
    The refusal is the signal; the names are advisory. A consumer that branches on
    `scopes.length > 0` silently drops the message it subscribed for.

  `@civitai/blocks-react`

  - **New `useConsentUnavailable()` hook** — the typed consumption path, following
    the house pattern for an unsolicited host push. It returns
    `{ refusal, reset }`, where `refusal` is a `ConsentUnavailablePayload | null`.
    Without it the only public route was
    `getTransport().onMessage('CONSENT_UNAVAILABLE', (p: unknown) => …)` plus a
    hand-written `as ConsentUnavailablePayload` cast — an UNCHECKED cast, so the
    message was _nameable_ but not safely _consumable_, and a payload shape change
    would compile straight through it in every block. The hook stores the payload
    unconditionally (no `scopes.length` gate — see above) and unsubscribes on
    unmount. `ConsentUnavailablePayload` is re-exported here so a React consumer
    needs only one import.
  - 🔴 **A refusal is BUFFERED across mounts, so one that arrives while no
    consumer is mounted is not dropped.** The transport hands an unsolicited push
    only to handlers registered at the instant it arrives, so a refusal that landed
    before `useConsentUnavailable()` mounted — the requester and the consumer being
    different components, or the consumer conditionally rendered — was gone, and a
    dropped refusal puts back the two-message screen this change exists to remove.
    `requestConsent()` arms the buffer as it sends (a refusal can only follow a
    request), and a mounting hook seeds from it. The buffer holds at most the
    latest refusal, is discarded once the block token changes — a refusal is a
    claim about _that_ token's scopes, and the grant path re-mints — and is cleared
    by `reset()`, so the documented "Try again" button is not undone by the next
    mount. A `REQUEST_CONSENT` posted through the raw transport does not arm it.
  - 🔴 **The push is UNCORRELATED and stays that way.** `REQUEST_CONSENT` carries
    no `requestId`, so every mounted `useConsentUnavailable()` observes every
    refusal and there is no reliable filter — `scopes` is advisory and may
    legitimately be `[]`, so it cannot serve as a correlation key. Blocks with two
    independent requesters should keep a request and its refusal UI in one
    component. Now stated on the hook and in the README.
  - 🔴 **`requestConsent()` MUST be called with `scopes` CONTAINING A REAL SCOPE
    NAME for a refusal to arrive.** The argument is optional in the signature and
    genuinely optional for the GRANT path, but `resolveUngrantableConsentNotice`
    returns "no notice" unless the hint is an array holding at least one non-empty
    string — `undefined`, a non-array, `[]`, `['']` and `[1, 2]` all produce
    silence, in the real host and in both dev hosts. So even
    `requestConsent({ scopes: [] })` gets nothing back. Earlier drafts of this doc
    said "absent or not an array", which is narrower than the code. Now documented
    accurately on the hook, in `useRequestConsent`'s docstring, and in the README.
  - The dev `<Harness>` consent readout is now THREE-state
    (`granted` / `withheld` / `ungrantable`, plus `granted+ungrantable`). It was a
    boolean derived from `consentGranted` alone, so `?consent=ungrantable` — which
    leaves that flag undefined — rendered **withheld**, i.e. _"not granted yet,
    try again"_: the exact message this whole change exists to replace, shown next
    to a block correctly reporting the refusal.
  - `isValidConsentUnavailable` + its `payloadValidatorFor` entry. The mapping is
    the load-bearing half — that switch's `default:` arm returns `null` (a
    STRUCTURAL PASS), so a guard written without the case leaves the push
    unvalidated at the trust boundary. The guard deliberately ACCEPTS an empty
    `scopes` array; written the obvious way ("a non-empty array of strings") it
    would silently drop the exact message described above.
  - **Both dev hosts now emit it**, so a refusal handler is reachable in
    `pnpm dev` / `pnpm dev:live` instead of only in production — the same
    untestable-locally gap that let the original bug ship and survive.
    `createMockHost` gains `consentGrantable` (default `true`, so existing
    behaviour is unchanged); set it `false`, flip it live with
    `setScenario({ consentGrantable: false })`, or use `?consent=ungrantable` in
    the harness URL. `createLiveHost` — which can grant nothing, ever — now posts
    the refusal alongside its existing console warning.
  - Both hosts route through ONE shared decision that mirrors the real host's
    `resolveUngrantableConsentNotice`, so dev and production cannot drift on when
    the refusal fires or what it names. The benign case (a block re-requesting a
    scope it already holds) stays silent in both channels: a permission-unavailable
    state rendered over a permission that works is worse than saying nothing.

  Back-compat, both directions — purely additive. An older SDK has no branch for
  the message and falls through the transport's no-op tail, so deployed blocks are
  unaffected; a newer block against a host that never sends it just never sees a
  refusal, which is today's behaviour. Nothing awaits the message, so there is no
  timeout to hit.

## 0.32.0

### Minor Changes

- 36bf402: `BLOCK_INIT` v2 — type the slot context, require the token-reply's `requestId`,
  and begin retiring the init-time identity + build-time-identity fields.

  Four changes from a platform review of the init contract. Two tighten types with
  no wire change; two are **deprecations that deliberately do NOT change the wire**,
  for a reason worth reading before "finishing" them.

  **1. `BlockContext` is a discriminated union keyed on `slotId`.**
  It was `{ slotId: string; [key: string]: unknown }`. An untyped index signature
  in a public third-party contract types every misspelling as a legal `unknown`
  read and makes any field a producer happens to set look readable, whether or not
  the host forwards it. It is now
  `ModelSlotContext | PageSlotContext | UnknownSlotContext`, with
  `isModelSlotContext()` / `isPageSlotContext()` to narrow — real runtime checks,
  since the value crossed a `postMessage` boundary. `UnknownSlotContext` keeps the
  union open to slots a future host registers, and carries `slotId` only, so
  reading anything off it is an explicit cast rather than an accidental read.

  Two things fall out of writing the members honestly:

  - `PageSlotContext` (`app.page`) is **new in the SDK, not new on the wire** —
    `PageBlockHost` has always sent `{ slug, subPath, viewerUserId, viewerUsername?,
theme? }`; page authors just had no name for it.
  - `ModelSlotContext` **loses `creatorUserId`, `viewerUserId`, `viewerNsfwEnabled`,
    `viewerUsername` and `viewerStatus`.** The host's `projectBlockInitContext`
    allowlist does not forward them (they rode the wire before that
    data-minimisation projection landed — which is what it was written to stop —
    and have not since), so the first three were declared REQUIRED while arriving
    `undefined` — TypeScript said `number`, the wire said nothing.
    This is a **type-level fix to an existing latent bug**, not a removal of data.
    A block reading `ctx.creatorUserId` was already reading `undefined`; it now
    fails to compile, which is the point.

  🔴 **The guards check every field they assert, not just `slotId`.** Because
  `UnknownSlotContext` declares `slotId: string`, a structurally-incomplete known
  slot — `const c: BlockContext = { slotId: 'model.sidebar_top' }` — is a legal
  `BlockContext` and **compiles**. A `slotId`-only guard would return `true` for it
  and hand the block `ctx.modelId` typed `number` and valued `undefined`, straight
  into a generation body. So `isModelSlotContext` also requires `modelId`,
  `modelVersionId`, `modelName`, `modelType` and `modelNsfwLevel`, and
  `isPageSlotContext` requires `slug`, `subPath` and `viewerUserId`. No real
  payload is rejected: the only production model-slot producer sets all five
  unconditionally and `CONTEXT_ALLOWLIST` forwards them, `subPath` is checked as a
  string (not a non-empty one, since `''` is the real value on an app's index) and
  `viewerUserId` accepts `null` (the real anonymous value).

  **2. `TOKEN_REFRESH_RESPONSE.payload.requestId` is REQUIRED (was optional).**
  A reply that may not name its request is not usable as a reply. The transport
  correlates strictly by `requestId`, so a response without one has _always_ failed
  to resolve `useBlockToken().refresh()` — it only ever appeared to work through
  the side effect that applies the token to the snapshot regardless of correlation.
  For a non-React consumer building against the wire there is no side channel at
  all. The host now echoes the field unconditionally (it previously spread it in
  via `...(requestId ? … : {})`, a truthiness test that dropped an empty string
  too), and answers an uncorrelatable `REQUEST_TOKEN` with a `TOKEN_REFRESH` push
  — which is what it semantically is.

  **3. `BlockInitPayload.blockId` / `.appId` are `@deprecated` — and still sent.**
  **4. `ViewerInfo` gains `signedIn?: true`; `id` / `username` are `@deprecated`
  — and still sent, still object-or-null.**

  🔴 **Why 3 and 4 stop at deprecation.** Removing a field from `BLOCK_INIT` is not
  a type change: `isValidBlockInitPayload` is compiled into every already-built,
  already-deployed block bundle, and it hard-requires a non-empty `blockId` and
  `appId` and a `viewer` that is `null` or an object with a numeric `id` and a
  PRESENT `username` (`null` is fine; absent is not). Fetching block bundles from
  `<slug>.civit.ai` and executing their own copy of that guard confirms it:
  dropping `blockId`, dropping `appId`, thinning `viewer` to a boolean, or omitting
  `username` each returns `false`.

  **What that population is.** `app_blocks` has 21 rows — 9 `approved`, 12
  `suspended` — of which 20 are deployed and reachable. Only approved blocks are
  served today (both surfaces gate on `status='approved'`), so the currently-served
  set is the 9. But suspension is **reversible**, so the set a wire change must
  stay compatible with is every deployed bundle, not just today's served ones. The
  guard was executed out of 19 of those 20 bundles, unanimously — so this is 19/20
  of the compatibility population, not a sample of a handful, and not a claim about
  all 20.

  A rejected `BLOCK_INIT` **is** re-sent — one immediately, then one every
  `INIT_RETRY_INTERVAL_MS` (400ms) until the block acks `BLOCK_READY`, about 25 of
  them inside one `BLOCK_READY_TIMEOUT_MS` (10s) window — and it does not help.

  🔴 **Two corrections to how that was previously described, because both were
  wrong in ways that matter to anyone reasoning about a wire change.**

  _The retries are not byte-identical._ `IframeHost` and `PageBlockHost` both
  re-point `buildInitPayloadRef.current` on **every render**, deliberately, so a
  retry tick posts the freshest data (a checkpoint or showcase query that resolved
  after the controller started). The structural conclusion is unchanged — that
  freshness varies query-resolved **values**, never whether a required **field** is
  present, so a guard rejecting for a missing field rejects every retry too — but
  the reason is "the defect is invariant across retries", not "the payload is".

  _"At 10s the host gives up" is true of only one of the two surfaces._

  - **Model slot (`IframeHost`)** — no auto-retry. Status goes `timeout`,
    `hostRenderDecision` returns `collapse`, and it renders `null` so the slot
    takes no space. One handshake round, over at ~10s.
  - **Page host (`PageBlockHost`)** — `timeout` is auto-retryable, with
    `MAX_AUTO_RETRIES = 2` and `AUTO_RETRY_BACKOFF_MS = [2000, 5000]`. Each
    automatic attempt disposes the controller, remounts the iframe and builds a new
    one, so it is a **full fresh handshake** — its own ~25 posts, its own 10s
    window. Three rounds, ~37s of wall clock, then the terminal fallback with a
    prominent manual Retry, and the launch reported as an error.
    (`worstReachableLaunchMs()` = 57s bounds the worse path where a token wait is
    also paid.)

  Either way the block never works — it fails in 10s or 37s rather than hanging
  forever. That is a fleet-wide outage. Separately, 5 of the 9 approved apps read
  `viewer.id` at runtime for load-bearing logic (ownership filters, optimistic row
  authorship). Nothing reads `blockId`/`appId` off `useBlockContext()` — the type
  deprecation is safe, the wire removal is not.

  One consequence, applied here: `isValidBlockInitPayload` **no longer rejects a
  malformed `viewer.signedIn`**. An earlier revision failed the whole payload when
  the flag was present and not `true`. That is the wrong-sized response by the very
  argument above — this guard gates the ENTIRE init, so a bad advisory flag would
  have cost the block its token, context, settings and theme, and the retry loop
  would replay the same rejection for the whole window before abandoning the
  launch. It is unreachable from today's host, though **not** because the host
  writes a literal `true`: on `civitai/civitai@main` the identifier `signedIn`
  appears **zero times** under `src/components/AppBlocks/`, so the host sends no
  value at all to be malformed. The host that writes the literal `true` is
  civitai/civitai#3707, which is **open and unmerged**. Either way the strict
  version bought nothing and risked a fleet-wide brick the day a host wrote
  `signedIn: !!user`. A block should compare it to `true` and fall back to
  `viewer !== null`.

  🔴 **The host counterpart is civitai/civitai#3707, and it is OPEN and unmerged
  as of this changeset.** That is the PR that adds `signedIn` to
  `projectBlockInitViewer` and to `PageBlockHost`'s prop path, and that moves the
  host's pinned viewer key set from `['id', 'username']` to
  `['id', 'signedIn', 'username']`. On `civitai/civitai@main` today the identifier
  appears zero times under `src/components/AppBlocks/`. Nothing in this release
  depends on it landing — but nothing in this release should be read as evidence
  that it has.

  The staged path: ship the deprecations and `signedIn` (this release) → blocks
  migrate off `viewer.id`/`viewer.username` to a `viewer !== null` sign-in gate and
  `useViewer()` for identity, and to their own manifest for `blockId`/`appId` →
  once #3707 lands and the host emits `signedIn` in production,
  `viewer?.signedIn === true` becomes the gate to write → once the deployed
  population is known to run a validator tolerant of their absence, drop
  `id`/`username` from the wire. The SDK starter and the `hello-world` example are
  migrated here as the reference; note they use `viewer !== null`, **not**
  `viewer?.signedIn`, because a block that gates on `signedIn` before the host
  emits it renders its anonymous branch to every signed-in user. Both dev hosts do
  emit it, so it is exercisable locally today — which also means a local green is
  NOT evidence the field is on the production wire.

  If #3707 is abandoned rather than merged, the unwind is one change: drop
  `signedIn` from `createMockHost`'s `DEFAULT_VIEWER`, from `createLiveHost`'s
  `anonFallbackViewer` and `/blocks/me` projection, and from the key-set fences in
  `blockInitV2.test.ts` / `liveHost.test.tsx`. The type can stay — it is optional,
  and an absent field is exactly what it already models.

  The two dev hosts' **default** viewers stop sending `viewer.status`. The platform
  withholds the viewer's moderation state from third-party iframes (civitai #2521)
  — `status` is `@deprecated` for exactly that reason — so a default that sent it
  was inviting blocks to read a field production never provides. `GET_VIEWER` /
  `useViewer()` still carries `status`; that read is scope-gated and audited.

  🔴 **Scoped precisely, because "the dev hosts stop sending `status`" would
  overstate it.** What changed is `createMockHost`'s `DEFAULT_VIEWER` and
  `createLiveHost`'s `anonFallbackViewer` + `/api/v1/blocks/me` projection. An
  explicitly caller-supplied viewer is still forwarded **verbatim**, `status` and
  all, by both hosts (`MockHostOptions.viewer`, `LiveHostOptions.viewer`), and
  `mockHost.test.tsx` asserts that round-trip on purpose — an override is a
  deliberate act by a harness author, not a fidelity claim by the host. Around 26
  existing `blocks-react` `BLOCK_INIT` fixtures (grep-counted, so a floor) still
  build `viewer: { id, username, status: 'active' }` and are untouched. That is
  **pre-existing, not a regression**, and it is not claimed to be fixed here.

  Separately, the seven starter/example **context** harnesses did have the
  both-wrong-blind defect fixed outright: each was sending `creatorUserId`,
  `viewerUserId`, `viewerNsfwEnabled`, `viewerUsername` and `viewerStatus` in
  `ModelSlotContext`, none of which the host's `CONTEXT_ALLOWLIST` forwards. Those
  lines are deleted. The `viewer.status` change above is the same _shape_ of defect
  narrowed to two defaults — not the same _scope_ of fix.

  **Back-compat, both directions.**

  - **OLD block / NEW host** — unaffected. No field was removed from the wire, and
    the only addition is `viewer.signedIn`, which an older guard ignores.
  - **NEW SDK / OLD host** — nothing hangs. `isValidTokenRefreshResponse` stays
    deliberately LOOSER than the (now-required) type and keeps accepting a reply
    with no `requestId`, or an empty one, so the token still reaches the snapshot
    against a pre-v2 host. Tightening it to match the type would drop the message
    before that side effect runs, turning a degraded path into a broken one — the
    guard carries a comment saying so. A host that never sends `viewer.signedIn`
    leaves it `undefined`, for which `viewer !== null` remains the documented
    fallback and means exactly the same thing.

  **Ordering.** SDK and host are independent and can ship in either order; nothing
  here is a coordinated cutover. Shipping the host first means blocks get
  `signedIn` and an unconditional `requestId` before any block asks for them.
  Shipping the SDK first means block authors get the types and guards while the
  host still omits `signedIn` — the documented `viewer !== null` fallback covers
  that window.

- 31f5c55: Make `WorkflowBodyCustomComfy` a discriminated union on `mode`, and delete the false "the iframe never sends a graph" claim.

  The host has shipped an INLINE-GRAPH arm of `customComfy` (`mode: 'inline'`) — a block can ship the ComfyUI graph itself instead of naming a server-registered recipe. The SDK's type did not have it, and worse, its doc comment asserted the opposite: "there is no way for a block to run an arbitrary/unreviewed graph". That sentence was written when it was true and was never revisited. In a blind dogfood a developer working against the live feature read it, believed it over their own instinct, and concluded the capability did not exist.

  `WorkflowBodyCustomComfy` is now `WorkflowBodyCustomComfyRecipe | WorkflowBodyCustomComfyInline`, mirroring the host's `blockCustomComfyMemberSchema`:

  - `WorkflowBodyCustomComfyRecipe` — the existing shape, unchanged except that `mode` is now an OPTIONAL `'recipe'` literal. A body that omits `mode` still lands here, so every deployed block and every body written against an earlier SDK is byte-identical and keeps working. (The host declares it `.optional()` and specifically NOT `.default()` for this reason.)
  - `WorkflowBodyCustomComfyInline` — `{ kind, mode: 'inline', workflow, resources, prompt?, negativePrompt?, maxBuzz }`, matching the host's `.strict()` `blockInlineComfyBodySchema` field-for-field. `InlineComfyNode` (`{ class_type, inputs }`) is exported alongside it.

  The new doc comments describe what is actually enforced: the arm is developer-only and page-token-only; code review is replaced by three fail-closed server gates (AIR containment over the declared `resources`, an entitlement belt stricter than the onsite generator, and a moderation sweep over every string leaf in the graph); and `maxBuzz` is documented as what it really is — the host stamps `stepTimeoutSeconds = maxBuzz`, so it is simultaneously the Buzz ceiling and the step timeout in seconds, and setting it low to be thrifty buys a silently `expired` job rather than a cheap one.

  The package README's type inventory now lists the new exports and explains the two arms, so the shipped npm page describes the same contract the types do — including that the inline arm is developer-only and page-token-only, and that a registered recipe is still how a graph reaches every viewer.

  Wire parity is pinned against the HOST'S OWN fixtures rather than against our mental model of them: `test/blocks/inline-comfy-wire-parity.test-d.ts` transcribes the payloads from civitai's `workflow.schema.inline-comfy.test.ts` and asserts each body the host ACCEPTS satisfies these types, each field the host `.strict()`-REJECTS (`sessionOwnerApiToken`, `comfyImage`, `minVramGb`, `sessionId`, `useSageAttention`, `minimumDurationSeconds`, `trace`) stays unassignable, and the mode-less recipe body every deployed block sends still type-checks.

  Additive for producers; narrowing for consumers that read `customComfy` fields without a second narrow on `mode` — which is the union doing its job. `@civitai/blocks-react`'s mockHost `preferredAccountType` is fixed accordingly (an inline body has no `params.accountType`; it resolves to Auto host-side, so `undefined` is the accurate answer). No runtime behaviour changes in either package.

- 0693c89: Pin `WORKFLOW_STEP_TYPES` / `IMAGE_GEN_ENGINES` to the orchestrator spec — and remove a phantom step type that never existed.

  `WORKFLOW_STEP_TYPES` advertises itself as "every workflow step type the orchestrator accepts". It was not. Measured against the `WorkflowStepTemplate` discriminator mapping in `https://orchestration.civitai.com/openapi/v2-consumers.json` (the submit-side union — the defining surface, not a sample of schema names):

  - **`audioMix` did not exist.** It appears **0 times** in the spec. An author who found it in the catalog or took it from autocomplete and submitted `{ $type: 'audioMix' }` got a 400 with nothing in the SDK to explain why. The real step is **`composeMedia`**, which composes an ordered element list into either an audio mixdown or a video composition (its output is discriminated on `type`). It is now in the catalog with that description and a note pointing at it from where `audioMix` used to be.
  - **10 real step types were missing**: `customComfy`, `composeMedia`, `imageBackgroundRemoval`, `imageToSvg`, `videoBackgroundRemoval`, `polyGen`, `model3DPreview`, `training`, `shieldstralModeration`, plus `comfyNodepackSnapshot` / `qwenImageBench` (both labelled as platform internals — they are in the consumer spec, but a third-party app has no reason to submit one).

  The catalog is now exactly the spec's 44 entries, and `IMAGE_GEN_ENGINES` is confirmed exactly its 11.

  **How it stays that way.** The old guard was `expect(keys).toContain('textToImage')` over 7 of the then-34 names — a spot-check that cannot express either half of a drift, and did not catch either half of this one. It is replaced by two checks that together pin the catalogs to the live spec:

  - `test/orchestrator.test.ts` compares the catalogs to lists **transcribed from the spec** into `test/fixtures/orchestrator-spec-catalogs.json` — exact set equality plus separately-named phantom / missing assertions, a non-blank-description check, and a positive control asserting the expectation itself is non-empty (every other assertion in that block passes vacuously against an empty fixture).
  - `pnpm check:catalogs` (`scripts/check-orchestrator-catalogs.mjs`, wired into CI as an advisory job alongside the existing schema-drift check) re-fetches the **live** spec and diffs the fixture against it, reporting STALE and MISSING separately. An unreachable spec, a missing discriminator, or an empty mapping all FAIL — a drift check that skips reads exactly like one that passes.

  Neither alone is sufficient: the unit test cannot see the orchestrator shipping a new step type, and the script does not read the SDK source at all.

  **Why `minor`.** `WorkflowStepType` is `keyof typeof WORKFLOW_STEP_TYPES`, so dropping `audioMix` removes it from that union. Assignment sites are unaffected (`BuildWorkflowBodyStep.$type` is `WorkflowStepType | (string & {})` and always was), but an explicit `const t: WorkflowStepType = 'audioMix'` stops compiling — which is the correct outcome, since that value was never submittable.

  No runtime behaviour changes. The block-facing `@civitai/app-sdk/blocks` surface (`WorkflowBody` and friends) is untouched.

- 42bdd33: Add a `THEME_CHANGE` host→block push so a mounted block follows the viewer's
  light/dark toggle.

  Before this the host handed a block its theme exactly once — in `BLOCK_INIT` and
  (where enabled) in the iframe URL fragment — and neither could change afterwards:
  `BLOCK_INIT` is deduped by the transport, and the host freezes the fragment at
  mount so a toggle cannot re-navigate a third-party frame. A viewer flipping dark
  mode left every open block rendering the old theme until it was reloaded.

  - `@civitai/app-sdk`: new `THEME_CHANGE` variant on `ParentToBlockMessage`,
    carrying `{ theme }`. Host-initiated, no `requestId` (mirrors `TOKEN_REFRESH`).
  - `@civitai/blocks-react`: the iframe transport validates and applies it to the
    snapshot; new `useBlockTheme()` hook returns the live value, and
    `useBlockContext().theme` tracks it too. The host forwards the theme twice —
    top-level and inside `BLOCK_INIT.context` — so the push updates
    `context.theme` as well when the host sent that field, keeping both documented
    readers (`useBlockContext().theme` and `ModelSlotContext.theme`) in step. It is
    never introduced on a context that lacked it. `createMockHost` / the `dev:live`
    host gain `setTheme(theme)` so the push can be exercised locally.

    Frozen on the v1 inline transport, which receives no host pushes at all — same
    degradation as an older host.

  Purely additive in both directions. A deployed block on an older SDK has no
  handler, so the message falls through its transport's no-op tail and it is
  completely unaffected. A new block against an older host never awaits the
  message — the theme just never moves, i.e. today's behaviour.

## 0.31.0

### Minor Changes

- 1b7064f: Long-poll the orchestrator instead of timer-polling it, and give blocks a push-shaped API.

  **`@civitai/app-sdk` — `pollWorkflow` is now actually a long poll.**
  It was documented as a "Server-side long-poll helper" and was a client-side
  `setTimeout` loop re-reading the workflow every second with no `wait` parameter.
  The orchestrator has supported `GET /v2/consumer/workflows/{id}?wait=<seconds>`
  all along. `getWorkflow` gains `{ waitSeconds, signal }` and `pollWorkflow`
  defaults to a 20s hold per attempt, re-arming across each 202 until the workflow
  ends. On the default 30s budget that is ~2 requests instead of ~30, and terminal
  status is detected when the workflow ends rather than on the next tick after it
  ended. The return contract is unchanged, `waitSeconds: 0` restores the old
  behaviour, and `intervalMs` is retained as a floor so a host that ignores `wait`
  cannot turn the loop into a request storm. `signal` now reaches `fetch`, so a
  held request is genuinely cancelled rather than merely abandoned.

  The four starters gain this for free: they already pass `timeoutMs`, and the
  hold is clamped down to whatever is left of that budget (so their `wait=0`
  default path is byte-identical to today).

  **`@civitai/app-sdk` — `POLL_WORKFLOW` accepts an optional `waitSeconds`.**
  Additive and backward-compatible in both directions: a host that does not read
  the field answers immediately as today, and a block that never sends it is
  unaffected by a host that does. Only send it from a loop that awaits each poll.

  **`@civitai/blocks-react` — `useBuzzWorkflow()` gains `watch()`.**
  `watch(workflowId, { onUpdate, signal, waitSeconds, intervalMs, timeoutMs,
maxRetries })` resolves with the terminal snapshot and pushes every intermediate
  one to `onUpdate`, replacing the `useEffect` + `setTimeout` backoff blocks used
  to hand-write around `poll()`. The loop is sequential and non-overlapping by
  construction — exactly one request per watched workflow is ever in flight, which
  is what makes a long hold safe — and it absorbs a bounded burst of transient
  poll failures instead of ending a generation on one blip. `poll()` is unchanged
  and stays as the single-round-trip primitive.

  Also corrects two false docstrings on `useBuzzWorkflow`: it no longer tells
  callers to write their own polling loop, and `WorkflowBody` is now documented
  with all three union members (the `kind: 'step'` arm shipped in
  `@civitai/app-sdk@0.30.0` and was missing).

- 8d10446: Iframe wire contract: URL-fragment fast path for `theme`/`renderMode`/`blockInstanceId`, plus a `BLOCK_HELLO` readiness announce.

  Both changes are **additive fast paths**. The `BLOCK_INIT` payload remains authoritative and still carries all three fields; a block is still only `ready` once the payload lands; and **no token is ever put in the URL**.

  - `@civitai/app-sdk/blocks` gains `encodeBlockInitFragment` / `parseBlockInitFragment` / `stripBlockInitFragment` and the `BLOCK_INIT_FRAGMENT_*` constants. Wire format v1 is `#civitai-block=v1&theme=…&renderMode=…&blockInstanceId=…`; an absent, foreign, or unknown-version fragment decodes to `{}`.
  - `BlockToParentMessage` gains `{ type: 'BLOCK_HELLO' }` — a contentless announce the transport posts the moment its `message` listener is attached, so the host can push `BLOCK_INIT` in response instead of waiting out its retry tick.
  - `IframeTransport` seeds its pre-init snapshot from the fragment when one is present (and strips only its own keys from the visible URL, best-effort), then posts the announce.

  **Compatibility.** A new block against an old host sees no fragment and no answer to its announce, and falls back to waiting for `BLOCK_INIT` — today's behaviour exactly. A host that never receives the announce still delivers `BLOCK_INIT` on its own bounded retry/timeout schedule, so the announce can never hang a block or a host.

## 0.30.0

### Minor Changes

- ce1404f: Add the `kind: 'step'` arm to `WorkflowBody`.

  The host has shipped a step bridge — a code-reviewed, non-DB-editable registry of
  orchestrator step types that a block can submit through `useBuzzWorkflow()` — but
  the SDK's public wire type stopped at `textToImage` and `customComfy`, so there
  was no typed client for it. This adds the missing member.

  `WorkflowBodyStep` mirrors the host's `blockStepBodySchema` exactly:
  `{ kind: 'step'; step: string; params: Record<string, unknown> }` and nothing
  else, because that schema is `.strict()` and rejects any additional field rather
  than dropping it. `step` is a registered step id resolved server-side against the
  registry (an unregistered id is rejected fail-closed at the wire schema);
  `params` are bounded and validated per-step by that entry's own `.strict()`
  schema, which is why they are deliberately opaque here rather than mirrored — a
  hand-copied param type in this package would drift against the authority
  silently.

  Additive for producers: every existing `WorkflowBody` still satisfies the union
  unchanged. Consumers that `switch` exhaustively over `body.kind` will get a
  compile error pointing at the new member, which is the intended behaviour.

## 0.29.0

### Minor Changes

- f314e51: Batch D money slice: idempotency keys for the paid paths + a tip-allowance read.

  - `useBuzzWorkflow().submit(body, { idempotencyKey? })` and the `SUBMIT_WORKFLOW`
    message now carry an OPTIONAL client idempotency key. The host threads it to the
    orchestrator dedupe so a lost-response / timeout retry collapses to ONE Buzz
    charge instead of double-charging. Omit it and each `submit()` mints a fresh key
    (today's behavior); pass a stable key (e.g. a grid-cell id) to make a retry safe.
  - New `useTip()` hook — a REST wrapper for the block tip endpoint with the same
    optional `idempotencyKey` (a retry with the same key is collapsed server-side to
    the first result, so a timeout can't double-tip).
  - New `useTipAllowance()` hook — reads the viewer's REAL remaining daily tip
    allowance `{ cap, spent, remaining }` (scope `social:tip:self`) so a block can
    show a genuinely-tracked ceiling instead of a dead client-side full-cap guess.

  All additive/backward-compatible: an older host that ignores the new field simply
  never dedupes; old-shape hook calls keep working unchanged.

- ce7611e: Add the App Blocks Batch-D block↔host messages: `SHARED_GET` / `SHARED_GET_RESULT`, `SHARED_REPORT` / `SHARED_REPORT_RESULT`, and `SAVE_IMAGE` / `SAVE_IMAGE_RESULT`, plus an additive `viewerVoted?: boolean` on `SharedStorageItemWire`.

  - **`SHARED_GET { key }` → `SHARED_GET_RESULT { item: SharedStorageItemWire | null }`** — single-row fetch-by-key, the companion to `SHARED_LIST`'s paged read so a `?g=<key>` deep-link to an item past the first page resolves. A missing / moderator-hidden row comes back as `item: null` (never leaked). The item carries the same shape as one list item, including `count` + `viewerVoted`.
  - **`SHARED_REPORT { key, reason? }` → `SHARED_REPORT_RESULT { ok, error? }`** — report a posted shared-board entry for moderator review (the `apps.shared.report` server procedure already existed; this is the postMessage seam). Same `{ ok, error? }` reply convention as `SHARED_WITHDRAW_RESULT` (the error path carries `ok: false`).
  - **`SAVE_IMAGE` → `SAVE_IMAGE_RESULT { ok, error? }`** — ask the host to DOWNLOAD an image the block already displays (a sandboxed opaque-origin block has no `allow-downloads`, so it can otherwise only copy a URL). Two mutually-exclusive variants: `{ url }` for the block's own output (origin-allowlisted host-side to the civitai image/blob CDN — never an arbitrary host) and `{ imageId }` for a cross-user grid image (routed through the same per-viewer gated read as `GET_IMAGES_BY_IDS`, so a withheld image can't be saved). Optional `filename` (host-sanitized).
  - **`SharedStorageItemWire.viewerVoted`** is OPTIONAL on the wire so a host that predates it still typechecks; consumers default a missing value to `false`.

  All additive — old blocks never send the new messages, and the new field is optional. Host handlers land ahead of this publish (the host↔SDK parity gate is one-directional).

- d52e50d: Add `WorkflowBodyTextToImage.sourceImages?: BlockSourceImage[]` — multi-image conditioning for App Blocks generations — and deprecate the singular `sourceImage`.

  Mirrors civitai/civitai's `blockTextToImageBodySchema.sourceImages` (`z.array(blockSourceImageSchema).min(1).max(BLOCK_SOURCE_IMAGES_WIRE_MAX)`). The element type is unchanged (`{ url, width, height }`, all required), so an existing `sourceImage` value drops straight into a 1-element array.

  - **`sourceImage` stays, deprecated.** It is a permanent alias — every deployed block and the published developer docs ship it, and the server normalizes it into a 1-element array so both forms produce a byte-identical generation. Only the JSDoc changed (`@deprecated` → `sourceImages`); the type is untouched.
  - **The maximum count is PER-ECOSYSTEM, not a constant** — derived server-side from the checkpoint's own generation-graph `images` node: SD-family / Flux.1 Kontext / Boogu / MAI **1**; Qwen / Qwen2 / MageFlow **3**; Reve / HiDream-O1 **4**; WanImage **5**; Flux.2 / Flux.2 Klein / OpenAI / NanoBanana / Seedream / Grok **7**. Over-cap is rejected, never silently truncated. A flat wire bound of 10 rejects an oversized array before parse; it is not the product cap.
  - **Every element is validated individually** (Civitai-hosted https URL + 64–2048 dimensions) — no "first element only" path. An empty array is rejected (omit the field for text-to-image). Source images are **PAGE-only**: the server rejects them on a model-bound token, array form included. Sending **both** `sourceImage` and `sourceImages` is rejected as ambiguous (TypeScript cannot express that mutual exclusion, so it surfaces as a server-side error).
  - Also corrects a now-stale constraint in the singular field's JSDoc: img2img is not SD-family-only — edit-capable ecosystems (OpenAI / Qwen / Flux Kontext / …) route to the `img2img:edit` variant, and only an ecosystem supporting neither variant is rejected fail-closed.

  🔴 **Host dependency — do not publish before civitai/civitai#3518 deploys.** The text-to-image body schema is not `.strict()`, so a host predating #3518 does not reject `sourceImages`: it silently strips the field and bills a plain text-to-image generation with no conditioning. The deprecated singular `sourceImage` works on hosts either side of #3518 and is the safe choice until it lands.

## 0.28.0

### Minor Changes

- 2238b41: Add the optional manifest `tagline` — a one-line store pitch.

  Mirrors civitai/civitai#3441, which makes `tagline` a first-class OPTIONAL
  manifest field. Previously the field existed only for off-site listings, so every
  ONSITE app's `/apps` card + detail page rendered an empty tagline slot and
  `/apps/my-submissions` warned about a field with no authoring surface anywhere.

  - `BlockManifestV1` gains `tagline?: string`.
  - New exported `BLOCK_TAGLINE_MAX_LENGTH` (140) — the same bound off-site
    listings use, so both store kinds render the same slot.
  - `defineBlock` validates it: when present it must be a string whose **trimmed**
    length is 1..140, mirroring the server's authoritative check (which also
    trims), so a padded-but-fitting value is never rejected client-side and then
    accepted at submit.
  - The vendored `schemas/app-block/v1.json` is re-vendored byte-identically from
    the canonical, and the schema-parity test ties the schema's `tagline.maxLength`
    to `BLOCK_TAGLINE_MAX_LENGTH`.

  Backward-compatible: the field is optional, so every existing manifest still
  validates and existing callers are unaffected.

## 0.27.0

### Minor Changes

- 0db05b7: Add `@civitai/app-sdk/safe-storage` — a spec-shaped in-memory `Storage` that keeps blocks alive at an opaque origin, auto-installed by the `blocks` subpath.

  Block iframes are sandboxed as `allow-scripts allow-forms` **without `allow-same-origin`**, so the document has an opaque origin and merely _reading_ `localStorage` / `sessionStorage` throws `SecurityError: … lacks the 'allow-same-origin' flag`. Guarding your own call sites doesn't help — the failure arrives through third-party dependencies, which routinely mislabel it. A live app went down this way: a panorama viewer's unguarded `KEY in localStorage` touch probe threw, the library caught it and rendered "Your browser does not seem to support WebGL", and the app's own fallback never ran. Every block that pulls in a storage-touching dependency rediscovers this, so it's fixed here once.

  `installSafeStorage(scope?)` replaces `localStorage` / `sessionStorage` with a `Map`-backed `Storage` when — and only when — a real round-trip probe shows they're unusable:

  - **No-op where storage works.** A healthy `Storage` is never replaced and its contents are never touched.
  - **No-op where storage is absent** (Node / SSR / workers). Nothing is fabricated, so `typeof localStorage === 'undefined'` feature detection still behaves server-side.
  - **Idempotent**, and safe to call as often as you like.
  - **Reads-fine-but-writes-throw** (a full quota, storage disabled) is also covered, and the fallback **inherits the existing entries first** so it can't shadow a live session — that store's data is real and readable, unlike an opaque origin's. Writes made after the swap are session-scoped like every other install path.
  - **Never throws.** Every step is guarded, including the probe's own property reads: a revoked `Proxy` or a throwing getter parked on `localStorage` classifies as broken instead of escaping. This installs at module scope, so an error here would reject `import '@civitai/app-sdk/blocks'` outright and take down every block that imports it.
  - Implemented as a **Proxy, not a class**, because real `Storage` is exotic: `KEY in storage`, `storage[KEY] = v`, `delete storage[KEY]` and `Object.keys(storage)` all behave as they do on the real thing. That exact shape is what libraries use — right down to `delete storage.getItem` being a no-op and `Object.freeze(storage)` being refused rather than permanently breaking enumeration.
  - Existence is tested with `'localStorage' in scope`, never `typeof localStorage`: in a real sandbox **`typeof` throws too**, because it still resolves the property and runs the throwing getter. `in` runs `[[HasProperty]]`, which cannot, and it correctly reports `true` there — the global exists, it is merely unreadable.

  It **installs on import**, because ES module imports are hoisted: no statement can run before a sibling import of a dependency that reads storage while evaluating — only another import can. `@civitai/app-sdk/blocks` imports it first, so blocks get the fix without knowing it exists. For a dependency imported _ahead_ of the SDK, put `import '@civitai/app-sdk/safe-storage';` at the top of your entry file; before a dynamic import, call `installSafeStorage()`.

  `package.json` now declares `sideEffects` as an allow-list (`dist/safe-storage/index.js`, `dist/blocks/index.js`) rather than leaving it unset. The whole mechanism is a bare `import '…/safe-storage'`, so a future blanket `"sideEffects": false` would let bundlers tree-shake it away — silently, since Node/vitest doesn't tree-shake and nothing would fail in CI.

  The fallback is session-scoped — nothing survives a reload, which is the honest semantic at an opaque origin. Use the app-storage messages for anything durable. `createMemoryStorage()` is exported for standalone use, and `installSafeStorage` / `createMemoryStorage` are re-exported from `@civitai/app-sdk/blocks`.

## 0.26.0

### Minor Changes

- 121c1b1: Convert `WorkflowBody` into a real discriminated union and add a bounded `customComfy` recipe member (App Blocks customComfy bridge, v1). Pure-additive and back-compatible: the existing `{ kind: 'textToImage', modelId, modelVersionId, params }` body is unchanged (now the exported `WorkflowBodyTextToImage` arm). The new `WorkflowBodyCustomComfy` (`{ kind: 'customComfy', recipe, params: { prompt, seed?, engine?, accountType? } }`) runs a server-registered, code-reviewed ComfyUI recipe end-to-end — the iframe never sends a graph; `recipe` is a registered id (unknown ids rejected server-side, fail-closed) and `params` are bounded + validated per-recipe. Mirrors civitai's forthcoming `blockCustomComfyBodySchema`. Billing is post-paid (a per-recipe display estimate, no exact pre-price; a per-recipe `maxBuzz`/timeout caps the job server-side). `useBuzzWorkflow().{estimate,submit}` now accept the full union (type-only; the hook forwards the body verbatim, no runtime change). `@civitai/blocks-react`'s peer range on `@civitai/app-sdk` is bumped to `^0.26.0` to match this minor.

### Patch Changes

- d67d3bb: Sync the App Block scope set to the canonical after civitai #3212 removed three decorative (declared-but-never-enforced) scopes: `media:read:owned`, `block:settings:read`, `block:settings:write`. Re-vendors the manifest schema mirror, drops the three entries from `BLOCK_SCOPES`, and updates the drift-guard test. A manifest declaring any of these is now rejected as unknown server-side, so `defineBlock` / `civitai app validate` now reject them locally too (previously they were falsely accepted). Restores parity with `https://civitai.com/schemas/app-block/v1.json`.

## 0.25.1

### Patch Changes

- 889c73b: Sync the vendored App Block manifest schema to the canonical: add the optional `scopeJustifications` field (per-scope free-text rationale shown to moderators during review; civitai #3195). Backward-compatible — omit it and the manifest stays valid. Restores byte-parity with `https://civitai.com/schemas/app-block/v1.json`.

## 0.25.0

### Minor Changes

- 88cf71d: Add the `PUBLISH_GENERATION_OUTPUTS`/`PUBLISH_RESULT` and `GET_IMAGES_BY_IDS`/`IMAGES_RESULT` block↔host message pairs, the `BlockGatedImage` per-viewer gated-image projection, and the `usePublishGenerationOutputs()` + `useGatedImages()` hooks. Bridges a block's own generation outputs into bare real-scanned public Image rows and reads them back under each viewer's browsing-level clamp.

## 0.24.1

### Patch Changes

- 96a1287: Docs: correct the block-scope count in the README from "10" to "15". The `BLOCK_SCOPES` enum has grown to 15 members (adding `apps:storage:shared:*` and the three `collections:*` scopes), and the README (which ships to npm as the package listing) still described "the 10 known block scope strings" in two places. README-only change; no code or contract change.

## 0.24.0

### Minor Changes

- 5a3724d: Add the app generator **subqueue** message contract to `@civitai/app-sdk/blocks`:
  the `QUERY_APP_WORKFLOWS` → `APP_WORKFLOWS_RESULT` and `CANCEL_APP_WORKFLOW` →
  `CANCEL_APP_WORKFLOW_RESULT` message pairs, plus the shared `AppWorkflow` /
  `AppWorkflowImage` types and the `AppWorkflowsParams` filter. These let an app read
  and cancel its **own** tag-scoped generations (`{ workflowId, status, images[],
cost, createdAt }`) — the host forces the per-app tag filter off the block token,
  so a block only ever sees the queue it produced. Mirrors civitai/civitai PR #3164
  (keep in lockstep).

## 0.23.0

### Minor Changes

- c5ef2df: Add the non-blocking (async-scan) cosmetic-image upload flow for App Blocks: the host early-resolves the upload modal on persist and streams the scan verdict to the block, so a display upload no longer blocks on the scan.

  - **app-sdk (`@civitai/app-sdk/blocks`):** new `BlockPendingImageInfo` (`{ status: 'pending', imageId, url }` — an author-preview-only early-resolve handle) and `BlockImageScanResult` (the discriminated async verdict `scanned` | `blocked` | `error`), both re-exported from the blocks barrel. `OPEN_IMAGE_UPLOAD` gains an opt-in `asyncScan?: boolean` (absent/false = byte-compatible blocking path); `IMAGE_UPLOAD_RESULT.selected` widens to also carry the pending handle; and a new parent→block `IMAGE_SCAN_RESOLVED` message delivers the verdict (correlated by `requestId` + `imageId`). Only the `scanned` verdict carries a usable moderated image.
  - **blocks-react:** `useImageUpload({ asyncScan: true })` returns `{ open, scanStatus }` — `open()` early-resolves a `BlockPendingImageInfo` (or `null` on dismiss) and `scanStatus(handle)` resolves the streamed verdict (buffered if it arrives first; re-callable for retry; forgery-resistant correlation by the generated `requestId`). Existing overloads (blocking `display`, `generationSource`) are unchanged. A host that predates `asyncScan` (blocking-resolves a moderated image) is handled transparently — the hook treats it as immediately-scanned. `createMockHost` models the early-resolve → async verdict with a new `cannedImageScan` option (`'scanned'` default | `{ status: 'blocked', reason? }` | `'error'`).
  - The block-side security invariant is unchanged: the pending handle is author-preview-only, only a `scanned` verdict carries the moderated image projection, and cross-user serving stays gated server-side.

  blocks-react bumps its `@civitai/app-sdk` peer range `^0.21.0` → `^0.22.0` in lockstep (it consumes the new types), so the app-sdk minor does not force a blocks-react major.

## 0.22.0

### Minor Changes

- 522d051: Add the `GET_VIEWER` → `VIEWER_RESULT` message pair to the `blocks` postMessage contract, mirroring the host `blocks.getMyViewer` bridge being added in parallel in civitai/civitai.

  - **`GET_VIEWER` → `VIEWER_RESULT`** — the signed-in viewer self-read (`{}` → `{ viewer: BlockViewer }` | `{ error }` free-text). Token-bound: the host resolves the viewer from the block token and reads via `blocks.getMyViewer`; an anonymous / banned token comes back as the reply's free-text `error`.

  New shared result type `BlockViewer` in `blocks/types.ts` (re-exported from `@civitai/app-sdk/blocks`): `{ id: number; username: string | null; status: 'active' | 'muted'; buzzBudget: number | null }`, documented as mirroring its civitai/civitai `blocks.getMyViewer` projection (PR #3152) with a "keep in lockstep" note. Distinct from the BLOCK_INIT-embedded `ViewerInfo` — `status` is the narrow spendable/mutable pair. NULLABILITY: `username` and `buzzBudget` are present-but-NULLABLE (the host returns `username: null` for a viewer with no handle, `buzzBudget: null` when the token lacks the budget claim), not omitted — consumers and the guard must accept `null` for both.

  Follows the `GET_BUZZ_BALANCE` / `BUZZ_BALANCE_RESULT` value-or-error convention exactly.

## 0.21.0

### Minor Changes

- c9548f3: Add the buzz self-read + wildcard-pack message pairs to the `blocks` postMessage contract, catching the SDK up to the host bridges shipped in civitai/civitai (#3144 buzz reads, #3133 wildcard). Four new request→reply pairs:

  - **`GET_BUZZ_TRANSACTIONS` → `BUZZ_TRANSACTIONS_RESULT`** — the Buzz-dashboard ledger read (`{ params? }` → `{ result: { cursor?, transactions: BlockBuzzTransaction[] } }` | `{ error }` free-text). Scope `buzz:read:self`.
  - **`GET_BUZZ_ACCOUNTS` → `BUZZ_ACCOUNTS_RESULT`** — all-pool balances (spendable + creator payout pools; `{ result: { accounts: BlockBuzzAccount[] } }` | `{ error }`). Scope `buzz:read:self`.
  - **`GET_DAILY_COMPENSATION` → `DAILY_COMPENSATION_RESULT`** — per-modelVersion generation earnings for the month of `date` (`{ result: { resources: BlockDailyCompensationResource[], hasPublishedResources } }` | `{ error }`). Scope `buzz:read:self`.
  - **`GET_WILDCARD_PACK` → `WILDCARD_PACK_RESULT`** — parsed wildcard-pack import by model version (`{ modelVersionId }` → `{ pack: BlockWildcardPack }` | `{ error }`). The error is a **discriminated enum** (`BlockWildcardPackErrorCode`: `not-found` | `forbidden` | `too-large` | `parse-failed` | `busy`), NOT free-text. Token-independent (no block scope).

  New shared result types in `blocks/types.ts` (re-exported from `@civitai/app-sdk/blocks`): `BlockBuzzTransaction`, `BlockBuzzAccount`, `BlockDailyCompensationResource`, `BlockWildcardPack`, `BlockWildcardPackErrorCode` — each documented as mirroring its civitai/civitai source (`projectBlockBuzzTransaction`, `getMyBuzzAccounts`, `getDailyCompensationRewardByUser`, `ResolveWildcardPackResult` + `wildcardPackParse`) with a "keep in lockstep" note. Plus the request-param types `BlockBuzzTransactionsParams` / `BlockDailyCompensationParams`.

  DATE WIRE NOTE: a transaction's `date` and the page `cursor` are documented as ISO-8601, but the host currently forwards the raw tRPC `result` over structured-clone `postMessage` (it does not `.toISOString()`-map it the way the `SHARED_LIST` bridge does), so they arrive as `Date` instances at runtime. The block-side guard + hook tolerate both.

  This completes the SDK message contract for the App Blocks host bridges; the other 10 host bridges were already shipped.

## 0.20.0

### Minor Changes

- 0ae2821: Add `useSharedStorage().update(key, value)` — an author-scoped, in-place update of a SHARED-storage entry the viewer contributed. Mirrors the new civitai platform op `apps.shared.update`.

  - **`@civitai/app-sdk`** (`blocks`): new postMessage pair `SHARED_UPDATE` (block→parent, `{ requestId, key, value }`) and `SHARED_UPDATE_RESULT` (parent→block, `{ requestId, ok, error? }`). Reuses the existing `SharedStorageValue` (`{ title, body?, data? }`) — no new value type.
  - **`@civitai/blocks-react`**: `useSharedStorage()` gains `update(key: string, value: SharedStorageValue): Promise<void>` alongside `append`/`list`/`vote`/`unvote`/`withdraw`. Resolves once the update lands; rejects with the host's `error` (`NOT_FOUND` when the key is missing/hidden, `FORBIDDEN` when the viewer isn't the author, or a belt/size rejection). Gated by the same `apps:storage:shared:write` scope as `append` — no new scope. The entry's `key` and vote/report totals are preserved; only the contributed `{ title, body?, data? }` value changes.

  The `createMockHost` SHARED backend now answers `SHARED_UPDATE` (author gate + `NOT_FOUND`/`FORBIDDEN`/`INVALID_VALUE`), so `dev:mock` exercises the full author-scoped update path locally.

## 0.19.0

### Minor Changes

- 110b5a6: Add the `generationSource` image-upload mode to `OPEN_IMAGE_UPLOAD` (mirrors civitai/civitai #3141).

  `@civitai/app-sdk/blocks` (contract):

  - `OPEN_IMAGE_UPLOAD` request gains an optional `purpose?: 'display' | 'generationSource'`. Absent/omitted ⇒ `'display'` (the host normalizes an unknown value to the safe moderated default), so an older SDK stays byte-compatible.
  - `IMAGE_UPLOAD_RESULT.selected` is now a UNION keyed by the requested purpose:
    - `'display'` (existing): the MODERATED `BlockUploadedImageInfo` (`{ imageId, nsfwLevel, contentRating, url }`) — unchanged.
    - `'generationSource'` (new): the UNSCANNED private img2img source `{ url, width, height }` (no imageId/nsfwLevel; the orchestrator scans it at generation time). Exported as `BlockGenerationSourceImageInfo` (an alias of the existing `BlockSourceImage` — `WorkflowBody.sourceImage`'s type).
  - New exported `BlockUploadPurpose` (`'display' | 'generationSource'`) mirroring the host's type.

  `@civitai/blocks-react` (hooks/mock):

  - `useImageUpload()` accepts an options arg `useImageUpload({ purpose }?)`, typed by purpose via overloads: `purpose: 'generationSource'` → `open(): Promise<BlockGenerationSourceImageInfo | null>`; default / `'display'` → `open(): Promise<BlockUploadedImageInfo | null>`. The `purpose` is passed through on `OPEN_IMAGE_UPLOAD` (omitted for the default mode to keep the wire byte-compatible). Keeps the 10-min timeout + `selected ?? null` cancellation.
  - The inbound `IMAGE_UPLOAD_RESULT` validator now accepts BOTH result shapes (moderated OR `{ url, width, height }`).
  - `createMockHost` returns the canned result for the requested `purpose` (a `{ url, width, height }` for `generationSource`, the existing moderated result for `display`), with a new `cannedGenerationSourceUpload` scenario knob — so `dev:mock` works for both modes.
  - Bumps the `@civitai/app-sdk` peer dependency to `^0.19.0`.

## 0.18.0

### Minor Changes

- 99af8a4: Expose the Custom Generators platform seams to block apps.

  `@civitai/app-sdk/blocks` (contract):

  - `WorkflowBody.textToImage` gains optional `sourceImage?: BlockSourceImage` (`{ url, width, height }`) for img2img — Civitai-hosted image, SD-family checkpoints, page apps only; all server-enforced. New `BlockSourceImage` interface.
  - `WorkflowBody.textToImage` gains optional `sharedContentKey?: string` — the shared-storage key the server resolves to the content author for attribution.
  - New `OPEN_IMAGE_UPLOAD` / `IMAGE_UPLOAD_RESULT` message pair (host-mediated block image upload) + `BlockUploadedImageInfo` (`{ imageId, nsfwLevel, contentRating, url }`), added to the inbound message validator.
  - `BlockResourceInfo` widened with the public recommended-settings projection: `strength?`, `minStrength?`, `maxStrength?`, `trainedWords?`, `clipSkip?` (mirrors the host's `SafeGenerationResource`).
  - `SharedStorageValue` gains an optional opaque `data?: unknown` (threaded through `SHARED_APPEND`).

  `@civitai/blocks-react` (hooks/REST):

  - New `useImageUpload()` hook (drives `OPEN_IMAGE_UPLOAD`).
  - New `useGenerationResources()` hook + pure `buildGenerationResourcesUrl` / `responseToResources` builders for `GET /api/v1/blocks/generation-resources` (rehydrate picked resources by version id, ≤30 cap).
  - `useSharedStorage().append` accepts the generic `{ title, body?, data? }` value.
  - `createMockHost` answers `OPEN_IMAGE_UPLOAD` and echoes shared-storage `data`, so `dev:mock` / `dev:live` mirror prod.

## 0.17.0

### Minor Changes

- 18ef496: Sync the vendored App Block manifest schema + SDK constants with the canonical server-published schema (https://civitai.com/schemas/app-block/v1.json). Adds the three App Blocks Collections scopes `collections:read:self`, `collections:write:self`, and `collections:read:private` to `BLOCK_SCOPES` and the schema's `scopes` enum. All three are 3-segment, so the existing `BLOCK_SCOPE_PATTERN` already accepts them (no widening needed — that was the `apps:storage:shared:*` sync in #131). The schema↔`BLOCK_SCOPES` parity/drift-guard test and the `defineBlock` scope-acceptance tests are extended to cover the three additions. Purely additive for authors — these scopes are now declarable in a manifest and validated by membership; the server continues to gate them per-op (collection visibility/ownership + maturity clamp on read, self-bound actor on follow/write, explicit consent for `collections:read:private`).
- 4600603: Sync the vendored App Block manifest schema + SDK constants with the canonical server-published schema (https://civitai.com/schemas/app-block/v1.json). Adds the two 4-segment shared-storage scopes `apps:storage:shared:read` / `apps:storage:shared:write` to `BLOCK_SCOPES` and the schema's `scopes` enum, widens `BLOCK_SCOPE_PATTERN` to accept 4 colon segments (now only a format heuristic — membership is enforced against `BLOCK_SCOPES`), and adds the optional `category` manifest field backed by a new `BLOCK_CATEGORIES` const + `BlockCategory` type (the 7 marketplace categories). `defineBlock` now rejects a well-formed-but-unknown category and validates `category` against the canonical set. The schema↔`BLOCK_SCOPES` parity test is now a real drift guard (Set equality), extended to cover the category enum. Additive for authors; the only new rejection (`category` must be a known value) matches what the server already enforces.

## 0.16.0

### Minor Changes

- 688a835: Split OAuth endpoints (auth.civitai.com) from API endpoints (civitai.com) after the auth server breakout; add CIVITAI_AUTH_URL.

  The OAuth flow now lives on the standalone auth hub. `buildAuthorizeUrl`, `exchangeCode`, `refreshToken`, and `revokeToken` default `baseUrl` to `https://auth.civitai.com`, while `fetchMe` (`/api/v1/me`) and `fetchBuzzAccount` (buzz tRPC) stay on `https://civitai.com`. The starters gain a `CIVITAI_AUTH_URL` env var and point their OAuth calls at it, keeping `CIVITAI_BASE_URL` for `/api/v1/me` and tRPC/buzz calls.

## 0.15.0

### Minor Changes

- 2809475: App Blocks **SHARED (app-global / cross-user) storage** — `useSharedStorage` + the `SHARED_*` message contract.

  - **`@civitai/app-sdk`**: adds the `SHARED_LIST / SHARED_GET_COUNT / SHARED_GET_COUNTS / SHARED_APPEND / SHARED_VOTE / SHARED_UNVOTE / SHARED_WITHDRAW` request/reply message types + the `SharedStorageValue` / `SharedStorageItemWire` types (the block↔host contract for the shared datastore). Publishing these is required for `@civitai/blocks-react`'s new hook types to resolve for consumers.
  - **`@civitai/blocks-react`**: new `useSharedStorage()` hook (`list` / `append` / `vote` / `unvote` / `withdraw` / `getCount` / `getCounts` over a per-app, cross-user store) + a `shared` scenario in `createMockHost` for local dev. Pairs with the civitai host bridge + server core.

## 0.14.0

### Minor Changes

- a7e43d3: App Blocks per-account Buzz (Phase 2 — SDK contract + hook). All additive and backward-compatible.

  `@civitai/app-sdk/blocks`:

  - New `BuzzAccountType` (`'blue' | 'green' | 'yellow'`) — the domain-clamped pools a block may spend from / read (no platform-internal `red`/`purple`).
  - Optional `WorkflowBody.accountType` — a _preference_ for which pool funds a generation; the host clamps it server-side. Rides through `useBuzzWorkflow().submit(body)` unchanged; omit for today's default funding order.
  - Optional `BlockWorkflowSnapshot.spentAccountType` — the primary funder (largest debit), which can be `blue`/free — populated by the host from the backend.
  - New `GET_BUZZ_BALANCE` (block→host) / `BUZZ_BALANCE_RESULT` (host→block) message pair to read the viewer's per-pool balance.

  `@civitai/blocks-react`:

  - New `useBuzzBalance()` hook — reads the viewer's `{ blue, green, yellow }` balance via the host bridge; fetches on mount, exposes `refetch`, `loading`, and `error`.

  Requires the civitai host to add a `GET_BUZZ_BALANCE` handler (Phase 3, parity-guard dependency) before the balance path works end-to-end.

- a563b08: Align the App Block manifest schema and `defineBlock` runtime checks to the now-published canonical schema at https://civitai.com/schemas/app-block/v1.json (the single source of truth shared by the server validator and the `civitai` CLI).

  - The vendored `schemas/app-block/v1.json` is now a byte-identical copy of the canonical (was a stale, divergent draft-07 copy), and a CI drift-check (`scripts/check-canonical-schema.sh` / `pnpm check:schema`) fails on any difference so it can't silently diverge again.
  - `defineBlock` now enforces the canonical `blockId` rule: `/^[a-z][a-z0-9-]*[a-z0-9]$/`, length 3–40 (DNS-subdomain-safe, since the blockId becomes `<blockId>.civit.ai`) — tightened from the previous `/^[a-z0-9-]{3,64}$/`.
  - `defineBlock` now validates `scopes` by **membership** in the canonical 10-scope enum (`BLOCK_SCOPES`), matching how the schema validates them — a well-formed but unknown scope (e.g. `models:read:all`) is now rejected. The `domain:verb:target` pattern is kept only as an error-message helper.

  BREAKING-ish for authors: this can reject manifests that previously passed `defineBlock` — specifically blockIds that are 41–64 chars, start with a digit/hyphen, or end in a hyphen, and any scope not in the approved set. These would have been rejected server-side anyway; the SDK now surfaces them at `pnpm dev` time.

### Patch Changes

- ec5afff: Add the `apps:storage:read` / `apps:storage:write` block scopes (W4 KV datastore) to `BLOCK_SCOPES`. The convenience map was missing them, so authors had no `BLOCK_SCOPES.APPS_STORAGE_*` constant for the per-app storage scopes even though the server accepts them. A new test pins `BLOCK_SCOPES` to the server's canonical block-scope set to catch future drift.
- 04a591f: Add TSDoc (summary + `@example`) to the public API surface so usage surfaces in
  the editor exactly when an agent/dev writes the call.

  - `@civitai/blocks-react`: examples on every exported hook (`useBlockContext`,
    `useBlockResize`, `useBlockToken`, `useBlockSettings`, `useBuzzWorkflow`,
    `useBuzzPurchase`, `useAppStorage`, `useCheckpointPicker`, `useResourcePicker`,
    `useCivitaiNavigate`, `useRequestSignIn`, `useRequestConsent`,
    `useBlockAnalytics`) plus the `/ui` `Button` and `Modal` components. Examples
    mirror the README so docs and tag stay in sync.
  - `@civitai/app-sdk`: examples on the most-called exports — `defineBlock`, the
    OAuth functions (`generatePkce`, `buildAuthorizeUrl`, `exchangeCode`,
    `refreshToken`, `revokeToken`, `fetchMe`), the orchestrator helpers
    (`createOrchestratorClient`, `buildTextToImageBody`, `estimateWorkflow`,
    `submitWorkflow`, `getWorkflow`, `pollWorkflow`, `isTerminal`,
    `extractImageUrls`), and the scopes helpers (`hasScope`, `scopesFromBitmask`,
    `bitmaskFromScopes`, `getScopeLabel`).

  No runtime or API-shape changes — documentation only (now emitted into the
  shipped `.d.ts`). Also corrects a README OAuth example that read a non-existent
  `balance` field off `fetchMe`'s `unknown` return.

## 0.13.1

### Patch Changes

- f20d590: docs: repoint the App Blocks README link to the real guide

  The `blocks/*` row linked "Civitai App Blocks" at the bare
  `developer.civitai.com` dev portal, which has no App Blocks content. Point it at
  the public "Build your first App Block" guide in this repo so readers land
  somewhere that actually documents App Blocks.

## 0.13.0

### Minor Changes

- 37d8465: Add color-domain maturity to the App Blocks contract. `BlockInitPayload` now
  carries optional `domain` (`green`|`blue`|`red`|`null`) and `maxBrowsingLevel`
  (an authoritative browsing-level bitmask) projected by the host (civitai #2670).
  Adds a `browsingLevel` module: per-level `BrowsingLevel` bit constants (mirroring
  the server `NsfwLevel`), `SFW_LEVELS`/`NSFW_LEVELS` flags, and pure
  `isSfwCeiling(maxBrowsingLevel?)` / `isLevelAllowed(level, maxBrowsingLevel?)`
  helpers that derive SFW from the bitmask (policy stays server-side) and
  **fail-closed to SFW** when the ceiling is absent/non-finite. Additive only.

## 0.12.0

### Minor Changes

- f600390: Add `modelName` + `versionName` to `BlockResourceInfo` (the PAGE resource picker
  result that `useResourcePicker` resolves to + the `RESOURCE_PICKER_RESULT`
  payload). These are the public display names of the user-picked resource, so a
  block can render the chosen Checkpoint/LoRA by name instead of `#<id>` — mirrors
  the names `BlockCheckpointInfo` (the model-slot/checkpoint picker) already
  carries. The host projection in civitai/civitai's `PageBlockHost.tsx` is updated
  in lockstep.

## 0.11.0

### Minor Changes

- 6ba78fa: Add the PAGE resource picker (Design 1 — host-chrome): `useResourcePicker()` +
  the `OPEN_RESOURCE_PICKER` / `RESOURCE_PICKER_RESULT` message pair.

  This generalizes the existing model-slot `OPEN_CHECKPOINT_PICKER` /
  `useCheckpointPicker` flow to App Block PAGES, and widens it from Checkpoint-only
  to a typed allowlist — v1 accepts `'Checkpoint' | 'LORA'` only
  (`BlockResourcePickerType`). The block asks the host to open its OWN native
  resource modal as host chrome; the user searches in host chrome (NOT the iframe);
  the host returns ONLY the single chosen resource as the narrow `BlockResourceInfo`
  (`{ versionId, modelId, baseModel, modelType }`). The iframe never receives the
  catalog, a list, or any resource it didn't pick.

  `@civitai/app-sdk` additions: `BlockResourceInfo`, `BlockResourcePickerType`, and
  the two message variants. `@civitai/blocks-react` adds `useResourcePicker()`
  whose `open({ resourceType, baseModelGroup? })` resolves with the chosen
  `BlockResourceInfo` or `null` when the user dismissed.

  Discovery only: the returned `versionId` is a hint, never an entitlement — feed
  it into `body.modelVersionId` (Checkpoint) or `body.additionalResources` (LoRA)
  and the host re-validates every id server-side at estimate/submit (the page gate

  - orchestrator belt). Purely additive and backward-compatible. The host side
    ships in civitai/civitai (`PageBlockHost` `OPEN_RESOURCE_PICKER` handler); a block
    can consume this hook once a version of these packages is published.

## 0.10.0

### Minor Changes

- 1790749: Add optional `additionalResources` (LoRA) field to the `WorkflowBody` block→host
  contract. Mirrors civitai's `blockWorkflowBodySchema` (PRs #2640/#2641): an
  optional array of `{ modelVersionId: number; strength?: number }` (max 5 entries;
  strength in `[-1, 2]`, server-defaulted to 1) layered on top of the checkpoint
  `modelVersionId`. The server is LoRA-only for additional resources and enforces
  base-model-family compatibility + per-resource entitlement before any Buzz spend.

  Purely additive and backward-compatible — existing checkpoint-only bodies that
  omit the field still type-check, and the host already forwards the block body
  verbatim so no host change is required. `@civitai/blocks-react` consumes
  `WorkflowBody` by reference (`useBuzzWorkflow().submit / .estimate`), so blocks
  can now pass LoRAs through with full type safety.

## 0.9.0

### Minor Changes

- Add the `REQUEST_SIGN_IN` block→host message (anonymous conversion). New
  variant on the `BlockToParentMessage` union with payload `{ returnUrl?: string }`.
  A block rendered for a logged-out viewer (`BLOCK_INIT.viewer === null`) sends
  this to ask the host to start civitai.com's login flow when the user clicks an
  action that needs auth/money (e.g. Generate). The host validates it like every
  inbound message (origin + `event.source` pinned, only honored after
  `BLOCK_READY`) and sanitises `returnUrl` to a same-origin in-app path,
  defaulting to the current page when omitted.

- Add the `REQUEST_CONSENT` block→host message (lazy consent). New variant on the
  `BlockToParentMessage` union with payload `{ scopes?: string[] }`. A block
  rendered for a LOGGED-IN viewer whose token is missing a consent-gated scope
  (e.g. `ai:write:budgeted` / `buzz:read:self` were withheld at mint because the
  viewer hasn't granted them yet) sends this to ask the host to open its consent
  UI when the user clicks an action that needs that capability — instead of
  prompting on load. The host already knows the missing scopes (from the mint
  response), so `scopes` is an optional advisory hint. Fire-and-forget — on grant
  the host re-mints and pushes a `TOKEN_REFRESH` carrying the now-granted scopes;
  the block observes the new scope and retries.

## 0.8.0

### Minor Changes

- e6e3858: Add `fetchBuzzAccount` helper (and `BuzzAccount` / `BuzzAccountType` types) to
  read the OAuth-authenticated user's Buzz balance. `/api/v1/me` does not
  include balance — it lives behind the `buzz.getUserAccount` tRPC procedure
  and requires the `BuzzRead` scope. Exported from `@civitai/app-sdk` and
  `@civitai/app-sdk/oauth`.

### Patch Changes

- 13ba162: Refresh the published READMEs for the App Blocks packages (these ship in the
  tarballs via `files`). `@civitai/app-sdk` gains an "App Blocks contract"
  section (message/transport protocol, `BLOCK_INIT` shape, `defineBlock`
  validator rules, version compatibility). `@civitai/blocks-react` documents
  every hook with a minimal snippet, the `/ui` `SettingsForm` subexport, the
  `useBuzzWorkflow` status semantics, and the self-set `data-theme` requirement;
  it also fixes the quick-start `submit()` snippet (full `WorkflowBody`, not
  `{ prompt }`) and lists all ten hooks (was eight). `@civitai/blocks-cli`
  clarifies that `deploy` is preflight-only and maps the commands to the
  `/apps/submit` review flow. No code changes.

## 0.6.0

### Minor Changes

- Add `@civitai/app-sdk/blocks` subpath: framework-agnostic contract for Civitai App Blocks.

  - `defineBlock(config)` validates a `BlockManifestV1` at startup and returns it unchanged. Enforces the immutable-blockId pattern, integer `iframe.minHeight` / `iframe.maxHeight` (matching the JSON schema), blocks `allow-same-origin` / `allow-top-navigation` sandbox flags (including the `-by-user-activation` and `-to-custom-protocols` variants), requires HTTPS iframe src (with a localhost escape hatch for dev — `localhost`, `*.localhost`, `127.0.0.1`, `[::1]`), and rejects PascalCase scope strings with a pointed error message.
  - `BLOCK_SCOPES` / `BlockScope` / `BLOCK_SCOPE_PATTERN` — colon-separated lowercase block-scope strings, distinct from the OAuth `TokenScope` bitmask.
  - Typed postMessage protocol (`ParentToBlockMessage`, `BlockToParentMessage`, `BlockInitPayload`, `isMessage()` narrowing helper, `WrappedToken` shared by `BLOCK_INIT` / `TOKEN_REFRESH` / `TOKEN_REFRESH_RESPONSE`) for hosts and block runtimes to share. `TOKEN_REFRESH` is the host-pushed rotation message (no `requestId`); `TOKEN_REFRESH_RESPONSE` is the reply to a block-initiated `REQUEST_TOKEN` (optional `requestId`). Both carry the same wrapped-token shape.
  - Manifest + context types: `BlockManifestV1`, `BlockContext`, `ModelSlotContext` (the concrete narrowing for `model.sidebar_top` / `.below_images` / `.actions_extra`), `BlockToken`, `BlockSettings`, `ViewerInfo` (signed-in viewer only — `BlockInitPayload.viewer` is `ViewerInfo | null` so anon is explicit), `Theme` (`'light' | 'dark'`), `BlockWorkflowSnapshot`, etc.
  - Aligned with civitai/civitai's `src/components/AppBlocks/types.ts`: same `BLOCK_INIT` field layout, same scope strings, same viewer/theme shapes.
  - `schemas/app-block/v1.json` JSON Schema (draft-07) ships with the package and is also exported via the `./schemas/app-block/v1.json` subpath for offline validation.

  React hooks and the iframe transport ship in a follow-up package — this subpath stays runtime-agnostic.

- Manifest-driven settings (W3 v0): `ManifestSettings`, `SettingField`, and per-widget field types (`NumberSettingField`, `StringSettingField`, `BooleanSettingField`) under `@civitai/app-sdk/blocks`. Each field declares `scope: 'publisher' | 'viewer'`, a widget hint (`number | slider | toggle | text | textarea | select | resource_picker`), and optional `requires_scope` gating. Manifests now declare their settings shape directly; the host renders the UI generically.

- App Storage KV substrate (W4 v0): five new message pairs for host-mediated KV storage under `@civitai/app-sdk/blocks` — `APP_STORAGE_GET` / `APP_STORAGE_GET_RESULT`, `APP_STORAGE_SET` / `APP_STORAGE_SET_RESULT`, `APP_STORAGE_DELETE` / `APP_STORAGE_DELETE_RESULT`, `APP_STORAGE_LIST` / `APP_STORAGE_LIST_RESULT`, `APP_STORAGE_QUOTA` / `APP_STORAGE_QUOTA_RESULT`. All requests carry a `requestId` for correlation; responses include either a `value`/`keys`/`quota` payload or a typed `error`.

## 0.5.0

### Minor Changes

- `autoClaim` field added to `BlockWorkflowSnapshot` so hosts can signal an in-flight daily-boost claim during `submitWorkflow`.

## 0.4.0

### Minor Changes

- `clipSkip` added to `ShowcaseImage` and `BlockTextToImageParams` (textToImage discriminated union).

## 0.3.0

### Minor Changes

- `ShowcaseImage` type + `ModelSlotContext.showcaseImages`. `WorkflowBody` narrowed to a typed `textToImage` discriminated union. `useCheckpointPicker` contract.

## 0.2.0

### Minor Changes

- b3a73a7: Add `imageGen` step support and discoverable workflow step catalog.

  - **`buildImageGenBody(input, opts)`** — body builder for the `imageGen` step type (Nano Banana, Gemini, GPT-Image, Flux.1 Kontext, Flux.2, Seedream, Grok, fal, etc.). Reference images go in `input.images: [...]`. Per-engine input is pass-through so new fields work without an SDK release.
  - **`buildWorkflowBody(step, opts)`** — generic single-step envelope builder. Use when no dedicated `build*Body` exists for your step `$type`.
  - **`WORKFLOW_STEP_TYPES`** + **`WorkflowStepType`** — in-code catalog of every workflow step type the orchestrator accepts, with one-line descriptions. Removes the need to read the OpenAPI spec to find the right `$type`.
  - **`IMAGE_GEN_ENGINES`** + **`ImageGenEngine`** — catalog of the closed-source image-gen engines that the `imageGen` step accepts (`google`, `gemini`, `openai`, `flux1-kontext`, `flux2`, `seedream`, `grok`, `fal`, `wan`, `sdcpp`, `comfy`).
  - **`ImageGenInput`** — pass-through input type for `buildImageGenBody`.

All notable changes to the published SDK package are recorded here.
Maintained automatically by [changesets](https://github.com/changesets/changesets) — see
[`.changeset/README.md`](../../.changeset/README.md) for how to add an
entry.

## 0.1.0

Initial public release.

OAuth (PKCE + token exchange + refresh + revoke), encrypted-cookie session
helpers (`sealCookie` / `unsealCookie`, AES-256-GCM), scope bitmask helpers,
and the orchestrator client factory + `pollWorkflow` / `estimateWorkflow` /
`submitWorkflow` / `getWorkflow` helpers. Subpath exports: `/oauth`,
`/scopes`, `/cookies`, `/orchestrator`.

Powers the four starter templates under
[`civitai/civitai-app-starters/starters/*`](https://github.com/civitai/civitai-app-starters/tree/main/starters).
