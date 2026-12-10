# @civitai/blocks-react

## 0.91.0

### Minor Changes

- d13cd29: `BlockGatedImage`: a `visible` entry can carry `reason: 'above_app_rating'`. The host sends it only to the image's author, on their own published image rated above the app's content rating, which every other viewer gets as `hidden`. `@civitai/blocks-react` accepts it on a rated entry, rejects it alongside `ratingPending`, and drops an unknown `reason` instead of failing the batch.

## 0.90.0

### Minor Changes

- 64f0f5b: `BlockWorkflowSnapshot.cost` gains an optional `quoted?: number | null`: the orchestrator's quote for the generation, without the app fee, beside `total`, which is what the host reserves. They differ when a declared amount floors the reservation above the quote: a pass-through `step` with `maxBuzz: 250` quoted at 125 Buzz estimates as `{ total: 250, quoted: 125 }`, and settles at 125. Show `quoted + (authorFee ?? 0)` as the price when `quoted` is a number.

  It is sent on the `estimate()` (and `estimateBatch`) result of a pass-through `step`, a registered `step` and a `workflow` body by a host that supports it. It is `null` on a pass-through estimate the host could not quote, and absent everywhere else, including from an older host. Nothing changes for an app that does not read it.

  `@civitai/blocks-react`:

  - The inbound snapshot validator accepts `cost.quoted` as `null` or a finite number ≥ 0. A snapshot carrying any other value is rejected, the same rule `cost.authorFee` has.
  - The mock host's estimate now matches the real host. **Behaviour change:** a pass-through `step` estimate's `total` is `max(maxBuzz, costPerGen)`, the reservation, where it used to be `costPerGen`, and `quoted` carries `costPerGen`. Registered-`step` and `workflow` estimates also carry `quoted`. `generation.authorFee: false` (`?authorFee=off`) leaves `quoted` out, so you can test how your app handles an older host.

  `@civitai/sdk`: the workflow types copy picks up the field.

## 0.89.3

### Patch Changes

- 87367e2: Docs: a "Paid jobs: price, finishing, retries" note. `maxBuzz` on a `kind: 'step'` body is the least the host reserves, not a spend ceiling (the limit is `page.buzzBudgetPerGen`, reported by an estimate's `overBudget`); show "Finishing…" until the job's status is final (a finished job waiting for its rating reads `'processing'`) and never submit it again; mint one `idempotencyKey` per thing the viewer asked for and reuse it on every retry. The `WorkflowBodyPassThroughStep` JSDoc no longer calls `maxBuzz` the app's spend knob.

## 0.89.2

### Patch Changes

- 3353e5f: **An estimate says when its submit would be refused for budget: `BlockWorkflowSnapshot.overBudget` and `.budget`.** Additive and optional. Mirrors civitai/civitai#10971.

  civitai.com now adds `{ overBudget: true, budget }` to a pass-through `step` or `kind: 'workflow'` estimate whose submit is certain to be refused with `insufficient buzz budget`, and no viewer-confirmable `stepQuote` applies. `budget` is the limit `cost.total` was judged against: the token's per-call budget for a step, the whole-workflow ceiling for a workflow. The estimate still resolves with its price; show the flag beside it and do not offer to spend. A page app's per-call budget comes from its manifest's `page.buzzBudgetPerGen`, clamped to the platform cap (5,000), so declare it well above the largest single job the app submits; a step above that cap, or a `kind: 'workflow'` above its per-call limit, cannot run from an app whatever the manifest declares.

  - `@civitai/app-sdk/blocks` adds `BlockWorkflowSnapshot.overBudget?: true` and `BlockWorkflowSnapshot.budget?: number`.
  - `@civitai/sdk` picks up the same fields through its generated copy of the workflow types.
  - `@civitai/blocks-react`: the README's confirmed-step section names the flag. No code change.

  Both fields are absent when the job fits, on every other estimate kind, and on a host that predates civitai/civitai#10971, so nothing changes for code that does not read them.

## 0.89.1

### Patch Changes

- 56dba27: Docs: a published block is now framed at its own origin, `https://<blockId>.civit.ai`, where web storage works. The README storage sections and doc comments now name the frames that are still opaque: moderator review, and an unverified block that declares an `apps:storage:shared:*` scope. The safe-storage shim is still needed in those frames. The nested-document notes no longer assume an opaque origin. The `fetchNestedDocument` network-error message now says a URL cross-origin to the block's frame needs `Access-Control-Allow-Origin`.

## 0.89.0

### Minor Changes

- b807a01: **`useViewer().viewer.image` and `useBlockContext().viewer.image`: the viewer's avatar.** It's shape-checked at the trust boundary. A malformed value is dropped and the rest of the reply is still delivered. `createLiveHost` (`dev:live`) forwards the avatar from `/api/v1/blocks/me` onto `BLOCK_INIT.viewer.image`, as production does. Additive.

## 0.88.0

### Minor Changes

- 7e4c2c8: **A hook that throws for a rate-limited call now carries the limit on the error: `rateLimitOf(err)`.** Additive: every error keeps its class, `name` and `message`.

  The host's `rateLimit` retry metadata (which limit, when to retry and, for a limit that publishes them, its counts) used to be dropped when a hook turned a refused reply into an exception. It is now kept:

  - **New `rateLimitOf(err)`** returns the `RateLimitMeta` on any error a hook threw or set as its `error`, or `undefined`. It reads `err.rateLimit`, so it also works on `@civitai/sdk`'s `BridgeError`.
  - **The workflow errors declare it.** `WorkflowEstimateError`, `WorkflowSubmitError`, `WorkflowCancelNotIssuedError` and `BatchEstimateError` gain `rateLimit?: RateLimitMeta`. For the first three it is copied from the snapshot's `rateLimit`; for `BatchEstimateError` it comes from the whole-call error reply.
  - **Every other hook keeps it too** (including `useOutputUnlock`). The plain `Error`s and per-hook error classes that the bridge hooks throw or set from an error reply now carry the reply's `rateLimit` as an own property. Read it with `rateLimitOf(err)`.
  - **Workflow snapshots are validated.** A malformed `snapshot.rateLimit` is removed and the rest of the snapshot is delivered. A valid one keeps only its known fields.
  - The `RateLimitMeta` type is re-exported from `@civitai/app-sdk/blocks` as a type only, so the `@civitai/app-sdk` peer floor is unchanged.

  On a host that sends no `rateLimit`, the errors are exactly what they were before and have no `rateLimit` property at all.

## 0.87.0

### Minor Changes

- d77e9b7: **The transport snapshot carries `BLOCK_INIT.appData` and the token's `kind`, so `@civitai/sdk` built on this transport can use the app-data service.** `@civitai/sdk` 0.32 sends `app.storage` to the app-data service when the host puts `appData: { url, slug }` in `BLOCK_INIT`, and only while the frame holds a block token (`token.kind === 'block'`). An app that hands this package's transport to the SDK (`initialize({ transport })` reading `getSnapshot()`) lost both fields, so its storage always used the site's routes.

  - `BlockSnapshot.appData` is set only for the exact `{ url, slug }` shape with a plain `https:` URL and a slug in the service's grammar, which is the check `@civitai/sdk` applies. Any other value leaves the key off. Nothing in this package acts on it.
  - `appData` is not attached when the host marks the frame `storageMode: 'local-preview'`, so a local preview still wins over the service, as it does in `@civitai/sdk`.
  - `BlockSnapshot.token.kind` is set when the host sends `'block'` or `'oauth'`, at init and on every token refresh. A refreshed token without a recognised `kind` has none, so an earlier `kind` is never kept. civitai.com's host already sends `kind`, so **`useBlockContext().token`, `useBlockToken()` and the snapshot's token now carry a `kind` key**. Code that serialises a token, or compares tokens deeply (a snapshot test or `toEqual` against a literal, for example), will see the new key.
  - `@civitai/sdk` built on this transport can now tell which kind of token it holds. Besides service mode, three existing SDK branches that depend on the kind now apply to these apps; before, none of them ran here:
    - A site API `401`/`403` outside `blocks/*` under a block token gets the SDK's block-token advice appended to its message (`explainApiRefusal`).
    - A workflow `401` under an OAuth token gets the SDK's OAuth advice appended (`explainWorkflowRefusal`).
    - **A behaviour change, not just a message:** `app.orchestration` calls made while the frame holds a block token are now refused by the SDK BEFORE any request, with a `CivitaiError` explaining the OAuth opt-in. Before, the request went out and the orchestrator answered `401` (`ApiError`). The orchestrator does not accept a block token, so these calls failed either way. Only how they fail changes.
  - New exported types: `AppDataService`, `SnapshotToken` (`BlockToken` plus the optional `kind`) and `SnapshotTokenKind`.

## 0.86.0

### Minor Changes

- 263bc18: **`useSaveImage()` and `createMockHost` handle a `{ bytes }` save of a binary glTF (`.glb`) or binary FBX (`.fbx`) 3D model.** The hook's pre-send cap is now 100 MiB for a buffer that starts like one (before, a model over 50 MiB never reached the host), and `createMockHost` checks models with `@civitai/app-sdk/save-model3d`, loaded on the first model save. The rules, caps and refusal strings are in the README under `useSaveImage()`, "`{ bytes }` holding a 3D model".

## 0.85.1

### Patch Changes

- 715cb0c: **`useBuzzWorkflow().submit()` reuses the idempotency key when a failed submit is retried with the same input.** Before, `submit()` minted a new key on every call that did not pass one. A block whose "try again" called `submit(body)` again after a timeout or an error therefore sent a new key, and when the first attempt had in fact reached the host (a lost reply, for example), the viewer was charged twice.

  - **Same input** means the same body as canonical JSON: object keys sorted at every depth and `undefined`-valued keys dropped. A body holding anything that is not plain JSON (a `Map`, `Date`, class instance, `bigint`, non-finite number and so on) never counts as the same input, so it gets a new key as before.
  - **Failed** means `submit()` rejected after the request was sent with an unknown outcome: a timeout, a transport error, or a `WorkflowSubmitError` with code `'exception'`. A `'workflow-failed'` rejection is a definite outcome that the host stores and would only replay, so it is treated like a resolved reply: the next submit, even of the same input, gets a new key and really runs again. Pass your own key if you want a retry to replay instead.
  - A new input, or any submit after the remembered key's submit succeeded, gets a new key.
  - A key you pass in `options.idempotencyKey` is always the one sent. It does not replace the remembered key and is not replaced by it.
  - The hook remembers only the most recent failure, per hook instance. Pass your own key when retries can interleave with other inputs or cross a remount.
  - `estimate()` still sends no key.

## 0.85.0

### Minor Changes

- 4efa436: **A moderator's review preview sees the block's errors.** When the host lists `blockErrors:v1` in `BLOCK_INIT.capabilities` (civitai.com does on its review preview), `IframeTransport` forwards uncaught errors, unhandled promise rejections and `console.error` calls to the host as non-fatal `BLOCK_ERROR`s carrying `source`, `stack` (when there is one) and `at` (epoch ms). It is the forwarding `@civitai/sdk` does from 0.29.0, with the same limits: messages and stacks redacted (JWT-shaped strings, `Bearer …`, the frame's own token) and truncated to 2,000 / 4,000 characters, a repeat within 10 s dropped, and at most 20 a minute.

  - `console.error` still reaches the console first, unchanged. Nothing is swallowed.
  - Every other host, and every production embed, sends nothing new.
  - The civitai.com review page currently tells a moderator that a `@civitai/blocks-react` app does not report other errors. It needs its own update to recognise a version of this package that does.

## 0.84.0

### Minor Changes

- 92bce0e: **Share a viewer-picked upload with your app's other viewers.** `useImageUpload({ share: true })` (display uploads, blocking or `asyncScan`) sends `share: true` on `OPEN_IMAGE_UPLOAD`. The host tells the viewer in its upload dialog, before they pick a file, that the image will be visible to the app's other viewers once Civitai has scanned it. The server then records your app, from the verified block token, on the image. Your app's gated image read (`useGatedImages`) returns it to other signed-in viewers once it is scanned. Shared uploads are held to SFW (PG / PG13) and clamped to each viewer's own browsing level. `open()` resolves with `shared: boolean` (new `BlockSharedUploadImageInfo` / `BlockSharedPendingImageInfo` types, and an optional `shared` on `IMAGE_UPLOAD_RESULT`): `true` only when the host reports the server recorded the share, `false` otherwise, including on a host that predates sharing. Without `share` (the default) nothing changes: the upload stays private to the uploader, and the message is byte-identical to before. `share` is ignored for `generationSource` and `trainingData`. The host's no-token refusal (`no block token`) of a shared upload makes `open()` reject with the host's error rather than resolve `null`; its review-mode and pre-handshake refusals reply as a dismiss, so `open()` resolves `null` there. `createMockHost` gains `cannedImageUploadShared` (default `true`) and `imageUploadShareRefused` to exercise the shared, not-shared and refused replies, and `createLiveHost` answers a shared upload with the host's dismiss shape, `shared: false`. A host that predates the field ignores it, so the upload is not shared there. The pinned `./blocks` export count moves from 242 to 244.

## 0.83.0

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

## 0.82.0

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

## 0.81.0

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

## 0.80.1

### Patch Changes

- 117e480: Document the generation refusals a host sends that had no README row, and declare the inline-graph ones.

  - `KnownBlockWorkflowErrorCode` gains `'inline-node-refused'` (an inline `customComfy` graph uses a node the host does not run inline; civitai#8488), `'not-api-format'` and `'model-filenames'` (the two `checkComfyGraph` codes the host also refuses an inline graph with). The host already sends all three; the field stays an open string, so keep a `default` branch.
  - `@civitai/blocks-react` README: a new `errorCode` table under `useBuzzWorkflow()` for `'source-scan-pending'` (civitai#8405) and the three inline-graph codes, each with the host's `error` text and what to do.

## 0.80.0

### Minor Changes

- 4cc9e40: `useSaveImage({ bytes })` can save a `.zip` (e.g. an image dataset with caption files): a buffer that starts like a zip is held to a 256 MiB cap instead of 50 MiB before sending, and the host validates the archive (entry types png/jpg/jpeg/webp/txt/json/csv, safe paths, UTF-8 names as JSZip writes them, no duplicates, stored or deflate, matching CRC-32s, an allow-list of extra fields, no encryption or zip64, at most 10,000 entries and 1 GiB uncompressed) and saves it as `<name>.zip`. `createMockHost` runs the same validator and reports `application/zip` through `onSaveBytes`. **Build zips with `DEFLATE`** (JSZip `compression: 'DEFLATE'`), **or without `streamFiles` if entries are stored uncompressed.** An uncompressed entry written with `streamFiles` has no size in its header, so it is refused if its bytes contain a zip header signature (`PK\x03\x04` / `PK\x07\x08`) — which random image data does in roughly 1 in 8 files of 256 MiB; the refusal says the same (`… save it with DEFLATE or without streamFiles`). Behavior change: a `bytes` payload that STARTS with `PK\x03\x04` (or `PK\x05\x06`) is now handled as a zip — validated, and refused with the zip's reason if it is not a valid one — where before it was classified as text (and saved as `.txt` if it was valid UTF-8 without NUL). Needs a host with civitai/civitai#8420; an older host refuses a zip with `file type is not allowed` (or `file exceeds the maximum save size` over 50 MiB).

  `@civitai/app-sdk`: new subpath `@civitai/app-sdk/save-zip` — the zip validator (`validateSaveZip`, `verifySaveZipInflate`, `looksLikeSaveZip`, `SAVE_ZIP_MAX_BYTES`, `SAVE_ZIP_LIMITS`, `SAVE_ZIP_ALLOWED_EXTENSIONS` and the `SAVE_ZIP_*_ERROR` strings). It is the one copy: the civitai.com host and `createMockHost` both import it. `verifySaveZipInflate(bytes, deflated, signal?)` takes an optional `AbortSignal` and rejects with `SaveZipVerifyAbortedError` when it fires (a caller's deadline, not a verdict on the zip); it feeds the inflater 16 KiB at a time (`SAVE_ZIP_INFLATE_SLICE_BYTES`), which bounds output produced past a lying entry's declared size. Dependency-free; needs `DecompressionStream` (browsers, Node >= 18) for the inflate check.

  `@civitai/blocks-react`: the `@civitai/app-sdk` peer floor is unchanged (`>=0.57.0`), and `import '@civitai/blocks-react'` / `'@civitai/blocks-react/testing'` still load on any app-sdk it admits. Only `createMockHost`'s zip validation needs `@civitai/app-sdk` >= 0.85.0: it loads `@civitai/app-sdk/save-zip` on the first zip save, and on an older app-sdk that save rejects with `createMockHost validates a zip with @civitai/app-sdk/save-zip, which needs @civitai/app-sdk >= 0.85.0`.

## 0.79.0

### Minor Changes

- df49241: Publish consent in an import's source (civitai/civitai#7586). A create, put, counter, mark or unmark through `app.storage.collection(name, { from })` into one of the source's SHARED collections needs the viewer's `apps:storage:publish` grant IN THE SOURCE APP. Needs the civitai.com release that serves imports and this prompt.

  `@civitai/sdk`: when the source refuses such a write `consent_required` with `details: { scope: 'apps:storage:publish', from }`, `app.storage` asks the host once (`REQUEST_CONSENT { scopes: ['apps:storage:publish'], from }`) and sends the same call once more on the next host-pushed `TOKEN_REFRESH` — the grant is the source's, so the token's scopes do not change. That push follows an Allow but can also be the host's routine re-mint ("Not now" sends nothing), so the retried write's result is the authority; a `TOKEN_REFRESH_RESPONSE` to a `getToken({ fresh: true })` never counts. "Not now" (no push within 60 s) and `CONSENT_UNAVAILABLE` reject with the first refusal, a refused retry rejects with its own (second) refusal, and nothing is asked or retried again; a caller abort during the wait rejects with the abort. A delete never asks. `GrantOptions` gains `from`, so `app.requestGrants(['apps:storage:publish'], { from })` asks for it directly — `true` on that push, `false` on `CONSENT_UNAVAILABLE` or after 60 s by itself; any other scopes with `from` resolve `false` without asking, as does a local preview or a sign-in session. `IframeTransport` now also delivers a host-pushed `TOKEN_REFRESH` to `on('TOKEN_REFRESH')` subscribers, after applying it. `DocumentStorageOptions` gains `requestGrants`. `createFakeStorage` gains `requestGrants`, the host's prompt: `true` records the grant in that source.

  `@civitai/app-sdk`: the `REQUEST_CONSENT` payload carries `from?: string`.

  `@civitai/blocks-react`: `useRequestConsent()` accepts `from`; the mock and live dev hosts answer a `from` request with `CONSENT_UNAVAILABLE` (`ungrantable`, `['apps:storage:publish']`), since neither has another app to grant it in.

## 0.78.1

### Patch Changes

- edc314a: `useResourceFile` docs: correct the retry guidance, and define `dev:mock`.

  - `ResourceFileError` no longer calls `parse-failed` terminal. It is also the host's catch-all for a network error, a failed fetch, its 110 s deadline or a transient storage failure, so one retry is worth it.
  - `unauthorized` now says what to do: offer sign-in with `useRequestSignIn()`. The page reloads signed in, the block re-inits, and the hook fetches again on mount.
  - The retry example says `parse-failed` is worth at most one retry and must not join its unbounded `busy` / `rate-limited` loop, which would re-download up to 32 MB every 2 s.
  - The README's "Only free, public versions are served" section now also says the owner can read their own non-public files and a version with downloads disabled, and that an archived or deleted model is `not-found` for everyone. The hook comment points there.
  - The README now defines `dev:mock` once, under "In a dev harness": it is the mock harness, which a starter runs with `npm run dev:harness` (it is not a script name).

## 0.78.0

### Minor Changes

- f4a7935: **`GET_RESOURCE_FILE`: read a resource file's parsed JSON (a workflow's graphs) over the bridge** — the SDK half of civitai/civitai-app-starters#664, phase 2.

  - `@civitai/app-sdk/blocks`: the `GET_RESOURCE_FILE { requestId, modelVersionId, fileId? }` → `RESOURCE_FILE_RESULT { requestId, file } | { requestId, error }` message pair, and the types `BlockResourceFile` (`{ meta, entries, truncated }`), `BlockResourceFileMeta`, `BlockResourceFileEntry` (`{ path, format, graph }`), `BlockResourceFileEntryFormat` (`'ui' | 'api' | 'unknown'`) and `BlockResourceFileErrorCode`, a closed set: `not-found`, `forbidden`, `unauthorized`, `too-large`, `parse-failed`, `busy`, `rate-limited`.
  - `@civitai/blocks-react`: `useResourceFile(modelVersionId, fileId?)` → `{ file, loading, error, refetch }`, with `ResourceFileError` (`.code` from the closed set). It waits up to 120 s for the host (which downloads and unzips the file), and changing either id resets `file` and `error` before the new fetch. The reply validator drops an unknown code or a malformed file. Mock host: `resourceFile` (the canned reply; by default one UI-format graph) and `resourceFileError` (force a code; `setScenario({ resourceFileError: undefined })` clears it). `dev:live` refuses it with `parse-failed`.
  - `@civitai/sdk`: the host reply ledger lists `GET_RESOURCE_FILE`, so `BlockTransport.request()` settles it with `{ file }` instead of refusing it. No typed `app.host` wrapper yet.

  No block scope and no manifest change. Full-page app hosts only: the model-page slot does not answer it, and `dev:live` does not serve it. Only free, public versions are served — an unpublished draft or an early-access or paid version answers `not-found`, even for a viewer who bought it.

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

## 0.76.1

### Patch Changes

- b67884b: **The mock host now allows 8 `useUploadImageBytes()` uploads per 60 seconds, as the real host does.** The host raised its limit from 3 to 8 uploads per 60 seconds per page in civitai/civitai#5888. `createMockHost` (and so `dev:harness` and block tests) still refused the 4th upload with `busy`, so a block tested against the mock could not reach what production allows. The 80 MiB per 60 seconds budget and the 40 MiB per-file cap are unchanged, and the README and hook docs now say 8.

## 0.76.0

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

- 924d710: `createMockHost` now refuses a pass-through step body the real host refuses, so a block tested against the mock no longer goes green with a body production rejects. On `estimate`, each `useBatchEstimate` cell and `submit`, for a `kind: 'step'` body without a `step` id (its `input`) and for a `kind: 'workflow'` body (every step `input`, then `arguments`):

  - **Inline media** — a `data:image/…`, `data:video/…` or `data:audio/…` URI, or a raw base64 string of 4096+ characters, at any depth. The error names the first path in document order, e.g. `input.images[1] carries inline media (data URI/base64); pass a hosted url instead — …`, and names the upload hooks to use instead (the host's own wording).
  - **Too many values** — more than 262144 values across those fields, counted with one shared budget, is refused outright (fail-closed), even when the body is tiny in bytes.
  - **The byte cap** — `JSON.stringify(input).length` over 262144 on a `kind: 'step'` body, or the summed length of every step `input` and `arguments` on a `kind: 'workflow'` body (now with the host's own message). Not reported when inline media already refused the body — but, as on the host, once the strings already searched are past the cap no later string is read, so a photo AFTER an over-cap string gets the byte-cap refusal.

  The refusal has the real host's shape for a server validation failure: a `'failed'` snapshot with no `cost` whose `error` is the server's zod issue list. `estimate()` rejects with `WorkflowEstimateError` code `'failed'` and `submit()` with `WorkflowSubmitError` code `'exception'`; nothing is debited. It comes before the spend-scope check, as on the server.

## 0.75.0

### Minor Changes

- ae33f6c: **App reactions: a block can read and set the viewer's reactions on images it was served (scope `social:react:self`, civitai/civitai#6144).** A reaction made this way is a reaction on civitai.com: it pays the reactor and the image owner as the site's own button does, moves rankings, notifies, and draws on the same per-viewer quota. Apps may set `Like`, `Heart`, `Laugh` and `Cry`, never `Dislike`. Image is the only entity type.

  - **`@civitai/app-sdk`.** The `SET_ENTITY_REACTION` → `ENTITY_REACTION_RESULT` and `GET_ENTITY_REACTIONS` → `ENTITY_REACTIONS_RESULT` messages, as the host implements them: a write takes `{ entityType, entityId, reaction, reacted, ticket? }` (a desired state, not a toggle) and answers `{ entityType, entityId, reaction, reacted, changed, counts, viewerReactions, statsUnknown }`; a read takes `{ entityType, ids, tickets? }` (at most 100 ids) and answers `{ entityType, byId, unavailable }`, where `byId` is keyed by the id as a string and an id without a valid ticket is listed in `unavailable` instead of answered. Every failure is one of the closed `ENTITY_REACTION_ERROR_CODES`: `invalid-request`, `sign-in-required`, `review-mode`, `not-ready`, `needs-consent`, `entity-unavailable`, `rate-limited`. New exports from `./blocks`: `APP_REACTIONS`, `STORED_REACTIONS`, `REACTION_ENTITY_TYPES`, `REACTION_READ_MAX_IDS`, `REACT_TICKET_MAX_LENGTH`, `ENTITY_REACTION_ERROR_CODES`, `isEntityReactionErrorCode`, `isAppReaction`, and the types `BlockAppReaction`, `BlockStoredReaction`, `BlockReactionEntityType`, `BlockEntityReactionErrorCode`, `BlockReactionCounts`, `BlockEntityReactionState`, `BlockEntityReactionResult`, `BlockEntityReactionsResult`. `BLOCK_TO_PARENT_MESSAGE_TYPES` lists both requests.
  - **`@civitai/blocks-react`.** `useReactions(entityType, ids, { tickets })` returns `{ byId, unavailable, loading, error, toggle, pending }`. It reads `ids` in chunks of 100 on mount, then reads only the images that need it (an id added to `ids`, or one whose ticket changed), because the host counts every read against the block instance's shared catalog rate limit. An answer is never applied over a write on the same image that started after the read was sent, and an older answer never overwrites a newer one. `toggle(id, reaction, reacted)` moves `byId[id]` at once, puts it back on failure, adopts the host's `viewerReactions` on success, and rejects with a `ReactionError` (`.code`, `.signInRequired`, `.needsConsent`, `.timedOut`, `.busy`). A `toggle` on an image without a ticket, or on one whose same reaction is already in flight, is refused without sending anything: the server checks the ticket after its rate limit, so sending it would spend one of the viewer's reactions. A busy refusal rejects the call without setting the hook's `error`. After a failed write the image is read again if the write timed out (it may have landed) or the image has no state. Also exported: `ReactionError`, `REACTIONS`, `REACTION_ERROR_CODES`, `isReactionErrorCode`, and the reaction types from `@civitai/app-sdk/blocks`. `createMockHost` and `<Harness>` answer both messages: seed images with `reactionStates`, force a code with `reactionError` (both live-tunable with `setScenario`; a forced `review-mode` or `not-ready` is answered before the sign-in, payload and scope checks, as the host's own gate orders them), and declare `social:react:self` in `declaredScopes` or every call answers `needs-consent`, as the real host does for an ungranted scope. The mock accepts any well-formed ticket, since a real one is an HMAC only the server can check. `@civitai/blocks-react/testing` exports the `MockReactionSeed` type. The live dev host refuses both with `entity-unavailable`: the server's reaction procedures need the viewer's civitai.com session.
  - **`@civitai/components`.** `<civitai-reaction>` takes a `reaction` property (a string such as `Like`, reflected as an attribute). When it is non-empty it is carried as-is in the `react` event's `detail.reaction` and is the accessible name when there is no `label`; the element does not check it against any list. `emoji` stays display only. Without a `reaction`, or with an empty one, the event detail is exactly `{ emoji, reacted, count }`, as before.
  - **`@civitai/sdk`.** The host snapshot is refreshed from civitai `cd79a91fe4`, so `request()` settles `SET_ENTITY_REACTION`, `GET_ENTITY_REACTIONS` and `OPEN_MEDIA_UPLOAD` instead of refusing them as unknown, and `SCOPES` names `social:react:self`.

### Patch Changes

- Updated dependencies [ae33f6c]
  - @civitai/components@0.13.0

## 0.74.1

### Patch Changes

- 6727901: `WorkflowPicker`: an anonymous viewer on the "mine" list no longer sends a `REQUEST_TOKEN` to the host before being told to sign in, so the sign-in message shows straight after the catalog's `401` instead of after that round trip. The catalog request count is unchanged: a host answers `REQUEST_TOKEN` with the token it already holds, so no second request was sent before either. A signed-in viewer's `401`, and any `401` on "All", still ask for a fresh token once and retry if it differs.
- Updated dependencies [6727901]
  - @civitai/components@0.12.0

## 0.74.0

### Minor Changes

- f4adc63: Add `WorkflowPicker` to `@civitai/blocks-react/ui`: `<civitai-resource-picker>` set up for `Workflows` and the retired `ComfyWorkflows` type, wired to `useHostOrigin()` and `useBlockToken().raw` so a viewer can pick one of their own posted workflows or anyone's (#663). Props: `open`, `onPick`, `onDismiss`, `owner`, `heading`, `source`. `/ui` also re-exports the picker's data types (`PickedResource`, `ResourceSource`, `ResourceItem`, …).

  Add `fakeResourceSource({ mine, any })` to `@civitai/blocks-react/testing` (with the types `FakeResourceCanned` and `FakeResourceSource`): canned picker results for the mock host, which has no catalog. It filters by owner, type and query, echoes the owner it applied, and records each search on `.calls`.

### Patch Changes

- Updated dependencies [f4adc63]
  - @civitai/components@0.11.0

## 0.73.2

### Patch Changes

- d00a806: Docs only. The README no longer says the shared-storage `append`/`update` token-bucket budget "goes live with the next civitai.com release": it is live, so the note about a 20-a-day fixed window is gone. The stored-versus-wire byte gap between `createMockHost` and the host (#347) is no longer given as "up to ~1.5x": that is the figure for a long array of small integers, and a numeric-heavy value has been measured at up to 44.4x (README and the `quotaBytes` doc comment).

## 0.73.1

### Patch Changes

- Updated dependencies [f3882f0]
  - @civitai/components@0.10.0

## 0.73.0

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

## 0.72.4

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

## 0.72.3

### Patch Changes

- 469e645: **`BLOCK_READY` now reports which SDK the block was built with, and its version.**

  The `BLOCK_READY` payload gains two optional fields:

  - `sdkName`: which package's transport sent the message. `'blocks-react'` for `@civitai/blocks-react`, `'sdk'` for `@civitai/sdk`. The two packages version independently, so a version alone cannot tell them apart.
  - `sdkVersion`: that package's plain semver, with no package name and no `v`.

  Both transports now send them, so the host can see which SDK versions are in use.

  They are informational. Neither is a protocol version and nothing is negotiated on them. They are optional in both directions: blocks built before this release omit them, and a host that does not read them ignores them. No migration is needed.

  `@civitai/app-sdk`: type only. `BlockToParentMessage`'s `BLOCK_READY` payload is now `{ height: number; sdkVersion?: string; sdkName?: 'blocks-react' | 'sdk' }`.

## 0.72.2

### Patch Changes

- 2ba4691: **Every hook now connects the block to its host at mount.**

  The host waits 10 seconds for a block's handshake (`BLOCK_HELLO`, then `BLOCK_READY` after `BLOCK_INIT`) before it shows "This app didn't load in time", retries twice and gives up. `bootSkeleton` removes the loading cover but not that deadline. The handshake is sent by the transport, which is created lazily. `useBlockContext()` and a few other hooks created it during render. Request-only hooks did not: `useBuzzWorkflow`, `useBatchEstimate`, `useWorkflowBatch`, `useBuzzPurchase`, `useCheckpointPicker`, `useResourcePicker`, `useCollectionFollow`, `useCreatePostFromApp`, `usePrepareTrainingDataset`, `useRunTraining`, `useRunConfirmedStep`, `useGatedImages`, `usePublishGenerationOutputs`, `useSaveImage`, `useUploadImageBytes`, `useCivitaiNavigate`, `useRequestSignIn`, `useRequestConsent`, `useBlockAnalytics`, `useBlockResize` (before its ref is attached), `useBlockBreakpoint`, `useNestedDocument`, and `useWildcardPack` with a non-positive id created it only on their first request, and the last three never created it at all. A block whose only SDK use was one of these rendered and then timed out before anyone could click.

  Every hook exported from the package root now creates the transport in a mount effect. The effect does not run during server rendering, so these hooks stay safe to render on a server. Nothing is created when the package is imported, so `getTransport({ allowedParentOrigins })` called before the first component mounts, as dev harnesses and tests do, still takes effect. If no parent allowlist is configured, the mount-time connect logs one `console.error` instead of throwing, and the block keeps rendering. The first bridge call throws the same error as before.

  The transport now handles its own 10-second `BLOCK_INIT` timeout. Because hooks connect at mount, an unhandled timeout would otherwise fail the test run of any block app whose tests mount a hook with no host. The timeout message, which names the configured and observed origins, is now logged with `console.warn` and is no longer an unhandled rejection. `waitForInit()` still rejects with the same error.

  No migration is needed. A block that uses no hook from this package still never connects. Call `useBlockContext()` at its root.

## 0.72.1

### Patch Changes

- 92f854d: **A registered-step estimate with no price quote now fails with an `errorCode` instead of showing the step's declared price.**

  `KnownBlockWorkflowErrorCode` gains three values. They apply to a REGISTERED `kind: 'step'` body (one with a `step` id), not the pass-through `$type` arm. Each arrives on `estimate()` (which rejects with `WorkflowEstimateError`) and on that body's cell of a batch estimate, as `{ workflowId: 'failed', status: 'failed', error, errorCode }` with no `cost`:

  | `errorCode`                | Means                                                                       | `error`                                                                                                                                                                                                                                                                  |
  | -------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `'step_quote_rejected'`    | the orchestrator refused the request; resending the same body will not help | `No price quote for this step: the orchestrator rejected the request: <reason>` when the reason is safe to show, else `No price quote for this step: the orchestrator rejected the request; check the step inputs and references (retrying the same body will not help)` |
  | `'step_quote_unavailable'` | no usable answer; the one a retry can clear                                 | `No price quote for this step: none could be obtained; try again`                                                                                                                                                                                                        |
  | `'step_quote_unpriced'`    | the orchestrator answered without a price                                   | `No price quote for this step: the orchestrator answered without one`                                                                                                                                                                                                    |

  `submit()` is unchanged.

  `@civitai/blocks-react`: README only — a refusal table for the three codes. The mock host always quotes a registered step, so it does not send them.

## 0.72.0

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

- c502aa9: **The two development hosts now handle three messages the way the production hosts do (for `waitSeconds`, the production hosts as of civitai/civitai#5798).**

  `createMockHost` / `Harness` (`/testing`) and `createLiveHost` (`/live`) each stand in for civitai.com. In three places they did something the production hosts do not, so code passed locally and behaved differently once deployed.

  **`useCheckpointPicker().persist()` on a page is refused.** A full-page app (`app.page`) is bound to no model, so the page host has nowhere to write a checkpoint override. It answers every `SET_USER_CHECKPOINT`, including a clear (`null`), with `USER_CHECKPOINT_SET { requestId, ok: false, error: 'page blocks cannot persist a checkpoint override (no model binding)' }`. The mock used to answer `ok: true` there, and `dev:live` used to forward the call to the server. Both now send the page host's reply, and `dev:live` makes no backend call for it. Which host is imitated follows the `context` option: `app.page` (the default in both) is a page, anything else is a model slot, where `persist()` behaves as before.

  **`dev:live` forwards `idempotencyKey` on `SUBMIT_WORKFLOW`.** It was dropped, so the server never saw the key `submit()` sent: a retry with the same key was a second submit, and a key in a format the server refuses was never refused. It is now forwarded as the production hosts forward it, only when it is a non-empty string.

  **`dev:live` forwards `waitSeconds` on `POLL_WORKFLOW`.** It was dropped, so `watch()` could not hold a poll open in `dev:live`. A finite number is sent unchanged and anything else sends no field; the server owns every bound (it floors the value, treats `0` or less as no hold, and caps the hold). This matches the production hosts as of civitai/civitai#5798. Against a civitai.com without #5798, a value that is not a whole number from 0 to 60 fails the poll.

  **Migration.** A test that expects `persist()` to resolve under the default mock context now sees a rejection. If the block runs in a model slot, pass that slot as `context` (a complete `ModelSlotContext`) and it resolves as before. If the block is a page app, the test was asserting something production never does: remove the `persist()` call and keep the picked checkpoint in the app's own state.

  An unknown message type still gets no reply from either development host. That matches production, which sends its `unsupported on this host` reply only for a request type it knows and has no handler for.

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

### Patch Changes

- 0a9f337: **`dev:live` no longer puts the dev block token in request URLs.**

  The live dev host (`createLiveHost`, behind `dev:live`) now sends every tRPC query as POST, with the input in the request body. Every query it sends carries the block token: `apps.storage.get`, `apps.storage.list`, `apps.storage.getQuota`, `apps.shared.list`, `apps.shared.get`, `apps.shared.getCount` and `apps.shared.getCounts`. Before, these went out as GET with the input, token included, in `?input=`. They are still queries on the server; this is tRPC's query method override, which civitai.com already accepts. Mutation requests are unchanged, and nothing changes for a block: every bridge message resolves exactly as before.

## 0.71.0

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

## 0.70.0

### Minor Changes

- be14f9b: **The mock host now enforces `ai:write:budgeted` on estimate, batch estimate and submit, as the real server does (#608).**

  civitai's `estimateWorkflow`, `estimateWorkflowBatch` and `submitWorkflow` refuse a token without the spend scope with `FORBIDDEN 'block lacks ai:write:budgeted scope'`, before any pricing. `createMockHost` / `Harness` used to check that only on the training paths, so the refusal → `requestConsent()` → `TOKEN_REFRESH` → retry loop could not be exercised in `pnpm dev` or in a test. While `consentGranted` is `false` (the default, because production's first token lacks the scope), the mock now refuses all three, each in the shape the page host sends:

  - `ESTIMATE_WORKFLOW` → `ESTIMATE_RESULT { snapshot: { workflowId: 'failed', status: 'failed', error } }` (no `cost`). `estimate()` rejects `WorkflowEstimateError` code `'failed'`.
  - `ESTIMATE_WORKFLOW_BATCH` → `ESTIMATE_BATCH_RESULT { requestId, error }`, the whole call. `estimateBatch()` rejects `BatchEstimateError` code `'failed'` with the text on `hostError`.
  - `SUBMIT_WORKFLOW` → `WORKFLOW_SUBMITTED { snapshot: { workflowId: 'failed', status: 'failed', error } }` (no `cost`). `submit()` still resolves by default: its consent prompt-and-retry asks, the mock grants and pushes a refreshed token, and the retry re-sends the same idempotency key, so the viewer is charged once. With `consentGrantable: false` it rejects with code `'exception'`.

  The host's own gates that run before the server (the batch request-shape checks and the idempotency-key format) still answer first, and the `failEstimate` / `failSubmitException` knobs still win over the refusal, so a forced failure shows what the knob asked for.

  **Migration.** A test or harness that estimates or submits against the default mock and is not about consent now needs `consentGranted: true` (or `?consent=granted` in the dev harness). Without it, `estimate()` and `estimateBatch()` reject, and `submit()` makes an extra consent round-trip before it resolves. A test that IS about consent can now drive the whole loop: estimate, see the refusal, `requestConsent({ scopes: ['ai:write:budgeted'] })`, wait for the scope on `useBlockToken().scopes`, estimate again.

  The internal `MOCK_TRAINING_SCOPE_ERROR` constant is renamed `MOCK_SPEND_SCOPE_ERROR`, since every money path now uses it (it was never exported from a public subpath).

## 0.69.1

### Patch Changes

- f7f4697: Docs only: the `useWorkflowBatch` README and two doc comments said each grid cell is submitted "with its own confirmation". The host shows no confirmation dialog for a submit; any confirm step is the app's own UI. No behaviour change.

## 0.69.0

### Minor Changes

- 9cb2cef: **A training price-quote refusal now carries a machine-readable `errorCode`.** `BlockWorkflowSnapshot` gains an optional `errorCode`, a stable companion to `error` for a block to branch on instead of matching the prose. The host already sends it (civitai/civitai#5689 is live); until now the SDK did not declare it.

  - **Where it appears:** the refusal for a pass-through `step` body whose `$type` is a training type (`'training'` or `'imageResourceTraining'`) when the host could not get a price quote: `{ workflowId: 'failed', status: 'failed', error, errorCode }` with no `cost`. That is the reply to `estimate()` (rejects with `WorkflowEstimateError`), to `submit()` (rejects with `WorkflowSubmitError`, before anything is reserved), and to that body's cell in a batch estimate. Read it from `err.snapshot.errorCode`. The `kind: 'training'` arm does not set it.
  - **Known values** (new exported type `KnownBlockWorkflowErrorCode`): `'training-quote-rejected'` (the request itself was refused; resending it will not help), `'training-quote-unavailable'` (no usable answer; a retry may succeed), `'training-quote-unpriced'` (answered without a price).
  - 🔴 **An unknown value is possible.** The field is typed `KnownBlockWorkflowErrorCode | (string & {})`, the host may add codes, and the inbound validator accepts any string. Keep a default branch.
  - **Absent** on every other reply and from a host that predates the field.
  - The inbound snapshot validator accepts the field and refuses a present value that is not a string, as it does for the other optional snapshot fields. (Earlier `@civitai/blocks-react` releases already delivered the field untouched at runtime, since the validator does not strip unknown keys; it was just untyped and unchecked.)
  - **Mock host:** unchanged. It does not quote training steps, so it has no refusal to attach a code to.

- 40d982e: **`useWorkflowBatch()` watches a grid of submitted workflows and cancels them together (#578, item 3).** `const { cells, summary, cancelAll, rewatch } = useWorkflowBatch(workflowIds)`. Each cell is still submitted with `useBuzzWorkflow().submit()` and its own confirmation; there is no batch submit.

  - **The array of ids is the batch.** There is no server-side batch id and no host change. Persist the array and pass it back to re-attach after a reload.
  - **One poll in flight per workflow.** Each cell is one ordinary `watch()`. A restarted loop waits for the previous loop's in-flight poll. `options` (`intervalMs`, `waitSeconds`, `timeoutMs`, `maxRetries`) go to every cell's `watch()`.
  - **At most `WORKFLOW_BATCH_MAX_CELLS` = 30 ids**, the poll allowance (1,200 per 60 s per block instance and viewer) divided by one watch's 40 polls a minute. A longer list, a duplicate, an empty id or a `'failed'`/`'whatif'` placeholder throws.
  - **`summary`**: `total`, `running`, `succeeded`, `failed`, `canceled`, `expired`, `stopped`, `realisedCost` (the sum of `cost.total` on terminal snapshots, as the host reported it; the author fee is not included), `costedCells`, `settled`.
  - **A host failure placeholder (`workflowId: 'failed'`) is never counted as a workflow outcome.** On a poll it stops the cell (`phase: 'stopped'`, `error` set); call `rewatch()`. On a cancel it is a `failed` cancel.
  - **`cancelAll()`** resolves with `{ canceled, alreadySettled, refused, notAttempted, failed, complete }`. Cancels share the estimate allowance (150 per 10 s per block instance), so at most four are in flight, and after the first refused cancel (`status: 'processing'`) the rest are not sent. Nothing is retried automatically; call it again when `complete` is `false`.
  - **Unmounting stops every poll.**
  - New exports: `useWorkflowBatch`, `WORKFLOW_BATCH_MAX_CELLS`, and the types `UseWorkflowBatch`, `WorkflowBatchCell`, `WorkflowBatchCellPhase`, `WorkflowBatchCancelState`, `WorkflowBatchCancelResult`, `WorkflowBatchSummary`, `WorkflowBatchOptions`.
  - **Mock host (`createMockHost` / `Harness`):** a cancelled workflow now stays `canceled` on later polls (it used to count down to `succeeded`), cancelling a finished workflow reports its real status, and polling an id the mock did not submit counts down to done instead of answering `processing` forever. New options `generation.cancelRefused` (`true` or a list of ids: answer cancels with the host's refusal, `status: 'processing'`) and `generation.workflowOutcome` (`(workflowId, body) => 'succeeded' | 'failed' | 'expired'`). Both can be changed through `setScenario`.

## 0.68.0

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

- ef0baf3: **Custom events: the docs now state the real contract, and `dev:live` warns about events production would drop.** Both hosts forward `TRACK_EVENT`, and the platform records an event only when the app's APPROVED manifest declares it under `analytics.events`.

  - `@civitai/blocks-react`: `useBlockAnalytics()`'s TSDoc and README section are rewritten. They no longer promise that every event reaches a pipeline. They now say: only declared events are recorded (an undeclared one is counted as a drop and its name is not stored); only declared properties of the declared type are kept; there is no free-text string type (`enum`, `number`, `boolean`); each mount may send 10 events a second and 500 in total, in bodies of at most 32 KiB, and an over-limit event is dropped in the browser and counted nowhere; events are fire-and-forget; owners see aggregates in the app's analytics panel. The hook itself is unchanged.
  - `@civitai/blocks-react/live`: new optional `LiveHostOptions.manifest`. Pass your imported `block.manifest.json` and every `TRACK_EVENT` is checked against its `analytics.events`. The console warns ONCE per distinct problem: an undeclared event, an undeclared property, or a value that does not match the declared type or enum. A declared, valid event logs nothing. The check never throws and never blocks the block, and there is still no reply. Without `manifest`, the first `TRACK_EVENT` says the check is off. Typed `unknown` because an imported JSON file widens its string literals.
  - `@civitai/sdk`: new `app.host.track(eventName, properties?)`, which sends `TRACK_EVENT` on the same wire as `useBlockAnalytics().track`. `BREAKING.md` moves `TRACK_EVENT` from "Not carried" to carried and states the declared-only contract.
  - Examples: every `starters/examples/*` `dev:live` harness passes `manifest`. `page-app` now declares its six events, and stops sending `modelId`, which no declaration can carry: property names are snake_case, and a number property should not carry an identifier.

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

## 0.67.1

### Patch Changes

- be256fb: **Docs only: the `useUploadImageBytes()` reference no longer says to wait for a host release, and states what an uploaded image can and cannot do.** The README section and the hook's JSDoc still told authors not to ship a block that relies on the hook until the host change behind it was merged and deployed. That change is in production, so the warning is removed. No code changes.

  The README section now also states, as production rules:

  - Generation metadata embedded in the uploaded file is not read, so the posted image has no generation details.
  - Each uploaded image goes into exactly one post.
  - An uploaded image never appears in `useGatedImages()` results.
  - A post holds at most 20 images and names at most 10 sources.
  - Posting from apps is still being rolled out, so `posting from apps is not enabled` is an ordinary refusal to handle, and it can arrive from `upload` as well as from `createPost()`.
  - Creating the post needs an account with a verified email or a linked sign-in provider, and other account checks apply (finished onboarding, not brand new, not muted or banned).
  - Server-side limits apply beyond the host's per-page window; a `busy` reply or a rate-limit error means wait and retry.

## 0.67.0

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

## 0.66.0

### Minor Changes

- 70706e3: **Breaking for tests that use the mock host's out-of-Buzz knobs.** `createMockHost` (`@civitai/blocks-react/testing`) now handles a viewer who runs out of Buzz the way production does. `submit()` from `useBuzzWorkflow` REJECTS with `WorkflowSubmitError` code `'exception'`. It no longer resolves a priced `failed` snapshot.

  This affects `buzz: { insufficient: true }`, a `buzz.balance` lower than the generation's cost, and `failMode: 'insufficient'` / `'all'` (including `?insufficient=1` and `?fail=insufficient|all` in a harness URL). Each now replies with the host's `failureSnapshot(err)` shape, `{ workflowId: 'failed', status: 'failed', error }`, with no `cost`.

  Why: in production the orchestrator refuses the debit with a 403. civitai turns that into a thrown `BAD_REQUEST`, the submit procedure rethrows it, and the iframe host replies with `failureSnapshot(err)`, which carries no `cost`. The old mock shape let a block build a "resolved refusal → top-up" flow that production never reaches, and its tests passed.

  Migrating a test: replace `const snap = await submit(body); expect(snap.status).toBe('failed')` with a `catch` that checks `err.code === 'exception'`. The reason is still on `err.snapshot.error`. To decide whether to offer a top-up, compare the viewer's spendable balance (`useBuzzBalance()`, the mock's `buzzBalance` option) with the quoted cost. Do not use the error text.

  New: `generation.submitCapRefusal` (`string | true`, or `?capRefusal=1|<text>` in the URL). It makes every submit resolve a priced spend-cap refusal, `{ workflowId: 'failed', status: 'failed', cost: { total }, error }`. That is what production returns when the per-generation budget, a daily, consent, per-app or dev-session cap stops a run. Buying Buzz does not lift any of those caps. It is checked before the out-of-Buzz path, as on the server, and it can be cleared live with `setScenario({ generation: { submitCapRefusal: undefined } })`.

  `OPEN_BUZZ_PURCHASE` now also resets `failMode: 'insufficient' | 'all'` to `'none'`. Before, it cleared only `buzz.insufficient`, so with `?fail=insufficient` every retry after a top-up was refused again.

  No option was renamed or removed. The knob names describe the viewer's state, not the reply shape, so only their documentation changed.

- 529e5b2: **`useSaveImage()` can save a file the block produced in the tab (#583).** `saveImage({ bytes, filename? })` hands an `ArrayBuffer` to the host, which downloads it from its unsandboxed top frame. This is the sanctioned way for an in-tab tool, such as a metadata healer or an exporter, to deliver a file. A blob-anchor `<a download>` does nothing in a block, because its sandbox lacks `allow-downloads` and the validator refuses that token for unverified blocks.

  - **Page apps only.**
  - **The host classifies by content.** PNG, WebP and JPEG are recognised by magic bytes. Anything else must be valid UTF-8 with no NUL byte: it is saved as JSON when it parses and `filename` ends `.json` (case-insensitive) after the host replaces each `?` and `#` with `_`, and as text/plain otherwise. Everything else is refused with `file type is not allowed`. An empty buffer is refused with `invalid save-image request`. The saved extension is forced from the classified type.
  - **The cap is 50 MiB.** The hook refuses a larger buffer before sending it, with the host's error `file exceeds the maximum save size`. That is the hook's only client-side refusal: every other input is forwarded and judged by the host, which replies `invalid save-image request` to a request that is not exactly one of `url` / `imageId` / `bytes`, or whose `bytes` is not a non-empty `ArrayBuffer` (pass `await blob.arrayBuffer()`, not the `Blob` or a `Uint8Array`). The buffer is copied across `postMessage`, never transferred.
  - 🔴 **A host that predates this variant replies `invalid save-image request`.** Until the civitai.com host ships it, `saveImage({ bytes })` rejects with that string in production.
  - `@civitai/app-sdk`: the `SAVE_IMAGE` payload type gains `bytes?: ArrayBuffer`.
  - **Mock host (`createMockHost` / `Harness`, `@civitai/blocks-react/testing`):** it applies the same request-shape gate and content classification to `bytes`, including the empty-buffer refusal. It also gains a `saveImageError` knob (forced refusal; live-tunable via `setScenario`, and `undefined` clears it) and an `onSaveBytes` callback reporting what would have been downloaded (the classified type, the filename with its forced extension, and a copy of the bytes). Its invalid-request error is now the host's string `invalid save-image request`, where it used to be `INVALID_REQUEST`. A `SAVE_IMAGE` without a routable `requestId` is now dropped, as its sibling handlers already did. The mock does not model the page-only refusal or the host's `busy` concurrency cap; force `busy` with `saveImageError`.
  - `dev:live` still refuses every `SAVE_IMAGE`, the `bytes` variant included.

## 0.65.2

### Patch Changes

- a12c685: README: the `useResourcePicker()` warning now separates the two `baseModelGroup` cases in the prose the developer docs publish. A hardcoded ecosystem string is still wrong, because it hides the viewer's valid LoRAs. A family derived from the selected checkpoint (`checkpoint.baseModel`) is the recommended pattern for stack and matrix apps. The section also points multi-LoRA apps at `starters/examples/generate-studio`. Docs only, with no runtime change. The README ships in the package tarball, so the change needs a release.

## 0.65.1

### Patch Changes

- e54cc06: Docs only: a resolved `status: 'failed'` submit is never a Buzz top-up cue. `useBuzzWorkflow`'s `submit` docs now hold the one complete list of what such a reply can mean: a spend cap or limit that refused the run before anything ran (the only case that may say "nothing was charged"), a training run the server could not confirm, or a real run that came back failed. The README, `useBuzzPurchase` and `useGoodPurchase` docs link to that list instead of restating it, and no longer call a cap refusal fixable by buying Buzz. A viewer who is actually out of Buzz makes `submit` REJECT with `WorkflowSubmitError` code `'exception'`, shared with other thrown submits, so decide a top-up from the viewer's spendable balance: `useBuzzBalance()` needs `buzz:read:self` (consent-gated; anonymous viewers are refused), and a block spends only blue plus its domain's pool, so compare that sum, not all three pools, against the quoted cost.
- Updated dependencies [13d004e]
- Updated dependencies [e174afd]
  - @civitai/components@0.9.3

## 0.65.0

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

## 0.64.0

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

- a62f280: Classify the two refusals civitai.com now sends when a publishing call needs the
  viewer's signed-in session. A bare `UNAUTHORIZED` (the session ended, e.g.
  signed out in another tab) is now `unauthenticated` in `@civitai/sdk` and sets
  `CreatePostError.signInRequired` in `@civitai/blocks-react`, so an app offering
  sign-in on that branch shows it instead of "unavailable". "…belongs to a
  different account; reload the page to continue" is now `forbidden` in
  `@civitai/sdk`; its message tells the viewer to reload. Existing mappings are
  unchanged.
- 7a896c3: `dev:live`: the live host now refuses `PUBLISH_GENERATION_OUTPUTS` instead of forwarding it

  **Behaviour change for local `dev:live` harness users.** `createLiveHost` used to
  forward `usePublishGenerationOutputs().publish()` to civitai.com. Publishing now
  requires the viewer's signed-in civitai.com session, which the local harness does
  not have, so the live host replies immediately on `PUBLISH_RESULT` with an error
  saying so (and logs it once), the same way it already refuses
  `CREATE_POST_FROM_APP`. `publish()` rejects with that message; it makes no network
  call.

  Test publishing against the mock host — `createMockHost` or `Harness` from
  `@civitai/blocks-react/testing`, with the `publishImageIds` / `publishError`
  options. Production blocks are unaffected.

- 8589877: Docs: correct how the host bounds a pass-through step (`kind: 'step'`, bare
  `$type`). It asks the orchestrator for a `whatif` quote on both `estimate` and
  `submit`. When quoted, it reserves `max(maxBuzz, quote)` — gated against the
  token's per-call budget, so it can exceed 250 — and stamps no step timeout;
  `maxBuzz` is the step timeout only when there is no quote. `estimate` returns
  that reservation, not a bare echo of `maxBuzz`. The `WorkflowBodyPassThroughStep`
  and `trainedEpochs` docblocks, the README, the orchestrator step-catalog notes
  and the mock host's `trainedEpochs` knob said otherwise. Docs only; no runtime
  change.

## 0.63.2

### Patch Changes

- a5e84b7: docs: three README claims the shipped tokens had already falsified

  **`@civitai/blocks-react` — default theme.** The auto-theming bullet told authors
  that with no `data-theme` attribute the components render **light**, "matching
  the starter palette". `@civitai/theme@0.5.0` flipped the base to **dark** and
  removed the OS-preference override, so both halves have been false since that
  release. Corrected by reusing the wording the canonical contract already carries
  (`@civitai/components`' `MARKUP.md`): default (no attribute) is the dark palette,
  and nothing consults the OS preference.

  **`@civitai/blocks-react` — component-pack description.** The W6 section
  advertised "8px radius, the blue primary, the dark/light surfaces". The shipped
  token is `--civitai-radius: 0.25rem` — **4px** — and has been since `0.35.0`; the
  package's own `src/ui/styles.ts` already records the `8px→4px` break. The
  parenthetical is cut rather than re-specified, so it cannot go stale against
  another package's tokens a third time.

  **`@civitai/theme` — the opening description.** The first bullet described
  `dist/tokens.css` as "a `:root` + `[data-theme='light'|'dark']` + **OS-preference**
  stylesheet". The same file already says the opposite twice — _"Dark is the base,
  and nothing here consults the OS"_, and _"There is deliberately no
  `@media (prefers-color-scheme: …)` block, in either direction"_ — and the shipped
  `dist/tokens.css` contains zero such at-rules. The two words are cut; the
  accurate explanation below them is left to stand.

  Prose only — no behaviour change in either package. Patch releases are needed
  because the published artifacts _are_ these documents: all three claims are live
  in the published READMEs that ship inside the `0.63.1` and `0.5.1` tarballs.

- Updated dependencies [a5e84b7]
  - @civitai/theme@0.5.2

## 0.63.1

### Patch Changes

- 42e6e11: docs: a `:root` token override loses silently, and all three packages told authors otherwise

  `@civitai/components`' cascade promise — "every rule lives in
  `@layer civitai.components`, so your own unlayered CSS always wins with no
  `!important`" — is true of **this package's rules** and false of the **tokens**.
  `@civitai/theme`'s sheet carries no cascade layer and declares its tokens at
  `:root` / `[data-theme='…']`, specificity `0-1-0`. So an app's own
  `:root { --civitai-color-primary: … }` does not outrank them, it **ties**, and
  stylesheet order decides.

  🔴 **The order that loses is the one the framework itself produces.**
  `useBlocksStyles()` injects from a `useEffect`, so the token sheet lands _after_
  a bundler-injected app stylesheet. Measured in Chromium: in that order a `:root`
  brand override resolves to civitai's own `#1971C2` with no error and no warning
  — and it does so with or without `data-theme` present, so the host theme stamp
  is not the cause. An author branding a block the obvious way gets civitai blue
  and nothing to debug.

  Nothing in the three packages said so. The one piece of correct advice that did
  exist — `MARKUP.md`'s inline-`style` example — happens to be order-immune, but
  read as one option among equals rather than as the route that works.

  - `@civitai/components` `src/components.css`: 🔴 **the sheet's own header
    carried the unqualified promise this release retracts** — _"ALL rules live in
    `@layer civitai.components` so a consumer's own unlayered CSS always wins the
    cascade WITHOUT specificity fights"_ — and it is single-sourced into **16** generated
    artifacts under `src/` by `pnpm --filter @civitai/components generate` (which
    also rewrites `dist/components.css` and the root `styles.css`, carrying the
    same header) — so it was the most-published copy of the wrong claim and the
    last one anyone would look at. Now scoped to _this sheet_ with the token
    exception stated: one edit, every artifact.
  - `@civitai/components` `MARKUP.md`: _Cascade / overriding_ now separates the
    layered rules from the unlayered tokens, says **scope a token override, never
    declare one at `:root`**, and gives the routes measured to win in either order
    (inline `style`, or a class on the block root). It also records that a scoped
    value crosses into component shadow roots. This is the CANONICAL copy; the
    others below point at it rather than restating it.
  - `@civitai/components` `README.md`: the correction on the npm page, where the
    unqualified "your own unlayered CSS always wins" sentence lived — cut to the
    one-clause rule plus the `MARKUP.md` link it already carried. The utilities
    section's "override the custom properties to retune every utility at once" now
    says _on a scope, not `:root`_. ⚠️ With a caveat that matters: those tokens
    live in `utilities.css`, a **different** unlayered sheet, and nothing injects
    it for you — a consumer links it themselves, so there the stylesheet order is
    _theirs_ to control and a `:root` override can be made to work. Scoping is
    still the advice because it needs no ordering discipline at all. Measured for
    the token sheet; that sheet is the same shape by construction, not separately
    measured.
  - `@civitai/theme` `README.md`: a _Recolouring a token (brand overrides)_
    section, because this is the sheet with no layer and its own page never
    mentioned the interaction. It also states plainly what is **not** supported:
    the package exports token values and `injectTokens(doc?)`, the generator is
    internal, and only the literal strings `light`/`dark` select a token block, so
    `data-theme="mybrand"` selects none and inherits dark. You recolour the token
    set; there is no named-theme API.
  - `@civitai/blocks-react` `src/ui/styles.ts`: this is the function whose
    effect-time injection creates the losing order, so the warning belongs on it.
    🔴 **It is on `useBlocksStyles()`' own JSDoc, not the file-level comment** —
    measured, the file-level block reaches the published `.d.ts` **not at all**:
    it floats above a non-exported const that `tsc` elides, so it attaches to no
    emitted declaration, and `files` ships no `src`. A block author hovering the
    hook is the named audience and the file comment never reached them. Kept to a
    pointer rather than a paraphrase of the matrix: a JSDoc copy of another
    package's README, on another release cadence, is a desync nothing in CI can
    see, and this repo has already measured that exact failure once.
  - `@civitai/theme` `test/generation-parity.test.ts`: two node-tier assertions —
    that the emitted sheet contains no `@layer`, and that its base block declares
    the tokens ON the root element at full specificity — `:root` is required, so
    `:root` and `:root, :host` pass while `:host` alone, `:where(:root)`,
    `:root > *` and `:root body` all fail. That is the **defining**
    property consumers depend on, and until now it was asserted nowhere — the
    parity test stays green if you layer, because both sides of the comparison
    move together.

  Prose and JSDoc only — no behaviour change in any of the three. A patch release
  is needed because the published artifacts _are_ these documents.

  Backed by tests rather than by reasoning, at two levels:
  `@civitai/components`' `test/token-override-order.browser.test.ts` asserts every
  documented route in **both** stylesheet orders, with fixture controls naming the
  real civitai value the trap resolves to; and the theme-package assertions above
  pin the property those cases are a consequence of. The browser cases record the
  trap as well as the happy paths, but as EVIDENCE rather than as the tripwire —
  and measured, they are a PARTIAL detector: a `@layer` wrap reddens both
  order-dependent cases, while a zero-specificity base (`:where(:root)`) reddens
  exactly **one**, because `[data-theme='dark']` keeps its `0-1-0` specificity and
  still wins on order. That is why the property is pinned at source in the theme
  package, in **two** assertions rather than one: a substring check for `@layer`
  cannot see `:where(`, so the selector shape is asserted alongside it.

  Not documented, deliberately: `:root:root`. The specificity notch does beat the
  theme's blocks in both orders, but nobody asked for it, it has no named
  consumer, it teaches a specificity hack, and it buys nothing a scoped override
  does not already buy unconditionally.

- Updated dependencies [42e6e11]
  - @civitai/components@0.9.2
  - @civitai/theme@0.5.1

## 0.63.0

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

### Patch Changes

- 04c7425: docs: the "default = light" claim is false under @civitai/theme's dark base

  Both packages document the unthemed default, and both descriptions become wrong
  the moment `@civitai/theme@0.5.0` ships. They are consumer-facing in the strict
  sense — `MARKUP.md` is `@civitai/components`' self-declared canonical contract,
  `README.md` is its npm page, and the `@civitai/blocks-react` JSDoc ships inside
  the published `.d.ts` — so leaving them would have published a default that
  contradicts the one the tokens emit.

  - `@civitai/components` `MARKUP.md` / `README.md`: the default is now the **dark**
    palette and nothing consults the OS preference. Only `light` and `dark` select a
    token block; any other value selects none and inherits the dark base. Both say
    what the previous behaviour was, so a reader upgrading can tell which world
    their own code was written for, and that an explicit `data-theme` added _only_
    to defeat the OS can now be dropped.
  - `@civitai/blocks-react` `src/ui/styles.ts`: the JSDoc asserted the deleted
    `@media (prefers-color-scheme: dark) { :root:not([data-theme]) { … } }` as live
    fact, and opened with a 🔴 warning that reading "no `data-theme`" as non-light
    "is how the explicit attribute gets deleted" — exactly backwards once the base
    is dark. Replaced, with the reversal stated rather than quietly rewritten.
  - `@civitai/blocks-react` `src/ui/BlockGate.tsx`: `readDocumentTheme`'s doc called
    the explicit wrapper attribute "load-bearing" because only it could stop the OS
    deciding. That reason is gone. The attribute **stays**, and the doc now gives
    the one difference that survives: the read is `document.documentElement`, while
    inheritance takes the nearest `[data-theme]` ancestor — the same on a direct
    load, but that is a property of the deployment, not of the code.

  No behaviour change in either package; prose and JSDoc only. A patch release is
  needed because the published artifacts _are_ these documents.

- 8bbebf1: fix(BlockGate): the direct-load fallback took its theme from the OS, so a dark page got a light card

  `DirectLoadFallback` read `prefers-color-scheme` through a local
  `usePrefersColorScheme` hook and stamped the result onto its own wrapper's
  `data-theme`. That attribute is the thing that decides the card's tokens, so on
  a light-OS machine the card painted **light on a deliberately dark page** — it
  overrode the page rather than following it.

  It now reads the one theme signal that can actually reach a directly-loaded
  block: `data-theme` on `<html>`, which the scaffolded `index.html` sets pre-paint
  from the host fragment (`#civitai-block=v1&theme=…`). `'light'` is the only value
  that buys light — absent, empty, `'auto'`, a typo, or no DOM at all (SSR) are all
  dark, exactly the rule the pre-paint script applies.

  Three things worth knowing:

  1. **Setting the attribute explicitly is load-bearing, so it stays.** The
     obvious simplification — drop `data-theme` and inherit — reintroduces the bug
     by another route: `@civitai/theme` ships
     `@media (prefers-color-scheme: dark) { :root:not([data-theme]) { … } }`, so a
     page carrying no `data-theme` hands its tokens straight back to the OS. An
     explicit attribute on the wrapper is what makes the card deterministic in a
     page that never set one.
  2. **The live OS listener is gone, not replaced.** A direct load has no host, so
     there is no `BLOCK_INIT` and no `THEME_CHANGE` — nothing can move the value
     mid-session, and a `matchMedia` subscription only existed to watch the signal
     this fix stops consulting. `readDocumentTheme()` is a plain read.
  3. **No API change.** `usePrefersColorScheme` was module-local and never
     exported; `BlockGate`, `DirectLoadFallback` and both their prop types are
     untouched. The embedded happy path never ran this code.

  🔴 **One consumer-visible inversion, stated because an upgrading block cannot act
  on it otherwise.** On a page whose `<html>` carries no `data-theme` — or carries
  any value other than `light` — the card is now dark where it used to follow the
  OS. For a block on the CURRENT scaffold that is the intended fix. For a block
  still on the PRE-0.61 scaffold it goes the other way: that `index.html` sets no
  `data-theme` and has no pre-paint script at all, and that page ends up **white
  under a light OS** — so a light-OS viewer opening `<slug>.civit.ai` directly now
  gets a DARK card on a WHITE page, where before the two matched. There the page
  theme _was_ the OS preference, so reading the OS was following the page; this
  release reads `data-theme`, which those pages never set.

  **The fix is to re-scaffold** (`civitai app init`), and the current
  `starters/civitai-block-starter` is the reference for what that buys: the page
  owns its own background, dark on the base rule with light only behind
  `html[data-theme='light']`, a pre-paint script that sets the attribute from the
  host fragment, and `src/App.tsx` keeping `documentElement` in step afterwards.
  Those parts are coupled — `tests/guards/boot-skeleton.test.mjs` asserts each of
  them — so take the starter as a whole rather than porting a rule or two across.

  🔴 **Do NOT hardcode `data-theme` on `<html>` as a shortcut.** On the pre-0.61
  scaffold nothing ever rewrites that attribute (its `App.tsx` stamps `data-theme`
  on its own wrapper, never on `documentElement`), so a hand-set value is permanent
  on **every** surface — the embedded block included, where it is not a cosmetic
  choice: measured in a real iframe, `data-theme="dark"` turns a see-through embed
  into an unconditional opaque `#121212` panel for every light-OS viewer. It also
  only half-works where you wanted it: `@civitai/blocks-react` injects its
  stylesheet from an effect, so on that scaffold the page is still the OS-coloured
  browser canvas until React mounts — `#ffffff` through first paint under a light
  OS, flipping afterwards. That window is exactly what the starter's inline
  `<style>` and `bootSkeleton: true` exist to own.

  ⚠️ **A page that sets `data-theme` to a value that is neither `light` nor
  `dark`** — `auto`, an empty string, a typo, or the right word in the wrong case —
  **gets a dark card AND `@civitai/theme`'s light root tokens.** Only those two
  values select a token block, and the OS-dark fallback is gated on
  `:root:not([data-theme])`, which any value defeats. The clean answer is to let
  the scaffold's pre-paint script own the attribute. If you set it by hand,
  `light` is free; `dark` also lines the tokens up, but it carries the embedded
  cost in the paragraph above, and from an `auto` baseline that cost is wider than
  it looks there — an `auto` embed is see-through under either OS, so `dark` makes
  it opaque for every viewer, not just light-OS ones.

  This release changes only the direct-load landing, never the embedded path.

  Covered by six cases in `test/BlockGate.test.tsx`, each fixture setting the OS
  preference to the OPPOSITE of the expected answer so it cannot pass by agreeing
  with both rules at once, plus an assertion that the OS is never _asked_ (not
  merely overruled). All six are red against the pre-change component; two mutants
  — inverting the comparison, and letting only an explicit `'dark'` be dark — are
  each killed by the cases that own them.

  This is the same decision already applied to the scaffolded starters
  (civitai-app-starters#509, civitai/cli#766): boot dark, take light only from the
  host, never from the OS.

- Updated dependencies [04c7425]
- Updated dependencies [04c7425]
  - @civitai/components@0.9.1
  - @civitai/theme@0.5.0

## 0.62.0

### Minor Changes

- b4e3f00: 🔴 BREAKING (dev host): `createMockHost` now gates storage on the scopes a manifest DECLARES, and the default is NONE

  **What breaks.** Any test or harness that exercises `useAppStorage()` or
  `useSharedStorage()` through `createMockHost` must now pass `declaredScopes`:

  ```ts
  import manifest from "../block.manifest.json";

  createMockHost({ declaredScopes: manifest.scopes, storage: {} });
  // or, in a test that only cares about storage mechanics:
  createMockHost({
    declaredScopes: ["apps:storage:read", "apps:storage:write"],
    storage: {},
  });
  ```

  Importing the manifest is the recommended form, because then the dev host and the
  real one draw from the same list and cannot drift. There is deliberately **no
  permissive flag** — see "why the default is empty" below.

  Without it, every `APP_STORAGE_*` / `SHARED_*` call rejects with the message the
  server sends (`storage set requires the apps:storage:write scope`). Blast radius
  in this repo was 26 tests across 2 files, both storage-mechanics suites; 1,735
  other tests were unaffected.

  **Why.** An app was built from the documented onboarding prompt, saved everything
  through `useAppStorage()`, and declared only `ai:write:budgeted`. It passed **198
  unit tests, the dev harness, `civitai app validate`, and a full submit** — then
  every save failed in production:

  ```
  "message": "storage set requires the apps:storage:write scope",
  "code": -32003,
  "data": { "code": "FORBIDDEN", "httpStatus": 403, "path": "apps.storage.set" }
  ```

  which the viewer saw as _"Saving failed for an unknown reason… try again"_.

  The mock host was the reason it got that far. Its own options doc said so in as
  many words — _"`APP*STORAGE*_` is answered either way (the mock host always serves
storage now)"* — so the **one storage failure mode that actually ships was the only
one the dev host could not produce**. It modelled the per-value cap, both
per-viewer budgets, the row limit and an induced transport failure, and not the
scope. The money path has had a scope model all along (`consentGranted`, a consent
  round-trip, an un-grantable case); storage had none.

  **Why the default is empty rather than permissive.** A permissive default would
  have left the old behaviour in place for every app that did not opt in — i.e.
  exactly the apps that did not know the scopes existed, which is the population
  this gate is for. An opt-in gate would have protected nobody who needed it.

  **What it does not change.** `ai:write:budgeted` keeps its own `consentGranted`
  flag, deliberately: `buzzBudget` is conditional on it and `setScenario` can toggle
  it mid-session, so folding it in would give one scope two sources of truth. Only
  storage reads `declaredScopes`.

  **Fidelity.** The refusal is the real host's own prose, so `classifyAppStorageError`
  returns `null` for it exactly as it does in production — `appStorageErrors.ts` is
  explicit that an authorization failure lands on the same field as a ceiling and
  classifies `null`, and that _"please try again" is the wrong copy for that arm_. A
  dev-only "scope denied" classification would have been fiction the real host never
  sends, and would have taught blocks to retry a manifest defect forever. This also
  means **no `@civitai/app-sdk` change and no peer-range bump** — every storage reply
  already carries `error?`, which app-sdk documents as the reject signal.

  **One row is measured; the rest are inferred.** The incident is direct evidence for
  exactly one pair — `apps.storage.set` → `apps:storage:write`, because the server
  named both. The other 14 rows read a `:read` scope onto a read op and a `:write`
  scope onto a write op, which is the only split the scope names admit but is still
  an inference about another service: there is no op→scope table in `@civitai/app-sdk`,
  none here, and the server's is not vendored. A row that is WRONG fails a CORRECT
  app, so the table is the suspect in that case, not the app. `SHARED_REPORT` is the
  row to doubt first — `report()` writes a row in the shared store, but a server is
  free to treat an abuse report as a moderation path outside that store's gate.

## 0.61.1

### Patch Changes

- d5cd3be: docs(useCheckpointPicker): retract the README's "currently **required**" clause — it contradicts the package's own shipped type

  `useCheckpointPicker`'s README section described the pre-`0.59.0` world and was
  never updated when `baseModelGroup` became optional. Two divergences from the
  JSDoc, which is correct and ships in the `.d.ts`:

  1. It asserted _"The parameter is currently **required** by this hook's type"_.
     `dist/hooks/useCheckpointPicker.d.ts` declares `baseModelGroup?: string`, and
     the same JSDoc opens with `🔴 OMIT THIS BY DEFAULT`. The README's claim was
     simply false as published.
  2. More consequentially, the README **never told the reader the key could be
     omitted at all**. Its closing clause read _"pass a family derived from a real
     checkpoint, and never `''`"_ where the JSDoc reads _"omit the key, or pass a
     family derived from a real checkpoint"_ — so the one piece of advice the
     optionality change exists to deliver was missing, and the section read as
     derive-it-always.

  Why it matters beyond this package: `civitai-developer-docs` generates the public
  hooks reference from this README, not from the `.d.ts`, so both defects were
  published to developer.civitai.com the moment its pin reached `0.61.0`
  (civitai-developer-docs#136). The sibling `useResourcePicker` section was already
  correct — _"Pass NO `baseModelGroup` by default"_ — which is why only the
  checkpoint hook was affected and why nothing flagged it.

  The paragraph is now the JSDoc's substance: omit by default, pass it only to stay
  inside a family the block already holds, and derive it from a real checkpoint when
  you do.

  3. 🔴 **And the EXAMPLE, which an adversarial audit caught after the prose was
     already fixed — the half that matters most here.** The section's sole example
     unconditionally passed `baseModelGroup: context.checkpoint.baseModel` under the
     comment _"Derive the family … never a literal"_, which is precisely the trap the
     `.d.ts` names: _"Passing the family you are already in … makes the picker offer
     only the ecosystem the user is trying to leave, and every other family becomes
     unreachable for the life of the session."_ Correcting the prose while leaving
     that example in place would have fixed the sentence a reader skims and kept the
     code they copy. The README now mirrors the `.d.ts`'s two-example structure: the
     unconstrained default FIRST, the derived form second and explicitly conditional.

     This matters more than the sentence because the arc that produced it concluded
     that **a weak model does not read API surface and infer a flow — it copies the
     nearest example.** The example was the artifact.

  No behaviour change — prose and example only. A patch release is needed because the
  published README _is_ the artifact the docs pipeline reads.

## 0.61.0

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

- 55bc9aa: Consent prompt-and-retry is now the DEFAULT on every consent-gated WRITE.

  A block that calls a capability whose consent-gated scope its token was minted
  without used to get a failure and nothing else; the app author had to write the
  prompt-then-retry dance by hand, and almost nobody did — so working apps looked
  broken. `submit()`, `createPost()`, `purchase()` and `tip()` now open the host's
  consent dialog naming the scope the call needs, wait for the grant, and retry
  the original call ONCE so it resolves as if it had just worked.

  🔴 **BREAKING — this is a behaviour change existing callers will notice.** A
  call that used to reject immediately can now stay
  pending for up to 60 s while the viewer answers a dialog your app did not open,
  and then succeed. Three test suites in this repo had to be given already-granted
  scopes because the new default absorbed the failures they were deliberately
  provoking (`test/mockHostScenarios.test.tsx`,
  `test/mockHostCustomComfy.test.tsx`, `test/useBuzzWorkflow.test.tsx`) — that is
  the same surprise an app's own tests will hit. `autoRequestConsent: false`
  restores the old behaviour per call.

  ⚠️ **Released as a MINOR, deliberately — the 1.0 declaration is deferred.** This
  entry asked for a `major` when it was written; that was reversed before release.
  The reasoning it recorded is what makes the reversal safe, so it is kept rather
  than deleted: under 0.x semver a `minor` already breaks a `^0.60.0` consumer, and
  `^0.60.0` resolves to `>=0.60.0 <0.61.0`, so **`0.61.0` and `1.0.0` are equally
  out of range** — a caret-ranged consumer does not receive this change
  automatically under either number, and gains no protection from the major. What a
  major would have bought is a louder signal in the version itself, which is not
  worth a one-way door; the signal lives in this entry's own 🔴 BREAKING line
  instead. (`starters/civitai-block-starter`'s `^0.60.0` pin is rewritten by the
  `chore(release): version packages` flow either way, so `check:starter-pins` is
  not left red by the bump.)

  🔴 **The retry re-sends the FIRST attempt's `idempotencyKey`** — the money-safety
  property, since a retry with a fresh key is a SECOND reservation against the
  viewer's Buzz. `submit()`, `purchase()` and `tip()` mint the key once, above the
  retry, and hand the same value to both attempts. Pinned on the literal wire
  values in `test/withConsentRetry.test.tsx` and mutation-checked: minting the key
  inside the retried closure kills 2 tests on the bridge rail (`submit()`) and 3 on
  the direct-fetch rail (`tip()`), each on a literal key-equality assertion.

  **`estimate()` is deliberately NOT routed.** It is a price read that blocks call
  from an effect keyed on the generation form, so it fires on mount and on every
  parameter change; prompting there would open a consent dialog with no user
  gesture behind it, once per edit. It keeps its old signature and its old
  rejection behaviour.

  It retries at most ONCE, never loops, and never retries at all when: the token
  already holds every scope the call needs (so every non-consent failure behaves
  exactly as before); the call failed BEFORE `BLOCK_INIT` landed, where there is no
  real token and so no fact about consent to read; the host has pushed
  `CONSENT_UNAVAILABLE` naming a scope THIS call needs; the viewer dismissed a host
  confirm (`declined`); there is no session at all (`signInRequired` — that routes
  to `useRequestSignIn()`); the component unmounted, INCLUDING during the 60 s
  wait; or the request timed out on a bridge with NO idempotency key
  (`createPost()`, collection follow), where a re-send would be a genuine second
  write rather than a replay. A timeout on a call that HAS a key is retried — same
  key, one operation. A viewer who never answers the dialog gets the ORIGINAL error
  back after 60 s.

  **Concurrent callers share one dialog.** Calls in flight together that need the
  same scope post ONE `REQUEST_CONSENT` and wait on it together, so a feed of tip
  buttons does not open a dialog per button. Each call still retries its own
  request with its own idempotency key, so N tips stay N transfers. This covers
  CONCURRENT waits only — sequential calls each get their own prompt, which is part
  of why `estimate()` stays out.

  New exported type `ConsentRetryOptions` (one field, `autoRequestConsent`) —
  accepted by every routed call above, on by default, opt out per call.
  `createPost()` takes a new optional trailing `options` argument.

  Also: `createMockHost`'s consent grant now returns the scopes the block ASKED
  for (filtered to the known vocabulary) instead of only `ai:write:budgeted`, so a
  `posts:write:self` grant is reachable in `pnpm dev` — it was not, which made this
  feature unexercisable locally for every hook but the workflow one. A grant asked
  for by name no longer also hands out `ai:write:budgeted` and `buzzBudget`, so the
  PARTIAL-grant case is reachable too; a `REQUEST_CONSENT` with no usable scopes
  hint still grants the budgeted scope, as before.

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

- 1bad5de: docs: teach the UNCONSTRAINED resource pick as the default

  `baseModelGroup` is an optional FILTER on `useResourcePicker` — the host hides
  every resource outside the family it is given — and the SDK has always
  implemented it that way. But the `@example` blocks and README examples passed a
  hardcoded `'SDXL'`, and those examples are generated into
  developer.civitai.com `apps/reference/hooks` — the README's per-hook `tsx` fence
  first, the hook's `@example` JSDoc only as its fallback — which AI coding agents
  fetch and copy verbatim. Apps shipped with the picker pinned to one ecosystem, so
  viewers' own valid LoRAs were invisible to them and the picker read as empty or
  broken.

  No runtime behaviour changes. The examples now show `open({ resourceType:
'LORA' })` as the default and the derived `baseModelGroup: checkpoint.baseModel`
  form (the shape the CLI's `page-money` scaffold already used) as the secondary
  case, and the `baseModelGroup` JSDoc on both pickers says what a literal costs.
  `tests/guards/picker-example-ecosystem-literals.test.mjs` fails the build if a
  picker example passes `baseModelGroup` a string literal again.

  Two doc-accuracy fixes and two guard holes closed on review:

  - The `''` note said the host resolves it to the ecosystem key `Other`, "so it
    narrows rather than widens". That is true on a **model slot** only — on a
    **page** the host drops a zero-length value and `''` behaves exactly like
    omitting it. The advice (never pass `''`) holds on both hosts; only the
    mechanism was wrong, and it lands verbatim in the published hook description.
  - `useResourcePicker`'s JSDoc pointed at `useBlockContext().context.checkpoint
?.baseModel`, which does not exist on the only host that answers this hook:
    `checkpoint` is a `ModelSlotContext` field, `BlockContext` is a union with no
    index signature, and `OPEN_RESOURCE_PICKER` is page-only. The page-surface
    source is `BlockResourceInfo.baseModel` — the `baseModel` of a Checkpoint a
    prior `useResourcePicker({ resourceType: 'Checkpoint' })` returned — and the
    examples now show that, self-contained, instead of a bare undeclared
    `checkpoint`.
  - The guard's markdown fence walker never recorded a fence whose info string was
    a language it does not scan (bash, json, html, sh, diff, …), so that fence's
    own closer opened a phantom block and swallowed the next real `ts`/`tsx` pair
    whole. Measured over the sweep corpus, **15** code fences were invisible to the
    scanner — including this package's own README quick-start, behind the bash
    install snippet above it — and a literal in any of them passed as clean. Now
    every fence opens a block; the count is 0.
  - The detector was a per-line `baseModelGroup:\s*['"]` regex, which missed a
    value on the next line, `checkpoint?.baseModel ?? 'SDXL'`, a ternary, `('SDXL')`
    / `String('SDXL')`, and a quoted `'baseModelGroup':` key (the last not even
    counted, so it could not hold the coverage floor up). It now reads the value
    expression across lines out of a comment-stripped copy, so a literal in a
    trailing comment is no longer a false positive and an interpolated template
    literal stays legal.
  - `useResourcePicker`'s two `@example` blocks are deliberately ordered
    constrained-then-unconstrained: the docs generator overwrites `jsdocExample` on
    each tag, so the LAST one is what gets published when the README fence is
    unavailable.

## 0.60.0

### Minor Changes

- 38d0907: `<civitai-menu>` is adoptable by an App Block: it works in a non-browser DOM, and
  its items can sit in a container the consumer owns.

  Two independent blockers, either of which alone stopped a real adoption (#485).

  **It threw in every non-browser DOM.** The element read its own open state through
  `:popover-open` and drove its panel with `showPopover()`. Neither exists in
  `jsdom` or `happy-dom` at any version, so a consumer's own suite — the
  `happy-dom` environment `@civitai/blocks-react/testing` is documented for — could
  not mount a screen containing a menu, let alone open one. The panel's visibility
  is now decided by a `data-open` attribute the element writes, which is true in
  every DOM and assertable outside a browser. `showPopover()`/`hidePopover()` are
  **still called wherever they exist**, so a real browser keeps the two things
  popover was chosen for: escape from a clipping ancestor via the top layer, and
  native light dismiss. One code path, not two — the attribute is the state, the
  popover API is presentation.

  **Its items could not be given an addressable hook.** `part="panel"` styles the
  panel but is not a query target, and `document.querySelector` does not pierce a
  shadow root, so a test id or analytics hook had nowhere to live. Wrapping the
  items in a `<div>` of your own used to break the menu outright:
  `assignedElements({ flatten: true })` returned the `<div>`, the `role="menuitem"`
  filter yielded zero items, and `show()` focused nothing. The menu now descends
  into assigned elements to collect items, in DOM order, so a consumer-owned
  container is a **supported pattern** — several containers, and wrapped mixed with
  unwrapped, included.

  `@civitai/blocks-react/testing` gains **`installPopoverShim`** (plus
  `PopoverShimHandle` and `PopoverShimOptions`) for consumers whose _own_ code calls
  into the popover API. The components do not need it. It is inert in a real
  browser, and it deliberately does not paper over the remaining limitation: under
  `happy-dom` a click on slotted content never reaches a listener on the `<slot>`
  Lit bound `@click` to, so a trigger click is silent. The shim measures that on
  install, exposes it as `slottedClicksReachSlots`, and warns — drive overlay
  elements with `show()`/`hide()` there.

  Both READMEs document the environment, the `show()`-not-click constraint, and the
  container pattern; `popover` previously appeared in no README in the repo.

  Minor rather than major for `@civitai/components`: nothing a consumer can observe
  from outside the shadow root changes. The `.panel` class name, `part="panel"`, and
  `:popover-open` matching in a real browser are all unchanged; what changed is
  which selector the element's _own_ rule keys on, plus strictly looser acceptance
  of the markup you may put inside it.

### Patch Changes

- Updated dependencies [c66ae73]
- Updated dependencies [38d0907]
  - @civitai/components@0.9.0

## 0.59.0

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

## 0.58.1

### Patch Changes

- e200fb9: The documented settings write path pointed at `/apps/installed`, a route that
  301s away. Three shipped sites said so; none of them says it now.

  Documentation only — no API, type or behaviour change. Two of the three are
  JSDoc under `src/`, so they reach **IDE hover for every consumer** through the
  emitted `.d.ts`. That is worse than a stale docs page: a reader never navigates
  to it, it arrives unbidden at the call site.

  The sites, enumerated rather than sampled — `/apps/installed` occurred exactly
  three times in shipped code and prose before this change, all in this package,
  and occurs **zero** times there now. (It still appears in text _about_ the
  retraction — this changeset, and the guard that enforces it — both of which sit
  outside the guard's corpus. Inside the corpus the guard cannot tell a live claim
  from a quoted retraction, and deliberately fails on either; its header says so):

  - `src/hooks/useBlockSettings.ts` — _"settings are written on the platform
    `/apps/installed` page"_.
  - `src/ui/SettingsForm.tsx` — a four-item _"Designed to be used from"_ list.
  - `README.md` — the `useBlockSettings()` section, repeating the hook's docblock.

  **What is actually true**, verified against civitai/civitai at `origin/main`:

  - `/apps/installed` is retired. `next.config.mjs` 301s it to `/apps/activity`,
    and `src/__tests__/pages/apps-activity-redirect.test.ts` pins that redirect.
    There is no `src/pages/apps/installed.tsx`.
  - Settings are written by civitai's own app settings panel,
    `src/components/Apps/AppSettingsModal.tsx`, through
    `trpc.blocks.upsertSubscription`.
  - That panel builds its form from the same manifest `settings` declaration but
    with its **own widgets**. It does not render this package's `SettingsForm`:
    the only occurrence of that name in civitai's tree is a comment in
    `src/server/schema/blocks/manifest-settings.meta.schema.ts`. The control for
    that zero is that civitai _does_ import `@civitai/blocks-react` elsewhere
    (e.g. `src/components/AppBlocks/IframeHost.tsx`), so the absence is real and
    not an artefact of the package being unused there.

  `SettingsForm`'s four-item list was false in every item, not just in the URL:
  `/apps/installed` is retired, item 2 depended on it, there is no
  `/apps/[appBlockId]/settings` page, and no component under `src/components/Model`
  renders a settings form. The list is replaced by what the component actually is
  — a headless form for the block author's own UI, whose `onSubmit` persists
  nothing by itself.

  **No replacement URL is named, deliberately.** Naming one is how this text
  rotted: the route was correct when written and became a 301 under it. The
  corrected prose describes the mechanism and the owner instead, reusing the
  wording an earlier fix to the unpublished example docs already settled on. The
  one write a block _can_ perform itself — the viewer's checkpoint, via
  `SET_USER_CHECKPOINT` — is now named, because that is the question a reader who
  wanted a write path is really asking.

  Guarded by `tests/guards/retired-platform-routes.test.mjs`, which fails if any
  published package names a retired `/apps/*` route. It was mutation-tested
  against each of the three pre-change sites individually: every one turns the
  guard red with its own error, and the guard is green with all three fixed.

- d0794eb: README: "The hooks" promised _"one minimal snippet each"_. It is not one each —
  six of the hooks exported from the package root have no snippet in that section.
  The claim is now true, and the gap is named.

  Documentation only — no API, type or behaviour change. The README ships inside
  the published tarball and reaches the npm package page and IDE hover, so a false
  coverage claim there is a defect a consumer reads: it tells a reader that a hook
  absent from the section does not exist.

  Enumerated, not sampled. The package root (`src/index.ts`) value-exports **36**
  identifiers matching `use[A-Z]…`; the section documents **30** of them with a
  per-hook heading and a fenced snippet. Of the six remaining:

  - `useGatedImages()`, `usePublishGenerationOutputs()`, `useSaveImage()`,
    `useTip()` and `useTipAllowance()` have **no snippet anywhere** in the README.
    `useSaveImage()` was not mentioned in it at all; the tip pair appeared only
    inside the `/ui` `TipButton` row, and the other two only as prose asides in a
    neighbouring hook's section.
  - `useDirectLoad()` **does** have a snippet — under "Direct-load fallback",
    not under "The hooks" — so the section is the thing that was incomplete, not
    the documentation.

  **No snippets were invented.** Writing five new examples is new content, not a
  correction, and each identifier and field in them would need verifying against
  the built declarations. Instead the headline claim is now scoped to the hooks
  that have a section, the type declarations are named as the authoritative export
  surface, and the six are listed with a pointer to where the tip pair's usage
  rules already live. The `useDirectLoad()` line is a cross-reference, so that hook
  is now reachable from the section a reader searches first.

  The count itself is kept out of the prose: a coverage figure in a README is
  unguarded by every check in this repo (`pnpm typecheck:readme` typechecks
  snippets, not assertions about coverage), so it would rot on the next hook added.
  The list of uncovered hooks can go stale too — but it goes stale _visibly_, and
  it is greppable, which a number is not.

- Updated dependencies [4aa3a9f]
  - @civitai/components@0.8.0

## 0.58.0

### Minor Changes

- b25658e: `useBlockToken().refresh()` now resolves WITH the new `BlockToken` — the
  401-retry path this SDK documents was re-sending the stale JWT.

  `refresh()` returned `Promise<void>`. It forced a token mint and resolved once
  the new token was applied to the transport snapshot, but it handed the caller
  nothing, so the documented retry could only reach for the `raw` already in
  scope:

  ```tsx
  let res = await doFetch(raw);
  if (res.status === 401) {
    await refresh();
    res = await doFetch(raw); // ← the SAME stale token
  }
  ```

  That `raw` is a `const` captured by the closure the callback is already
  executing in. Awaiting `refresh()` updates the snapshot and re-renders the
  component, but it cannot reassign that binding — a re-render creates a _new_
  closure while the in-flight one keeps its old value. So the retry re-sent the
  token that had just been rejected and 401'd for exactly the reason the first
  call did, making the retry path inert. The resolved token is the only in-scope
  handle on the fresh JWT, which is why it is now returned:

  ```tsx
  let res = await doFetch(raw);
  if (res.status === 401) {
    const fresh = await refresh();
    res = await doFetch(fresh.raw);
  }
  ```

  The resolved value is read off the transport snapshot, not re-parsed from the
  reply, so it is the very `BlockToken` the next render observes — `scopes` and
  `buzzBudget` included, not just `raw`.

  **MINOR, not a breaking change — verified rather than assumed.** This widens the
  return type, so every existing call shape still compiles: `await refresh()`
  ignoring the value, `void refresh()`, `.then(() => …)`, destructure-then-call,
  and passing `refresh` where a `() => void` callback is expected (TypeScript's
  return-type-`void` rule covers that last one). The one class that does break is
  explicitly annotating a location as `Promise<void>` —
  `const r: () => Promise<void> = refresh` — because `Promise<BlockToken>` is not
  assignable to `Promise<void>`. There is no such annotation anywhere in this
  repo, and no test asserted the resolved value was `undefined`.

  Also corrects the pattern everywhere this repo taught it: the hook's JSDoc
  (`@returns` and the `@example`), `packages/civitai-blocks-react/README.md`, and
  the `scopes-api` example's `App.tsx` and `README.md`.

  > `developer.civitai.com`'s `apps/reference/hooks.md` carries the old example in
  > a GENERATED region. It is fixed by publishing this change, bumping the docs
  > pin, and re-running `gen:appblocks:md` — a follow-up that can only start after
  > this is on npm.

## 0.57.4

### Patch Changes

- c94b40c: README: delete the rotted per-module byte table, the `pnpm pack` diff, and the
  section re-arguing the `./live` split.

  Documentation only — no API, type or behaviour change. The README ships inside the
  published tarball and reaches the npm package page and IDE hover, so a stale
  hand-typed figure there is a defect a consumer reads.

  The byte table and the pack diff were **deleted rather than refreshed**: a
  hand-typed byte count in prose is unguarded by every check in this repo and rots
  again on the next build. The facts a reader needs — that these modules ship in
  every install, that they are tree-shaken out of application bundles, and that
  `files` plus `tsconfig` (not the `exports` map) decide tarball contents — survive
  without naming a number. The measured figures remain on the record in
  `CHANGELOG.md` for `0.55.0`.

- Updated dependencies [5c28d23]
- Updated dependencies [d5f1afa]
  - @civitai/components@0.7.1

## 0.57.3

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

- Updated dependencies [c49ade1]
- Updated dependencies [c49ade1]
  - @civitai/components@0.7.0

## 0.57.2

### Patch Changes

- Updated dependencies [f84cf81]
  - @civitai/components@0.6.0

## 0.57.1

### Patch Changes

- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
- Updated dependencies [266a021]
  - @civitai/components@0.5.0
  - @civitai/theme@0.4.0

## 0.57.0

### Minor Changes

- cab0ee5: Name the `responseToResources` parameter, and gate the public type surface on the built `.d.ts` (#379).

  **`minor`, and the only reason it is not `patch`: two types gain a public name.**
  `@civitai/blocks-react` now exports `RawGenerationResourcesResponse` and
  `RawGenerationResource`. Nothing is removed, nothing is renamed, no existing
  import can break.

  ## What #379 actually was, re-measured

  The issue reported **47 reference sites where a public export names a type the
  consumer cannot import**, measured at `eed2df5`. Re-derived at `e993cf0` through
  the TypeScript API over the built `.d.ts` of every `exports` key, the count is
  still 47 — but it is **not the same 47**. #416 had already closed every
  `Use<Hook>Return` the issue named; six further names it listed (`ScanEntry`,
  `OriginMatcher`, `PendingRequest`, `ActiveToast`, and `liveHost`'s three trpc
  result types) are local-variable and private-field types that never reach a
  `.d.ts` at all; and `UseImageUploadOptions` is exported today. The matching total
  is coincidence.

  Classified by POSITION, **46 of the 47 are not friction**, and that was measured
  rather than argued. An external consumer project — outside the workspace,
  installed from the real `pnpm pack` tarballs — constructs, reads, stores and
  wraps every affected exported type without ever naming the hidden one, at **0
  type errors**, while a companion file importing the 8 hidden names directly
  errors on **all 8** (`TS2305` / `TS2459` / `TS2724`). An exported interface that
  `extends` a non-exported base inlines every member: a consumer writes
  `ExchangeCodeOpts` and gets `clientId` / `clientSecret` / `baseUrl` /
  `fallbackScope`, and `Pick<RefreshTokenOpts, …>` names the shared half.
  `Extract<ResourceCardProps, { variant: 'card' }>` names a union arm.
  `keyof WorkflowStepTemplates` is `keyof StepTemplateMap` — which is
  non-exported **by design**, with an invariant and a test in
  `@civitai/app-sdk/orchestrator/steps` that exporting it would break.

  ## The one real defect

  `responseToResources(raw: RawGenerationResourcesResponse | null | undefined)` —
  an exported function's **parameter**. A caller doing its own fetch has to produce
  that value, and the only way to type the fetch was
  `Parameters<typeof responseToResources>[0]`: naming the function in order to name
  its input. Both the response and its row type are exported now, because a
  response type whose `items` element had no name would move the same problem one
  level down. They are the WIRE shape — every field optional and unvalidated, so
  the mapper survives a malformed row. Type a fetch with them; the checked shape is
  the `BlockResourceInfo[]` the mapper returns.

  ## The guard

  `pnpm check:public-types` resolves every type reference in every built `.d.ts`
  entry against what the `exports` map actually publishes. Return types, function
  parameters and callback returns must be exported outright; every other position
  is on an audited exemption ledger that records the name-free route a consumer
  takes, asserted as an exact multiset so a new violation fails until someone
  writes the route down. It fails loudly on an unbuilt tree rather than reporting a
  vacuous zero, and `--self-test` runs a deliberately-unexported fixture and its
  exported twin before the real scan is believed.

- 95e8d8f: Make two `src/internal/validate.ts` guards do what their comments claimed (#384, #394).

  **`hidden` gated images are now narrowed structurally, not by banning one spelling (#384).**
  `isValidGatedImage`'s docblock said a `hidden` entry is "ONLY `imageId` + `status`"; the
  code rejected exactly one key, the literal `url`. A host attaching `previewUrl`, `src`,
  `imageUrl` or any other field to a WITHHELD image forwarded it straight to
  `useGatedImages().getImages()` — measured, not inferred: each of those four spellings
  reached the consumer on the previous release.

  The fix is PROJECTION, not rejection. `projectInboundPayload` runs on every
  `IMAGES_RESULT` at the transport boundary — before `pending.resolve`, so a consumer using
  the public `getTransport()` + `sendTypedRequest()` is covered as well as one using the
  hook — and narrows each `hidden` entry to exactly `{ imageId, status }`. A `url` on a
  `hidden` entry stays fatal, because the contract explicitly forbids that key and its
  presence is a live moderation breach worth surfacing loudly.

  **Consumer-visible behaviour change, and the reason this is a `minor`:** a block that was
  reading an extra field off a `hidden` entry stops seeing it. That is the point of the
  change, but it is a change. Nothing in the documented `BlockGatedImage` contract ever
  promised those fields, and `visible` entries are untouched (returned by identity).

  Rejection was the literal ask in #384; projection was chosen instead because rejection
  fails the WHOLE batch — `isValidImagesResult` returns false for one bad entry,
  `handleMessage` drops the reply before correlation, and `getImages()` then hangs to its
  transport timeout rather than rejecting. The host is a separate repo on a separate release
  cadence, so an allowlist-by-rejection would turn any future host-side field addition into a
  block-wide hang. Dropping the key gives the same guarantee at no forward-compat cost.

  **`payloadValidatorFor` is now exhaustive over `ParentToBlockMessage` at compile time (#394).**
  Adding a member to the union without a validator entry previously type-checked, built, and
  shipped an unvalidated path that reached `pending.resolve` and push handlers. The
  `default:` arm now binds the switch subject to `never`, so the omission fails `tsc`:

  ```
  error TS2322: Type '"SYNTHETIC_MUTANT_RESULT"' is not assignable to type 'never'.
  ```

  The runtime `default:` still returns `null` for a type the union does not declare, which is
  now a documented choice rather than an accident: such a type cannot reach `pending.resolve`
  or a push listener (both keyed to the union) and matches none of the `isMessage` branches,
  so failing closed would protect nothing while making every older block in the fleet warn
  and emit a rejection beacon the first time a newer host ships a new message type.

- a07f7e9: Give every auto-fetching hook a latest-wins request guard, settle `useImageUpload`'s pending scan promises on unmount, and stop `useTipAllowance` spinning forever without a host origin (#392, #393, #398).

  **#392 — a slow earlier reply could overwrite newer state, in EIGHT hooks.**
  `useAppWorkflows`, `useBuzzAccounts`, `useBuzzBalance`, `useBuzzTransactions`,
  `useDailyCompensation`, `useTipAllowance`, `useViewer` and `useWildcardPack` each
  guarded only _unmount_. Nothing correlated a reply with the request that produced
  it, so an out-of-order resolution silently won. The concrete shape: a `params`
  change (the viewer clicks "next page") changes `refetch`'s identity, the mount
  effect re-runs, and request B goes out while A is still in flight — B paints page
  2, then A lands and repaints page 1 **and** rewinds `cursor` to page 2's value,
  so "next" re-fetches the page already on screen and the viewer is wedged. The
  transport correlated each reply to its own request correctly throughout; the
  defect was purely in which reply the hooks let write state.

  All eight now share ONE guard, `useRequestSequencer`, rather than eight copies of
  a predicate that was wrong in the same direction at all eight sites. It supersedes
  `mountedRef` instead of sitting beside it: `isCurrent(token)` is false for a
  superseded request AND after unmount.

  🔴 **The issue filed this as SEVEN hooks**, excluding `useTipAllowance` because
  its `inFlight: Set<AbortController>` was read as already sequencing. It is not:
  that set is drained only by the unmount cleanup, so two overlapping `refetch()`es
  neither abort each other nor correlate their replies. It is in the fixed set, and
  the regression test for it fails on the previous release exactly like the other
  seven.

  **#393 — `useImageUpload`'s pending `scanStatus()` promise never settled on
  unmount.** The cleanup cleared each waiter's backstop timer and stopped there,
  which removed the only remaining path to a settled promise: the verdict listener
  was gone, so nothing could arrive, and the timeout that would have resolved it had
  just been cancelled. An `await scanStatus(handle)` in flight at unmount hung for
  the life of the page. Unmount now RESOLVES every waiter with the hook's existing
  retryable shape — `{ status: 'error', message: 'scan status unavailable (the
upload hook unmounted)' }` — never a rejection, so no caller needs a new
  `try`/`catch`. The tracking map is dropped too, so a `scanStatus()` call made
  after unmount takes the immediate unknown-handle path instead of arming a
  ten-minute wait against a listener that no longer exists.

  **#398 — `useTipAllowance` spun forever with no error when the host origin never
  arrived.** `loading` initialises `true` and `refetch` bailed on `!host` before
  touching it, so on any surface where `BLOCK_INIT` never lands (a direct or
  unembedded load, `InlineTransport` before bootstrap) the documented
  `if (loading) return <Spinner/>` pattern rendered forever with no diagnostic. The
  hook now waits a bounded 30s — the origin is absent during every healthy boot too,
  so an immediate error would flash on every embedded block — and then settles to
  `loading: false` with a named `Error`. The sibling divergence the issue flagged is
  deliberate and kept: `useTip` and `useGenerationResources` are imperative (the
  caller holds a promise) so they reject immediately with their own named errors;
  `useWildcardPack`'s early `setLoading(false)` is a `modelVersionId` validity guard
  and that hook never reads the host origin at all.

  **Why `minor`, not `patch`:** two of the three change what a CORRECT consumer
  observes, not just what a broken one does. A `scanStatus()` promise that used to
  hang now resolves with an `'error'` verdict, so code awaiting it proceeds where it
  previously stopped; and `useTipAllowance` now surfaces an `error` where an
  un-embedded block previously stayed `loading: true`, so a consumer branching on
  `error` renders an error state where it used to render a spinner. The #392 half
  alone would be a patch.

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

- f913811: Normalise `allowedParentOrigins` entries, and name the origins actually seen when `BLOCK_INIT` times out (#397).

  `OriginMatcher` only `.trim()`ed each entry and then compared it to `event.origin`
  by raw string equality. A browser reports an origin with no trailing slash, a
  lowercase scheme and host, and default ports elided — so `https://civitai.com/`,
  `HTTPS://CIVITAI.COM` and `https://civitai.com:443` each produced an allowlist
  that matched nothing, a block that sat blank for ten seconds, and a timeout error
  that named neither the origin that arrived nor the allowlist it was checked
  against.

  Entries are now canonicalised with the URL parser. Accepted as equivalent: a
  trailing slash, scheme/host case, an explicit **default** port, and an IDN host
  (normalised to the punycode a browser reports). Deliberately still significant: a
  **non-default** port, the scheme, a trailing-dot host, and the exact host — a
  prefix collision such as `https://civitai.com.evil.com` never matches
  `https://civitai.com`. Wildcard entries (`https://*.civitaic.com`) go through the
  same canonicalisation, so they obey the same rules instead of a second copy of
  them.

  🔴 Only ENTRIES are normalised. The candidate handed to `matches()` is still
  compared as given, because a real `event.origin` is already canonical and a
  `.origin` round-trip on the candidate could only add accepts (`new
URL('https://civitai.com/evil').origin` is `https://civitai.com`).

  An entry that is not a bare origin now **throws at construction** instead of being
  silently kept as an entry that can never match: no scheme, a path/query/fragment,
  credentials, or a scheme whose origin serialises to the literal `"null"` (which is
  also what a sandboxed opaque frame reports, so accepting it would allowlist every
  opaque frame at once).

  The init-timeout error now reports which origins were received and rejected, which
  were accepted without yielding a valid `BLOCK_INIT`, or that nothing arrived at
  all — bounded to five distinct origins per bucket, and labelled as truncated past
  that. A pre-init rejection also warns once per distinct origin.

  **Why `minor`, not `patch`:** the permissive half accepts allowlist spellings that
  previously matched nothing, which changes observable behaviour for existing
  configs; and the strict half turns four classes of malformed entry from a silent
  no-op into a constructor throw. Both are behaviour changes rather than fixes to a
  crash, so this is not a bugfix-only release even though the permissive direction is
  what motivated it.

- d2b9ef5: Close the two ways `dev:live` diverged from the protocol it claims to mirror: three
  block→parent messages that got no reply at all, and a picker that dropped a required
  field (#386, #391).

  **MINOR, not patch, and for two separate reasons.** `createLiveHost` gains capability it
  did not have — `SHARED_GET` and `SHARED_REPORT` are now SERVED — which is new
  functionality rather than a repair of existing functionality. And `#391` changes a
  payload consumers RECEIVE: `RESOURCE_PICKER_RESULT.selected.modelType` was `undefined`
  in `dev:live` and now carries the resolved type. No public API is removed or narrowed;
  `@civitai/blocks-react/live` still exports exactly `createLiveHost` + `LiveHostOptions`.

  ***

  ### `SAVE_IMAGE`, `SHARED_GET` and `SHARED_REPORT` no longer hang for 30 seconds (#386)

  `liveHost.ts`'s dispatch switch ends in `default: return` — a fall-through that sends
  NOTHING back. Three block→parent types had no `case` at all, so a block calling
  `useSaveImage().saveImage(…)`, `useSharedStorage().get(key)` or `.report(key, reason)`
  under `dev:live` got silence, then a generic `RequestTimeoutError` after the 30 s
  `DEFAULT_REQUEST_TIMEOUT_MS` — while the identical call resolved under `dev:mock`. The
  developer's only evidence was "live is broken, somehow, after 30 seconds".

  They were also the only three silent ones. Every other capability the live host cannot
  serve already refuses explicitly, with a `logOnce` and an honest reply.

  Two of the three are now **served**, one is **refused**, and the split is not arbitrary:

  - **`SHARED_GET` → `apps.shared.get`** and **`SHARED_REPORT` → `apps.shared.report`**,
    on the same block-token convention as the eight `SHARED_*` bridges already forwarded.
    Neither needs host chrome or a session, so refusing them would have been a limitation
    this host does not actually have. `SHARED_GET` resolves a missing / hidden / withdrawn
    row to `item: null` with **no** `error` — a `?g=<key>` deep-link must not be able to
    tell "hidden from you" from "does not exist". The row mapper is now ONE function
    shared with `SHARED_LIST` instead of an open-coded copy, and it forwards `viewerVoted`
    when the server sends it, so a deep-linked row hydrates its vote button instead of
    guessing.

  - **`SAVE_IMAGE` is REFUSED, and refusing is the point.** The real bridge is a security
    boundary, not a convenience: the host fetches the blob in its UNSANDBOXED top frame,
    allowlisting a `url`'s origin to the civitai image/blob CDN, and routing an `imageId`
    through the same per-viewer gated read that backs `GET_IMAGES_BY_IDS`. This harness
    has neither gate — the allowlist is the production host's, not this SDK's. A dev-side
    "download it anyway" would accept URLs production refuses and let a block ship having
    never once handled the refusal; inventing a divergent allowlist would be a security
    posture nobody reviewed, exercised only in dev. So it replies immediately with an
    actionable error naming `dev:mock`, rather than the silent 30 s hang.

  The gap is now **structural**. `tests/guards/livehost-message-coverage.test.mjs` asserts
  that every member of the protocol's own `BLOCK_TO_PARENT_MESSAGE_TYPES` is a `case` in
  `liveHost.ts` (except `BLOCK_HELLO` / `BLOCK_MESSAGE_REJECTED`, which the protocol
  documents as having no reply at all), that neither host cases on a label the protocol
  does not declare, and that the live-vs-mock case-set difference is EXACTLY the declared
  fire-and-forget ledger. `tsc` cannot make any of those claims: the switch subject is a
  widened `string`, so the switch is exhaustive by construction and a typo'd label
  type-checks.

  🔴 The ledger fails on **GROW and SHRINK** — it is a set equality against a declared
  expected difference, not a one-directional "every mock case exists in live". That
  one-directional shape is exactly what let an extra `./css/tabs` subpath ship in #359.
  Both directions were mutation-tested: adding a spurious live-only case and giving
  `mockHost` a case for a live-only type each fail on the ledger's own assertion.

  `liveHost.ts`'s header claimed `OPEN_BUZZ_PURCHASE` was "the ONE capability live mode
  still cannot SERVE". That was already false when it was written — five other handlers
  refused — and it is now corrected to the full list, with the reason each one refuses
  ([#14](https://github.com/civitai/civitai-app-starters/issues/14)).

  ### The live picker no longer drops the required `modelType` (#391)

  `OPEN_RESOURCE_PICKER` with `resourceType: 'Checkpoint'` replied on
  `RESOURCE_PICKER_RESULT` with a `cardToCheckpoint()` projection — five fields, **no
  `modelType`** — while `BlockResourceInfo.modelType` is **required** and every consumer
  reads it. The overlay branched its converter on the picker's REQUESTED TYPE
  (`opts.type === 'Checkpoint'`), never on the channel it was replying to, and the live
  host never passed the channel down at all.

  The fix separates the two facts rather than patching the symptom: the reply channel now
  travels with the request (`OpenPickerOptions.resultChannel`, required) and `selectCard`
  branches on THAT. `cardToResource` already resolved `modelType` correctly — preferring
  the card's own REST-reported type, falling back to the requested type — so a Checkpoint
  asked for on the resource channel now comes back `modelType: 'Checkpoint'`.

  **This is now a compile error, not just a test.** `PickerSelection` is discriminated by
  `channel` and keyed to the shape that channel's consumers expect, so reintroducing the
  bug — pairing `RESOURCE_PICKER_RESULT` with a `BlockCheckpointInfo` — fails `tsc` with
  `Property 'modelType' is missing in type 'BlockCheckpointInfo' but required in type
'BlockResourceInfo'`. Measured, by reapplying the original branch.

  🔴 The compiler covers ONE direction. The mirror mistake — a `BlockResourceInfo` sent
  down the CHECKPOINT channel — is structurally assignable and `tsc` reports nothing
  (measured: 0 errors). A runtime test pins that half instead, asserting the
  checkpoint-channel payload still has exactly its five keys. The two channels keep two
  contracts; they were deliberately not collapsed into one shape.

  `PickerSelection`'s discriminant changed from `kind` (`'Checkpoint' | 'LORA'`) to
  `channel`. Both it and `OpenPickerOptions` live in `src/internal/` and are not part of
  any published subpath's export surface.

- 4e905e5: `SettingsForm` now tracks its props instead of seeding once on mount, and `liveHost.ts`'s
  header enumerations are measured rather than typed (#396, #387).

  **MINOR, not patch.** #396 is a bug fix, but it changes two things a consumer can observe
  and may have built around, so it is not a silent repair:

  - `initialValues` goes from **mount-only to live**. Passing a new object after mount now
    re-seeds every visible field the user has not edited. A host that deliberately mutated
    the prop between renders while relying on the form ignoring it will see different
    values on screen.
  - **The submitted key set is now scoped to the current `forScope` slice.** `onSubmit`
    previously received whatever keys were visible at MOUNT; it now receives exactly the
    keys visible NOW. A host reading a key outside the current slice off that payload will
    find it absent.

  The defects both came from one cause: `values` was a `useState` lazy initializer (runs
  exactly once) while `visibleFields` was a `useMemo` (recomputes). They drifted, two ways:

  1. **Async `initialValues` were dropped.** The normal shape is `{}` while a fetch is in
     flight, then the stored row. The form rendered manifest defaults for ever, and Save
     wrote those defaults back **over** the user's stored value.
  2. **A `forScope` flip submitted the wrong slice.** Flipping `publisher` → `viewer` on a
     mounted form recomputed `visibleFields` to the viewer slice while `values` still held
     the publisher keys — so the viewer fields rendered blank (the manifest `default` was
     skipped, the seed had already run) and `onSubmit` posted the **publisher slice's keys
     under a viewer-scope save**.

  `values` is now derived — a re-seed from `(visibleFields, initialValues)` overlaid with
  the user's own edits — so (1) fixes itself and (2) is closed **structurally**: the merge
  walks the seed's keys, so a key outside the current slice has no path into the submitted
  object at all, whatever is left in edit state.

  #387 is documentation and a guard, no runtime change. `liveHost.ts`'s header claimed "the
  only network it does is (a) `GET /api/v1/blocks/me` and (b) the four
  `blocks.{estimate,submit,poll,cancel}Workflow` tRPC mutations" while the file called 29
  tRPC procedures — several of them documented twenty lines further down in the same
  header. That claim is replaced by a description of the two real fetch chokepoints plus a
  `--- BEGIN DERIVED ---` block that `tests/guards/livehost-header-enumerations.test.mjs`
  regenerates from the source and asserts, so the counts cannot go stale again unnoticed.
  The refusal bullet list under SCOPE is pinned the same way, by set equality against the
  handlers that actually refuse.

### Patch Changes

- 6317fca: One predicate decides `requestId` routability, in one place (#395).

  **`patch`, and the reasoning is the interesting part.** Nothing is added to or
  removed from the published surface — `isRoutableRequestId` / `isWireRequestIdShape`
  live in `src/transport/requestId.ts` and are deliberately NOT re-exported from the
  entry. Every validator behaves exactly as before. Two behaviours _did_ move, and
  both are on values the SDK itself cannot produce (`sendRequest` always assigns a
  non-empty id from `nextRequestId()`), reachable only by a hand-built message or a
  buggy peer:

  - **The dev/mock hosts now decline a request carrying `requestId: ''`** instead of
    answering it with an equally uncorrelatable `requestId: ''` reply. The block's
    end state is unchanged — that reply never settled anything and the request timed
    out either way — so this removes an unroutable message from the wire rather than
    changing an outcome.
  - **A non-string `requestId` is no longer echoed onto `TOKEN_REFRESH_RESPONSE`.**
    The old `...(requestId ? { requestId } : {})` was a _truthiness_ test, so a
    numeric id was spread straight back — and then failed the block's own
    `isValidTokenRefreshResponse`, dropping the whole message _including the token
    update it exists to deliver_. The field is now omitted and the message validates.
    This is strictly a repair.

  Because the second bullet is a repair on a malformed-input path and the first is
  observable only through `createMockHost`, this is not a behaviour consumers can be
  relying on. Both are pinned by tests that are **red against the previous host
  sources and green here**.

  ## What was actually wrong

  "A reply with no `requestId` is unroutable" was stated in prose and open-coded at
  **64 sites in five spellings**, measured on `e993cf0`:

  ```
  33 x  p.requestId !== undefined && typeof p.requestId !== 'string'   validate.ts
   1 x  !isNonEmptyString(p.requestId)                                 validate.ts
  26 x  typeof requestId !== 'string'                                  liveHost/mockHost
   2 x  typeof <expr>.requestId === 'string'                           iframeTransport.ts
   2 x  ...(requestId ? { requestId } : {})                            liveHost/mockHost
  ```

  #395 was filed on the theory that these disagreed about `null`. **They did not** —
  every one of the 64 rejects `null`. The two spellings the issue counted as
  differing on `null` were TYPE ANNOTATIONS on the _payload_
  (`{ requestId?: unknown } | undefined` vs `… | null | undefined`), not runtime
  predicates, and both of those sites runtime-guard the payload anyway. What they
  genuinely disagreed about is the **empty string**: three spellings accepted `''`
  as a correlation id, one (`isValidImageScanResolved`) required non-empty, and the
  two truthiness spreads dropped it.

  ## The two questions, kept apart on purpose

  Collapsing them would have been the real regression:

  - `isRoutableRequestId` — "can this correlate a reply to a pending request?"
    **Non-empty string.** `''` can never be a key in the `pending` table, so this is
    free at both routing sites and now agrees with the one validator that already
    said so.
  - `isWireRequestIdShape` — "is the field well-formed on the wire?" **Absent, or any
    string, `''` included.** Deliberately looser: a validator returning `false` drops
    the whole message at the trust boundary, and
    `isValidTokenRefreshResponse`'s docblock spells out what that costs against a
    pre-v2 host. Routability is decided later, and an unroutable-but-well-formed
    reply is delivered to push listeners rather than discarded.

  `isRoutableRequestId(v) ⇒ isWireRequestIdShape(v)`, strictly — `''` and `undefined`
  sit in the gap, and a test asserts exactly those two are in it.

  Enforced by `tests/guards/blocks-react-requestid-routability.test.mjs`, which
  detects the decision **shape** rather than a spelling (a `typeof` before the
  operand, a comparison / logical / ternary operator beside it, a boolean coercion
  around it) and names in its own docblock what it cannot see — chiefly an aliased
  local, which has a test of its own pinning the hole as a hole.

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

- Updated dependencies [bcc24bf]
  - @civitai/components@0.4.3
  - @civitai/theme@0.3.2

## 0.56.1

### Patch Changes

- 8b1c098: Stop shipping maintainer post-mortem prose in the published artifact.

  `package.json`'s `comment-peerDependencies` array was 142 lines — 10,574 B of a
  12,734 B `package.json`, 83% of a file npm downloads on every install (#375).
  The prose moved to `PEER_FLOOR.md`, which this package's `files` field excludes
  from the tarball; the key stays as a one-line pointer, and a guard caps the total
  serialized size of every `comment*` key at 500 B so it cannot regrow. The
  published `package.json` drops from 12,734 B to 2,429 B.

  `README.md`'s version-compatibility table also asserted a current
  `peerDependencies` floor (`>=0.29.0 <1.0.0`) that `package.json` has contradicted
  since #309/#317/#344/#371 moved it to `>=0.49.0 <1.0.0`, together with a "npm
  will not warn you" claim that is now false in the other direction (#383). Both
  rows are scoped to the versions they describe; the README no longer states a
  current floor at all — `package.json` carries it.

  No behaviour, API or peer-range change.

## 0.56.0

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

## 0.55.1

### Patch Changes

- b22670b: Read the parent-origin allowlist env vars with **literal** keys instead of a computed
  `readEnv(key)` lookup. Two defects, in opposite directions, both invisible to a unit test
  that only asserts what `readAllowedOriginsFromEnv()` returns.

  **Leak.** `dist/internal/detector.js` read `import.meta.env?.[key]`. Vite substitutes
  `import.meta.env.SOME_LITERAL` at build time by static analysis; a computed key cannot be
  analysed, so Vite falls back to inlining the **entire env object** at the access site.
  Every `VITE_*` variable a block app defines — `VITE_LIVE_BLOCK_TOKEN` included — was
  therefore emitted into its production bundle. Reproduced against the published
  `@civitai/blocks-react@0.55.0` tarball and against a Vite 8 build.

  **Silent miss.** The same helper read `globalThis.process?.env?.[key]`. webpack/Next.js
  `DefinePlugin` replaces only the literal member expression `process.env.NEXT_PUBLIC_FOO`,
  and a browser bundle has no real `process` to fall back to — so
  `NEXT_PUBLIC_BLOCK_ALLOWED_PARENT_ORIGINS` resolved to `undefined` in a Next.js block app
  and the allowlist came back empty. The reads are now spelled bare
  (`process.env.NEXT_PUBLIC_…`), which is the form `DefinePlugin` actually keys on.

  No API change: `readAllowedOriginsFromEnv`, `BlockTransportDetector` and `DetectOptions`
  keep their exact shapes, the `VITE_` → `NEXT_PUBLIC_` → `PUBLIC_` precedence is unchanged,
  and the `try`/`catch` around each read still makes an absent `import.meta`/`process`
  non-throwing in both runtimes.

  Pinned by `test/detectorEnvBundle.test.ts`, which bundles the detector with Vite and
  asserts on the emitted JavaScript — a decoy env var must not appear in the output, and a
  companion positive-control bundle of the old computed-key read proves the harness can see
  a leak at all.

- Updated dependencies [e06173f]
  - @civitai/components@0.4.2

## 0.55.0

### Minor Changes

- f7e3be0: **BREAKING (minor, 0.x): `createLiveHost` and `LiveHostOptions` move off `@civitai/blocks-react/testing` onto a new `@civitai/blocks-react/live`.** Nothing is deleted; the import path changes (#334).

  ```diff
  -import { createLiveHost, type LiveHostOptions } from '@civitai/blocks-react/testing';
  +import { createLiveHost, type LiveHostOptions } from '@civitai/blocks-react/live';
  ```

  That is the whole migration. `./testing` is unchanged otherwise.

  ### Why

  `createLiveHost` is not a mock. It forwards the App-Block postMessage protocol to the **real Civitai backend** over a pasted short-lived dev block token, `blocks.submitWorkflow` included, and a successful generation **debits the token holder's own Buzz**. There is no dry-run mode and no confirmation.

  **The argument for the move, in full: a client that spends the caller's money should not be reachable through an import path named `testing`.** The import line is the one piece of context that travels with every call site, and `…/testing` actively asserts the opposite of what this module does. `./testing` can now state flatly that everything on it is a mock — a property of the subpath rather than a promise in a comment. That is #334's literal closing condition, and it is the whole of the case.

  **Two arguments made for this change do NOT hold**, recorded here so they are not made again:

  - **It does not shrink the install.** It adds 4,447 B — see below.
  - **It does not close a wrong-autocomplete hazard**, because there was none. `createMockHost(options: MockHostOptions = {})` is callable bare; `createLiveHost(options: LiveHostOptions)` takes a **required** argument whose `blockToken` is a **required** short-lived RS256 JWT a human mints and pastes by hand. `createLiveHost()` and `createLiveHost({})` do not compile. #334's Scenario A — a developer autocompleting the wrong one and billing their CI — cannot happen, and the "near-identical signatures" claim it rests on was asserted in six places by people who had not read the signatures.

  `createLiveHost` is no longer exported from `@civitai/blocks-react/testing`, and `test/subpathSurfaces.test.ts` asserts that absence _structurally_ — it walks `./testing`'s declared exports and fails if any of them resolves into `internal/liveHost.ts`, so re-adding it under a different name does not walk the check.

  ### 🔴 This makes #334 item 3 harder, not easier

  `./live` is now a **named, documented, published** entry point. #334 item 3 asks for the live-host code to leave the tarball entirely (a second package or a second artifact). Removing `./live` later is a breaking change on a surface consumers are now told to pin against; before this release the same code was one export among many on a subpath nobody was told to rely on. That cost is accepted here in exchange for the import-path signal, but it is a real one and it is not reversible for free.

  ### 🔴 Known impact — the Go CLI's scaffold template emits a broken import

  `civitai/cli`'s `page-money` scaffold template imports the moved symbol at
  `internal/scaffold/templates/page-money/src/dev-transport.ts.tmpl:13`:

  ```ts
  import {
    createLiveHost,
    resetTransport,
  } from "@civitai/blocks-react/testing";
  ```

  That template pins `"@civitai/blocks-react": "^0.53.0"`, and a caret on `0.x` pins the minor — so `civitai app init` keeps resolving `0.53.x` and **new scaffolds are unaffected until someone bumps that pin**. Whoever bumps it must split that import in the same change (`resetTransport` stays on `/testing`; `createLiveHost` moves to `/live`), or the CLI starts emitting projects that do not typecheck. Same applies to `mock-buzz.ts.tmpl:33` for the sibling `mockParentMessage` removal. Those fixes live outside this repo and are not made here.

  Fleet consumers of `createLiveHost` in app source, all four distinct shapes (a full enumeration of all 489 directories under the local `civit` tree, 27 repos, 81 sites — the rest are copies of these):

  | site                                                         |                  |
  | ------------------------------------------------------------ | ---------------- |
  | `starters/civitai-block-starter/src/dev/LiveHarness.tsx:3`   | fixed in this PR |
  | `civitai-app-panorama-360/src/dev-transport.ts:10`           | one-line change  |
  | `civitai-dogfood-app/*/src/dev-transport.ts:13` (4 sub-apps) | one-line change  |
  | `dogfood-app/dogfood-2/src/dev-transport.ts:13`              | one-line change  |

  None of them is reachable by this release without a deliberate bump: every `@civitai/blocks-react` range that governs a `./testing` importer anywhere in the fleet is a caret on `0.x` (which pins the minor), an exact pin, or `workspace:`. The one unbounded range in the tree (`>=0.33`, `civitai-app-panorama-360/packages/comfy-run-kit`) is an **optional peer of a sub-package that does not import the subpath at all**.

  ### What it does NOT do: shrink the install

  Measured with `pnpm pack` on both sides of the split — 319 → 323 entries, 1,590,099 B → 1,597,161 B uncompressed — and `liveHost.js` (86,688 B), `pickerOverlay.js` (29,508 B) and `catalog.js` (15,351 B) do not appear in the diff at all: **byte-identical and still in the tarball**. `files` is `["dist", "README.md"]` and `tsconfig` compiles all of `src/**/*`, so the `exports` map has no bearing whatsoever on what ships; it decides only what a consumer can _name_. The split in fact ADDS 4,447 B of code (`dist/live.*` +6,048, `dist/testing.*` −1,692, `package.json` +91).

  **The `/live` split buys safety, not size.** #334 item 3 (get the code out of the tarball — a second package or a second artifact) is still open and is not done here.

- bdf1289: **BREAKING (minor, 0.x): `@civitai/blocks-react/testing` drops 24 of its 46 exports.** The subpath is now 5 values + 17 types, documented in the README, and pinned by a ledger test that fails when the set grows _or_ shrinks (#334).

  `AGENTS.md` described this subpath as two "test-only helpers" and named a file that does not exist (`src/testing.ts`; it is `src/testing.tsx`). It actually exported 46 symbols, 41 of them undocumented anywhere — including `createLiveHost`, which is not a mock: it forwards the App-Block postMessage protocol to the **real Civitai backend** and a successful generation **spends the token holder's real Buzz**. Thirty-four of the 46 came from `src/internal/` under names generic enough to collide with a consumer's own (`DEFAULT_LIMIT`, `fetchCatalog`, `buildCatalogUrl`, `openPickerOverlay`).

  ### What it exports now

  **Values (5)** — `resetTransport`, `createMockHost`, `readMockHostUrlOptions`, `Harness`, `createLiveHost`.

  **Types (17)** — `HarnessProps`, `LiveHostOptions`, `MockHost`, `MockHostOptions`, `MockHostScenarioPatch`, `MockHostFailMode`, `MockGenerationScenario`, `MockBuzzScenario`, `MockBuzzBalance`, `MockBuzzHandle`, `MockStorageScenario`, `MockSharedScenario`, `MockSharedSeed`, `MockCannedImageScan`, `CostSpec`, `ImageSpec`, `CannedPick` — the transitive closure that makes those five values nameable.

  ### Removed — diff your imports against this list

  The catalog client (16):
  `buildCatalogUrl`, `fetchCatalog`, `modelToCard`, `responseToPage`, `edgeThumb`, `cardToCheckpoint`, `cardToResource`, `filterCardsByFamily`, `CATALOG_API_BASE`, `CATALOG_API_BASE_BLOCKS`, `DEFAULT_LIMIT`, `CatalogQuery`, `CatalogCard`, `CatalogPage`, `CatalogResult`, `CatalogModelType`.

  The in-harness picker overlay (4):
  `openPickerOverlay`, `PickerOverlayHandle`, `PickerSelection`, `OpenPickerOptions`.

  Other (4):
  `decodeBlockTokenPayload`, `disallowedAccountError`, `mockParentMessage`, `MockHostProvider` (it was an alias of `Harness` — use `Harness`).

  Twenty-two of the 24 are internal wiring for the mock/live hosts with no documented contract and no consumer anywhere in the fleet. There is no replacement import path: they are not published. If you depend on one, open an issue rather than reaching into `dist/internal/`.

  ### Known impact — the two removals that DO have a consumer

  **1. `openPickerOverlay`.** `civitai-app-panorama-360` (`src/orch-host.ts:270`, a `await import()` inside `orch` mode) uses the in-harness overlay as a real, network-backed picker UI. Replace it with the host-mediated `useResourcePicker()` / `useCheckpointPicker()` hooks, which is what a non-harness block should be calling anyway. One repo, one site — the single most load-bearing misuse of this subpath in the fleet, and exactly the trap #334 describes.

  **2. `mockParentMessage`.** Two consumers, and the second one matters more than the first:

  - `dogfood-app/dogfood-2/src/mock-buzz.ts:32` (import), dispatched at `:124`.
  - 🔴 **`civitai/cli`'s scaffold template** `internal/scaffold/templates/page-money/src/mock-buzz.ts.tmpl:33`. That template currently pins `"@civitai/blocks-react": "^0.53.0"`, and a caret on `0.x` pins the minor — so `civitai app init` keeps resolving `0.53.x` and new scaffolds are unaffected **until someone bumps that pin**. Whoever bumps it must fix this import in the same change, or the CLI starts emitting projects that do not typecheck.

  It was always a two-line `MessageEvent` constructor; inline it:

  ```ts
  function mockParentMessage(data: unknown, origin: string): MessageEvent {
    return new MessageEvent("message", { data, origin, source: null });
  }
  ```

  Nothing here breaks on `npm install`. Every `@civitai/blocks-react` range that governs a `./testing` importer anywhere in the fleet is a caret on `0.x`, an exact pin, or `workspace:` — none of them admits this release. The single unbounded range in the tree (`>=0.33`, `civitai-app-panorama-360/packages/comfy-run-kit`) is an **optional peer of a sub-package that does not import this subpath at all**. The break happens on a deliberate bump, and this list is what that upgrader reads.

  ### The fleet scan behind those numbers

  A full enumeration of **all 489 directories** under the local `civit` tree (not a sample), excluding `node_modules`/`dist`/build output: **1,800 files mention the subpath; 382 contain a real import; 10 distinct symbols are imported** (11 counting one that appears only in a README fence). Restricted to real app source — dropping agent worktrees, this monorepo's own clones, and the CLI's `.tmpl` scaffold files — that is **179 files across 27 logical repos**.

  | symbol                   | repos (app source)     |
  | ------------------------ | ---------------------- |
  | `createLiveHost`         | 27                     |
  | `resetTransport`         | 26                     |
  | `Harness`                | 25                     |
  | `MockSharedSeed`         | 8                      |
  | `createMockHost`         | 7                      |
  | `MockHostOptions`        | 5                      |
  | `readMockHostUrlOptions` | 3                      |
  | `HarnessProps`           | 1                      |
  | `mockParentMessage`      | 1 (+ the CLI template) |
  | `openPickerOverlay`      | 1                      |

  There are **zero** namespace imports (`import * as …`) of this subpath anywhere, so the surface a consumer can be depending on is exactly the named set above.

  ### Stability, stated rather than invented

  Three signals used to disagree: the module header and `AGENTS.md` said "test-only, never in production", a starter and **27 fleet repos** imported it, and it ships in the production tarball. The tarball and the consumers win — it is documented, supported API.

  That is #334's _first_ branch ("add the missing 41 to the docs"), and only that branch. It is **not** marked `@internal`, and it is **not** given a stability promise stronger than the rest of the package: `./testing` is a normal subpath of a `0.x` package, on the same footing as `.` and `./ui`, where **a minor may break it**. What _is_ enforced is narrower and mechanical — the exported symbol _set_ cannot change silently. `test/subpathSurfaces.test.ts` fails on growth and on shrinkage, and fails again unless the README section it parses is updated to match. The _shapes_ of the mock-host option and result types are explicitly not frozen; the ledger asserts names, not shapes.

  ### Not fixed by this change — and not fixable by any export-list edit

  `./testing` still reaches six `dist` modules no other entry point does — 264,785 B of JS plus 75,258 B of `.d.ts` (`mockHost` 118,590, `liveHost` 86,688, `pickerOverlay` 29,508, `catalog` 15,351, `testing` 9,951, `consent` 4,697) — and they still ship in every install. Cutting the export list moved none of it, and **neither would moving a symbol to a different subpath**: `files` is `["dist", "README.md"]` and `tsconfig` compiles all of `src/**/*`, so the `exports` map has no effect whatsoever on tarball contents. Only deleting the code or publishing a second artifact moves those bytes. It is tree-shaken out of application bundles, so it is `node_modules` weight, not bundle weight.

## 0.54.0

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

### Patch Changes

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

## 0.53.1

### Patch Changes

- 2ffdbc3: useBlockResize: observe a root element that mounts on a later render

  The effect's dependency array was `[ref]` — the ref **wrapper**, which
  `useRef` keeps stable forever. So the effect ran exactly once, on the first
  render, found `ref.current === null`, and was never re-run. Every block renders
  a skeleton until `BLOCK_INIT` lands, which means the root the hook is asked to
  observe does not exist on that first render: the `ResizeObserver` was never
  created and the host was never told to size the iframe.

  The hook now keys on the **observed element**. Note the mechanical difference
  from `useBlockBreakpoint`, which solves the same problem by comparing
  `ref.current` read during render: that works there because the hook re-renders
  its own caller. `useBlockResize` re-renders nobody, and React attaches a ref
  during _commit_ — after the render that mounts it — so a dependency read during
  render is one render behind with no further render coming. Measured: with
  `[ref.current]` as the dependency, a component that mounts its root on the
  second render still observes nothing. The effect therefore runs per render and
  does its own reference compare against the element it is already watching,
  rebuilding the observer only when that element actually changes.

  **This removes a constraint.** Blocks no longer need to pin the same `ref` to
  every branch of a loading/ready conditional. The starter and all six examples
  drop that workaround; the README and the "build your first app block" guide
  drop it from their snippets.

## 0.53.0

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

## 0.52.0

### Minor Changes

- e28b165: Correct the `@civitai/app-sdk` peer floor: `>=0.29.0` → `>=0.40.0`.

  The declared range was satisfied by app-sdk versions that do not export symbols this package imports, so installs warned about nothing and the failure surfaced at module evaluation in consumers — on one, as 27 of 43 test files collecting zero tests while the summary line reported no failures (#309). CI cannot see this: `pnpm.overrides` maps the peer to the workspace copy, so every in-repo typecheck is blind to what the range says.

  🔴 The floor is **0.40.0, not the 0.39.0 that issue asked for.** `effectiveBrowsingCeiling` arrives in 0.39.0, but `BlockCreatePostRequest`, `BlockCreatePostResult`, `BlockCreatePostHostError` and `BlockPostSource` arrive in 0.40.0, and there is no 0.39.x between them — measured by installing each published version and typechecking a consumer that imports every symbol this package takes from the peer. A fix landing the issue's own number would have closed it and stayed broken.

  Consumers on app-sdk below 0.40.0 will now see the peer mismatch their install should have reported all along — `npm install` fails `ERESOLVE` rather than warning. That is the correct outcome: those consumers are already broken at module evaluation. `^0.51.0` does not reach this version, so nobody is dragged into the break by a patch.

  The method for re-deriving the floor is recorded in this package's `comment-peerDependencies`.

## 0.51.0

### Minor Changes

- 4d5a27c: `BlockGatedImage`: an image nothing has rated yet is no longer reported as a maturity claim.

  `GET_IMAGES_BY_IDS` returned a two-member union, and `hidden` carried six different meanings — including _"the scan has not run yet"_. A block holding `{ status: 'hidden' }` could not tell "a rating exists and it is not for you" from "nothing has been decided", so it guessed, and it guessed maturity: a user generated images in a full-page block, published them into the shared grid, and the grid rendered their own lighthouse as **"Hidden — rated mature"**. A full page reload showed it normally, because by then the scan had finished. Nothing had rated it.

  **The type change.** `nsfwLevel` and `contentRating` are now OPTIONAL on a `visible` entry, and a new `ratingPending?: true` marks the case they are absent for. The host returns that shape for the image's OWN AUTHOR only: the url, and no rating claim. 🔴 **A missing `nsfwLevel` is not "rated G".** Branch on `ratingPending` and render a "still processing" affordance; substituting a default rating is the bug this exists to stop. Breaking for any block that dereferenced those fields on a `visible` entry — `minor` because these packages are 0.x.

  **`status` is still exactly `'visible' | 'hidden'`, and the host deliberately will not tell you why something is hidden.** The server's per-row verdict does distinguish "unrated" from "above your ceiling", and it consumes that distinction on the author's path alone. Reporting it for someone ELSE's image would turn every remaining `hidden` cell into a positive assertion that a rating exists and is above your ceiling — letting a SFW viewer of a shared grid enumerate which cells are mature-or-flagged rather than merely unscanned. There is no third status and no way to ask.

  🔴 **`@civitai/blocks-react`'s transport validator is the load-bearing half of this release, not a follow-on.** `isValidGatedImage` REQUIRED `nsfwLevel` + `contentRating` on every `visible` entry, so the host's new owner projection failed the shape check and `isValidImagesResult` **dropped the whole reply** — every image in the batch, not just the pending one — leaving `getImages()` unresolved until the transport timeout. A block would hang rather than render. That is strictly worse than the bug the host change fixes, so shipping the host change without this one is not an option. Reproduced as a mutation: reverting `validate.ts` alone turns the new mock-host seam test into a 5-second timeout.

  The validator now accepts the pending shape and enforces that the two `visible` shapes are MUTUALLY EXCLUSIVE — a `ratingPending` entry that also claims a rating is rejected (a host asserting a rating it just said does not exist), and so is a `visible` entry with neither a rating nor the marker (a host that dropped the field, leaving a block unable to tell "unrated" from "missing"). Presence is tested with `in`, not truthiness, because `nsfwLevel` is a bitmask whose unrated value is `0`; there is a positive control for that.

  **`createMockHost`'s default gated projection now emits all three shapes**, including the author's own not-yet-rated entry. The previous default only ever produced rated `visible` cells, which is precisely the fidelity gap that teaches a block author to read `nsfwLevel` unconditionally, test green locally, and break in production. A new test in `mockHost.test.tsx` drives the real hook against the real mock and asserts the reply survives the real validator — a seam neither file's own tests could see, since `mockHost.test.tsx` never drove this bridge and `useGatedImages.test.tsx` only ever fed the validator hand-written fixtures.

  Co-requisite of civitai/civitai#4895, which vendors this exact declaration in `src/server/services/blocks/blockGatedImageSdkParity.ts` and fails its typecheck when the two disagree — so this type and that file now have to move together.

## 0.50.0

### Minor Changes

- 47c57df: Add `useCreatePostFromApp()` — publish a real, published Post on the viewer's
  profile from the app's own outputs, over the host-mediated
  `CREATE_POST_FROM_APP` → `CREATE_POST_RESULT` bridge.

  Requires `@civitai/app-sdk@^0.40.0` and the `posts:write:self` scope. 🔴 The
  `peerDependencies` floor stays the deliberately-wide `>=0.29.0 <1.0.0`, so npm
  will not warn you: pairing this with an older SDK fails at `tsc` with
  `Cannot find name 'BlockCreatePostHostError'`, not at install.

  Also lands:

  - the request is bucketed `'human'` (10-minute bound), because its reply waits on
    a host-chrome consent confirm — at the 30s protocol default it would reject
    with the dialog still open, and a viewer who then clicked Publish would get a
    real public post while the block reported a failure;
  - an inbound `CREATE_POST_RESULT` validator, wired into `payloadValidatorFor`.
    `error` is shape-checked and deliberately **not** membership-checked: the
    channel carries free-text server messages, and a dropped reply on a
    REQUEST-style message does not reject — it hangs the block for the full
    ten-minute bound;
  - `createPostResult` / `createPostError` scenario knobs on `createMockHost`.
    `dev:live` refuses this bridge on purpose (no civitai chrome to render the
    server-resolved confirm in).

  ⚠️ Posting a previously-published image **removes it from the app's own grid**:
  the app-scoped read behind `useGatedImages()` is conjoined with `postId IS NULL`.

## 0.49.0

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

## 0.48.0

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

## 0.47.0

### Minor Changes

- c03b9da: Add `ResourceCard` to `/ui` — a presentational, stateless renderer for a picked Civitai generation resource (a checkpoint or a LoRA), in two variants: `variant="card"` (thumbnail-first tile for a picker/browse grid) and `variant="row"` (compact line for a list of already-selected resources).

  Derived from three first-party blocks that each built one independently: `civitai-app-gen-matrix` (`CardTile` — thumbnail, model name, base model, rendered as a `<button>` with `aria-pressed`, a disabled "already added" state), `civitai-app-model-benchmarking` (`CombinationForm` — compact rows showing `modelName ?? '#'+versionId` then `baseModel → <ecosystem>`, with a weight slider and a Remove button per LoRA), and `civitai-block-generate-from-model` (an inline "Generating with: **Name (Version)**" plus a Change link). The first is the `card` shape; the other two are `row`. Adopting it in those apps is deliberately NOT part of this change — each needs the published version first.

  🔴 **`BlockResourceInfo` carries NO image field.** Measured against `packages/civitai-app-sdk/src/blocks/types.ts`: it declares `versionId`, `modelId`, `modelName`, `versionName`, `baseModel`, `modelType` plus the optional recommended-settings projection (`strength`, `minStrength`, `maxStrength`, `trainedWords`, `clipSkip`), and nothing image-shaped. The host's resource picker does not return a thumbnail. Three consequences, and they shape the whole component:

  - `thumbnailUrl` is an OPTIONAL prop the caller supplies from its own source (gen-matrix fetches a catalog). The component cannot derive one and does not try.
  - Having no thumbnail is the COMMON case, not an edge case — two of the three known consumers have none — so both variants must look deliberate without one. `variant="card"` renders a frame that keeps its `aspect-ratio: 1 / 1` and says "No preview"; it does not collapse to a text sliver. `variant="row"` omits the 36px tile entirely rather than stamping an empty grey square on every line of a list.
  - The frame is the SAME element in both states, so a mixed grid does not render ragged rows.
  - 🔴 A supplied URL that **fails to load** reaches the same placeholder, via `onError`. Keying only on the URL being _absent_ produced exactly the empty grey box the placeholder exists to prevent whenever a CDN 404'd, a host was ad-blocked or the viewer was offline — and with `alt=""` + `aria-hidden` there was nothing for assistive tech either. The failure is tracked _by URL_, so supplying a different thumbnail retries rather than latching the card into the placeholder forever.
  - The image is `loading="lazy"`. That is load-bearing rather than hygiene for the `card` variant, which exists for grids of dozens.

  **What is deliberately NOT a prop.** This is the half that makes promoting the component worth anything — the markup was never the expensive part. Each frozen item is a statement about what a resource _is_, and three apps disagreeing about it is three apps telling a viewer different things about the same model:

  - **The name fallback.** `modelName` is typed `string` (required) and the type is optimistic — model-benchmarking writes `modelName ?? '#'+versionId` in its own source, i.e. a first-party block has already seen it absent at runtime. A card rendering an empty string is indistinguishable from a broken card. The fallback is `#<versionId>`: still wrong-looking, but wrong in a way that identifies the resource. It is not overridable because a per-app placeholder ("Untitled model") is indistinguishable from a resource actually called that. Whitespace-only counts as absent. Exported as `resourceDisplayName` so a caller composing its own label agrees with the card rather than re-deriving it.
  - **The LoRA/Checkpoint distinction.** A frozen, case-insensitive map (`checkpoint` → "Checkpoint"; `lora`/`locon`/`lycoris`/`dora` → "LoRA"), rendered as a text label rather than by colour — colour alone is not an accessible distinction. 🔴 An UNRECOGNISED `modelType` renders VERBATIM and is never coerced into a known label: a Controlnet announced as "Checkpoint" is a confident lie about what the viewer is generating with, where the raw string is merely unpolished. A blank type renders no pill at all.
  - **The missing-thumbnail copy** ("No preview"). An empty grey box reads as an image that failed to load; "Loading…" would be a lie.
  - **The non-colour selected mark** (a `✓` glyph beside the name, `aria-hidden` because `aria-pressed` already announces the state). Selection used to be a 1px border-hue swap and nothing else — WCAG 1.4.1, and a direct contradiction of the type-pill rule two paragraphs up. The border-colour change stays as reinforcement, not as the only signal.
  - **The accessible-name composition** for an interactive card: `"<name>, <version>, <type>, <baseModel>"`, absent segments dropped. The visible tile read as raw content is `"Detail TweakerLoRARev2SDXL 1.0"` (and `"✓Detail Tweaker…"` once selected), so the button carries an explicit label — and because it LEADS with the visible name it satisfies WCAG 2.5.3 (Label in Name) rather than diverging from it. The selected state is not spelled into the name; `aria-pressed` already carries it.

  What legitimately varies is a prop: `variant`, `thumbnailUrl`, `selected`, `disabled`, the two content slots, `className`, `style`, `ref`, `data-testid`, and the surrounding grid or list.

  **Two content slots, and both render as SIBLINGS of the hit area.** That is the load-bearing detail: a `<button>` nested inside the card's `<button>` is reparented by the browser, so the inner control becomes unreachable by keyboard and its click is eaten by the outer one — and content inside the hit button is also invisible to assistive tech, because the button carries an explicit `aria-label` that overrides its contents.

  - `actions` — the trailing FLOW slot: a weight slider, a Remove button, a "Change" link. Available on both variants. Put anything clickable here.
  - `overlay` — 🔴 **`card` variant only, and a type error on a `row`**, which has no thumbnail corner to hang a pill in. It is the decorative status badge over the thumbnail corner ("Added", "In your queue"), positioned from the root, and it carries `pointer-events: none` so it cannot swallow a click meant for the card. Because it is a sibling of the labelled button its text IS announced — so mark an "Added" pill `aria-hidden` if `selected` is already set, or `aria-pressed` says it twice.

  What the `overlay` slot buys you, stated accurately: it owns the corner OFFSETS (arithmetic over the hit area's padding, which move together), the `pointer-events` decision, and the sibling-of-the-button placement. The card's root is `position: relative`, so a hand-rolled corner badge in `actions` would now land where you put it — the slot exists to stop three non-obvious decisions being re-derived per app, not because the placement is impossible. The root's `position` is load-bearing for both.

  `className`, `style` and `ref` are forwarded to the root, matching the convention the README states for the rest of the pack.

  **Accessibility, decided rather than defaulted:**

  - Interactivity is an explicit **discriminant prop**, not something inferred from whether `onSelect` happens to be defined. `ResourceCardProps` is a union: `interactive: true` requires `onSelect` and permits `selected`/`disabled`; the static arm forbids all three. Inference gets both halves wrong in practice — an `onSelect` on something rendered static is a handler that silently never fires, and an interactive card without one is a tab stop that does nothing. Under the union each is a type error. 🔴 Pass a **literal** or branch: `interactive={someBoolean}` narrows to neither arm and fails with TypeScript's opaque "not assignable to `IntrinsicAttributes & ResourceCardProps`". That is correct — a `boolean` cannot carry a sound "then `onSelect` is required" — and spreading an `as const` bag compiles.
  - 🔴 Do **not** wire `disabled` to the same expression as `selected`. A disabled button leaves the tab order and can never show a focus ring, so a keyboard user tabbing a 24-card grid silently skips everything they have already picked — and `aria-pressed` is precisely the affordance that makes re-pressing a selected card meaningful. Reserve `disabled` for genuinely unavailable resources.
  - Interactive → exactly one `<button type="button">` with `aria-pressed` and the composed label. Static → a plain `<div>` with no role, no `tabIndex` and no handler: a list of already-chosen resources must not put N dead focus stops between a keyboard user and the control they actually want.
  - 🔴 **NOT a link,** though it has `modelId`/`versionId` and could build a civitai.com URL. A block renders in a sandboxed iframe where a top-level navigation is host-mediated (`useCivitaiNavigate`), so an `<a href>` here would either be inert or punch the viewer out of the app mid-task. A card that navigates is a different component.
  - The `actions` slot renders as a SIBLING of the hit area, never inside it. A `<button>` nested in a `<button>` is invalid HTML: the browser reparents it, the inner control becomes unreachable by keyboard, and its click is eaten by the outer one. That is why the slot exists at all rather than callers wrapping their own controls around the card.
  - The thumbnail is decorative (`alt=""` + `aria-hidden`), so the resource is read once, not twice.

  `variant` is REQUIRED. There is no defensible default: the two exist because the known consumers split between them, and silently picking one renders the wrong shape for half the callers with no diagnostic.

  **Styling** follows the pack: attribute-driven CSS on `--civitai-*` tokens, added to this package's local stylesheet (`@civitai/components` has no counterpart for it), with the `Badge` primitive reused for the type pill. Every selector is double-qualified with `[data-civitai-ui='resource-card']` because `data-variant` is also emitted by Button and Badge.

  **Not covered:** the component does not surface `trainedWords`, `strength`/`minStrength`/`maxStrength` or `clipSkip`. Model-benchmarking's weight slider reads those and passes the control in via `actions`, which works, but a block that wants a _built-in_ weight control would have to reach past this component — worth deciding before wide adoption.

## 0.46.0

### Minor Changes

- b733a3b: Add `ReportButton` to `/ui` — a shared, two-step control that files a shared-board row for platform moderator review via `useSharedStorage().report()`.

  Three first-party blocks reached for this control independently (app-requests inline, model-benchmarking as a local component, custom-generators now needing a third), and each time the risk was the same one: wording that lets a viewer believe they deleted something. `report()` files a row and explicitly does **not** hide it — a moderator decides — and an app owner has no server-side hide to offer instead, because `update` and `withdraw` are author-scoped.

  So the three visible strings — the confirm question, the failure line and the settled line — are **not props**, and each is pinned whole by a test. Only `noun` varies.

  🔴 **What that guarantee is, precisely:** the wording _this component renders_ cannot drift across blocks by accident. It does **not** constrain what `onReport` does — a consumer can wire a real delete behind it and the control will still settle to "Reported for review" — and it cannot stop a host page restyling the settled text out of view. "Cannot drift by accident" is the claim; "unforgeable" would be wrong.

  Behaviour:

  - Nothing is filed from the trigger — only from an armed confirm, and the confirm is inert while that attempt is in flight. Cancel stays live throughout: `onReport` is a postMessage round-trip with no timeout, so disabling it would let a reply that never arrives wedge the control permanently. Each attempt carries an id instead, so a settle belonging to a cancelled or superseded attempt is discarded — it cannot mark the control reported, and it cannot clear the in-flight state out from under a newer attempt. That matters because `report()` is not documented idempotent the way `vote`/`unvote` are.
  - A rejected report keeps the control armed with "Could not send — try again?" rather than settling, and that line carries `role="alert"` — success is announced by a focus move, so without it a rejection is silent to exactly the users the fixed wording protects.
  - Focus moves with the control at both transitions. Each step replaces the element the viewer just activated, so otherwise a keyboard user is dropped to `<body>` mid-handshake.
  - `reported` lets your app drive the settled state. 🔴 The shared store cannot supply it — `SharedListItem` has `viewerVoted` and no report equivalent — so the only source is your own per-viewer record, written when `onReport` resolves. Without it the settled state is local-only, so any remount resets the control and the same viewer can file again.
  - The four secondary test hooks are derived from `data-testid` by suffix, so two rows in one list stay distinguishable once armed or settled.

  The caller decides who sees it: render only for a signed-in viewer who does not own the row, since `report` rejects anonymous viewers and an author has a real Remove.

  🔴 One consequence worth stating, since it is a deliberate trade rather than an oversight: a parent that sets `reported` and then withdraws it while a request is still outstanding leaves the control usable again, so that viewer can file the same row a second time. The alternative — keeping the superseded attempt's in-flight state — wedges Confirm permanently, which is worse, and it is the same trade the Cancel path makes. Supply `reported` from a durable per-viewer record rather than toggling it, and this does not arise.

  Not covered: there is no way to supply `report()`'s optional `reason` — a block needing one would have to abandon the component, so that is worth deciding before wide adoption.

## 0.45.1

### Patch Changes

- Updated dependencies [ee25ac9]
  - @civitai/components@0.4.1
  - @civitai/theme@0.3.1

## 0.45.0

### Minor Changes

- 73412e3: Ship civitai's responsive breakpoint scale as tokens, and the "am I narrow?" question as a hook.

  Until now a block author had no branch point at all: the pervasive inline-style idiom in blocks has no way to ask about its own width without hand-rolling a `ResizeObserver` and hard-coding numbers. Both halves of that are now provided.

  **`@civitai/theme` — the scale as tokens.**

  - New `--civitai-bp-xs` … `--civitai-bp-xl` CSS custom properties, plus `bpXs`…`bpXl` in the generated `tokens` / `tokenVars` maps and a `bp` group in the DTCG export.
  - New exports `breakpoints` (numbers — the form a JS width comparison actually needs, since a custom property cannot appear in a `@media`/`@container` condition), `BREAKPOINT_KEYS`, `civitaiBreakpointsSource` and the `BreakpointKey` type.

  🔴 **The values are civitai's PX scale, not Mantine's em scale, and the two agree on exactly one key.** `src/utils/breakpoints.json` (mirrored by civitai's Tailwind config and `mantineContainerSizes`) is `xs 480 · sm 768 · md 1024 · lg 1184 · xl 1440`; Mantine's stock em scale — which civitai never overrides and which every Mantine responsive prop uses — is `576 · 768 · 992 · 1200 · 1408`. Only `sm` matches, so a wrong implementation looks right at a glance and a test that pins `sm` alone passes against the wrong scale.

  Because of that, the scale is vendored in its own module (`src/breakpoints.source.ts`) with its own drift guard against `breakpoints.json`, and is emitted through the generator as a **literal** token spec that never touches the Mantine theme pipeline — routing it through `mergeMantineTheme` is precisely how an un-overridden key would silently resolve to the em value. `theme.source.ts` was not the right home: it is a byte-faithful copy of civitai's `createTheme({...})` override, and that override defines no `breakpoints` key at all.

  **`@civitai/blocks-react` — the question as a hook.**

  New `useBlockBreakpoint(ref?)`, plus the pure `resolveBlockTier(width)` and the `BlockBreakpoint` / `BlockSizeTier` types.

  ```tsx
  const bp = useBlockBreakpoint();
  <div
    style={{
      display: "flex",
      flexDirection: bp.below("sm") ? "column" : "row",
    }}
  >
    {bp.atLeast("md") && <aside>…</aside>}
  </div>;
  ```

  - **A container query, not a viewport media query.** It observes an element — by default `document.documentElement`, which inside the block's sandbox iframe _is_ the slot the host handed us. Slot width is not monotonic in viewport width (the `model.sidebar_top` slot is ~360px at a 360px viewport and only ~430px at a 1440px one), so `matchMedia` inside the frame answers a question nobody asked. Same reasoning as the host-side `chromeGeometry.ts`.
  - **Returns a tier, not a width.** `tier` is `'base' | 'xs' | … | 'xl'` with Tailwind semantics (a tier applies at its breakpoint and above); `atLeast(key)` / `below(key)` are the call-site-shaped comparators. A `ResizeObserver` fires on every pixel, so the hook stores the resolved _tier_ and returns a referentially stable object while the tier is unchanged — dragging 200px inside one tier re-renders the block zero times. Exposing the raw width would either force a render per pixel or be a lie, so it is deliberately not returned.
  - `measured` distinguishes "not measured yet" from a genuinely narrow block, since an unmeasured width resolves to `'base'`. SSR-safe: with no `ResizeObserver` the hook never touches the DOM.

- 393d9a1: Responsive base layer: `group` wraps by default, and `BlockGate` always injects the design-system styles.

  ⚠️ **Upgrading — one visible layout change.** A `group` row now **wraps** instead of overflowing, and its children may shrink. If you relied on a group staying on one line — a deliberately horizontal-scrolling toolbar, for example — add `data-nowrap="true"` to restore the previous behaviour:

  ```html
  <div data-civitai-ui="group" data-nowrap="true">…</div>
  ```

  This affects bare markup and `@civitai/components-react`'s `<Group>`. `@civitai/blocks-react`'s `<Group>` is unchanged — it already wrapped.

  **`@civitai/components` — `[data-civitai-ui='group']` now sets `flex-wrap: wrap` and lets children shrink (`min-width: 0`), with `data-nowrap="true"` to opt out.**

  There are **three** `group` surfaces, and they did not agree:

  - `@civitai/blocks-react`'s `<Group>` defaults `wrap = true` and writes `flex-wrap` as an _inline_ style — its consumers have always wrapped;
  - `@civitai/components-react`'s `<Group>` writes no inline style at all and has no `wrap` prop, so it resolved against the CSS;
  - bare `data-civitai-ui="group"` markup — the framework-agnostic contract this package exists to serve — likewise.

  The CSS carried no `flex-wrap`, so the latter two did not wrap. Nothing could see it, because each surface was only ever tested against itself. Measured in headless Chromium: three 140px controls in a 320px slot produced **436px of content in a 320px box**. They now reflow onto two rows and fit, and a test pins the CSS default against the rendered React default so they cannot drift apart again.

  **Be precise about what this is:** for `blocks-react` it aligns the CSS to a default that was already shipping, but for `@civitai/components-react` and for bare markup it is a genuinely **new default**.

  `min-width: 0` lets one long unbroken label narrow instead of pushing the whole row past its container. It applies to a child with the default `overflow: visible`; per CSS Flexbox §4.5 a child with any other `overflow` already has an automatic minimum size of 0.

  **`@civitai/blocks-react` — `BlockGate` now calls `useBlocksStyles()` on both branches.**

  Styling used to arrive as a side effect of rendering a `/ui` component, since each one injects for itself. A block that wraps its root in `BlockGate` but renders none of them — its own markup, another UI library, a canvas — got the stylesheets on the direct-load fallback and **zero design-system CSS on the happy path**. Wrapping the root is the one thing every block is told to do, so that is where it belongs.

  ***

  **Bump level: `minor`, decided — not an open question.**

  An adversarial audit recommended `major` for `@civitai/components`, on the grounds that `RELEASING.md` reserves it for "a behavior change that existing callers will notice" and this change is justified precisely by the fact that they do notice (436px of overflow becomes two rows). That reading is sound; it was considered and **the maintainer chose `minor`**, since publishing `@civitai/components@1.0.0` off `0.3.1` is a product decision rather than a correctness one.

  Recorded so a later reader knows this was weighed rather than missed, and so the trade-off is visible: shipping as `minor` means **this changelog entry is the only warning consumers get**, which is why the upgrade note is at the top rather than buried here. The concrete case it exists for is a published App Block rendering bare `data-civitai-ui="group"` as a deliberately horizontal-scrolling toolbar — that starts wrapping, and `data-nowrap="true"` is the one-attribute fix.

### Patch Changes

- Updated dependencies [73412e3]
- Updated dependencies [393d9a1]
  - @civitai/theme@0.3.0
  - @civitai/components@0.4.0

## 0.44.2

### Patch Changes

- 5017cdf: Fall back to readable copy when a host reply carries an EMPTY `error` string.

  Nine reply-error sites across eight hooks built their exception as
  `new Error(result.error ?? '<fallback>')`. `??` replaces only `null`/`undefined`,
  so it PRESERVES `''` — a host reply carrying `error: ''` produced an exception
  with no message at all, which is the hardest possible failure to debug from a
  block. `||` falls through to the fallback copy.

  `error: ''` genuinely reaches these hooks: each reply's validator in
  `internal/validate.ts` gates `error` on SHAPE only (`typeof p.error !== 'string'`
  → reject), so `''` is a VALID reply, and the hooks' `result.error || !result.result`
  guard still enters the error branch via its second disjunct. Verified empirically —
  all nine new regression tests fail at base with `expected '' to be '<fallback>'`.

  Sites: `useViewer`, `useBuzzBalance`, `useBuzzAccounts`, `useBuzzTransactions`,
  `useDailyCompensation`, `useAppWorkflows` (fetch + `cancel`), `useGatedImages`,
  `usePublishGenerationOutputs`.

  `useWildcardPack` is deliberately EXCLUDED and keeps its `??`:
  `isValidWildcardPackResult` constrains `error` to the closed
  `WILDCARD_PACK_ERROR_CODES` set, so `error: ''` is rejected upstream and the
  fallback is unreachable. A comment now records that so a future sweep does not
  "fix" it.

  `patch`: no exported type, signature or subpath changes — the only observable
  delta is the text of an exception that is empty today, and no caller can
  meaningfully branch on `''`.

## 0.44.1

### Patch Changes

- e7278a0: fix(blocks-react): treat a PRESENT `error` as the reject signal at the eleven remaining `{ok, error}` hook sites, and single-source the predicate

  PR #273 fixed six sites; eleven kept testing `error` for TRUTHINESS, so the two
  spellings sat side by side in one file for a release. `error: ''` is falsy but
  PRESENT — the reply validator early-accepts it and therefore SKIPS the
  success-field checks, so a truthiness test sails past into a field the validator
  never verified.

  The wire types hide this from `tsc`: `SHARED_LIST_RESULT.items` is typed
  REQUIRED while `error` is optional, so `result.items.map(...)` compiles and then
  throws at runtime.

  ## Sites

  `useSharedStorage`: `list`, `get`, `getCount`, `getCounts`, `append`, `vote`,
  `unvote`, `withdraw`. `useAppStorage`: `get`, `list`, `getQuota`.

  What each did at the base commit on `{ requestId, error: '' }`:

  | outcome                                                | sites                                                           |
  | ------------------------------------------------------ | --------------------------------------------------------------- |
  | threw a raw `TypeError` (deref of a missing field)     | `list` (both hooks)                                             |
  | resolved `undefined` typed `number`/`string`           | `getCount`, `getCounts`, `append`, `vote`, `unvote`, `getQuota` |
  | resolved `null` — indistinguishable from "no such key" | `get` (both hooks)                                              |

  ## Reachability — this is PROPHYLACTIC, not a live bug fix

  No currently-shipping host can trigger any of the above. Two earlier drafts of
  this note got the _mechanism_ wrong while reaching the right conclusion, so here
  it is enumerated rather than characterised. Error strings on these reply types
  come from at least **five** distinct sources across the two hosts:

  1. `storageErrorMessage()` — guards `message.length > 0`, else the constant
     `'storage request failed'`;
  2. `REVIEW_NACK_MESSAGE` — a non-empty constant, reaching **eleven of the
     seventeen** reply types (seven of the eleven this PR fixes), bypassing
     `storageErrorMessage()` entirely;
  3. the bare `err instanceof Error ? err.message : 'unknown'` path — the one
     source that CAN yield `''`, see below;
  4. bare non-empty literals on `SAVE_IMAGE_RESULT` (`'busy'`,
     `'image is not available'`, …);
  5. bare non-empty literals on `USER_CHECKPOINT_SET`.

  Every source but (3) is non-empty by construction, so the conclusion holds for
  the eleven sites this PR fixes. **Do not read the list as closed** — it is what
  an enumeration at `civitai@94a564a` found, and the honest claim is "these five,
  checked", not "these are all there can be".

  🔴 **One reply type in the seventeen IS fed by source (3).**
  `IframeHost.tsx` emits `USER_CHECKPOINT_SET` with
  `err instanceof Error ? err.message : 'unknown'`, and `err.message` is `''` for
  `new Error()`. That site is safe only because PR #273 already moved
  `useCheckpointPicker.persist` to presence — i.e. the guard is load-bearing
  there today, not prophylactic.

  (Separately, and untouched here: the other non-storage reply types use
  `error ?? fallback`. `??` does not replace `''`, so they can raise an Error with
  an EMPTY message. They still reject, via a `|| !result.<field>` clause.)

  ## Single-sourcing

  The predicate moved to `internal/replyError.ts` (`throwOnReplyError`,
  `throwOnFailedReply`) and all sites now call it, including the six #273 already
  fixed. A predicate open-coded at N sites is typically wrong at N-1 of them in the
  same direction; this is what makes a future divergence one edit instead of
  seventeen. The helpers are internal — no export surface changes, hence `patch`.

  ## One guard lost its reachability, and is now labelled instead of faked

  `withdraw()`'s `typeof result.deleted !== 'boolean'` narrowing was previously
  reached by a test sending `{ ok: true, error: '', deleted: 'yes' }` — but ONLY
  because the site tested truthiness. With presence, that fixture rejects on
  `error` first. The only other route is a non-boolean `deleted` with NO error,
  and `isValidSharedWithdrawResult` DROPS that before the hook sees it (measured:
  written as a reject assertion, it timed out at 5 s because the reply never
  settles). The test now asserts the DROP, and the narrowing is documented as
  defence-in-depth with no transport-reachable killing test — rather than keeping
  an assertion that can no longer execute.

## 0.44.0

### Minor Changes

- 591c1ab: fix(blocks-react): an ERRORED submit must reject, not resolve a reply it cannot report a workflow for (civitai/civitai-app-starters#251)

  The `submit` half of civitai/civitai#4159. PR #250 fixed `estimate`; this closes
  the same information loss on `submit`.

  ## Root cause

  `useBuzzWorkflow().submit()` resolved **every** failure-shaped reply. Two
  different things produce one and they are **indistinguishable by `status`** —
  both report `'failed'`:

  | producer                                               | what it means                                                                                     | carries `cost`?                                   |
  | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
  | budget / spend-cap rejection                           | a legitimate **outcome** the block recovers from (open a top-up flow)                             | **yes** — the price the server declined to charge |
  | a reply the host built itself (`failureSnapshot(err)`) | the host had **no workflow to report** — usually nothing was queued, but see the money note below | **no**                                            |

  So a block branching on `snap.status === 'failed'` could not tell "you can't
  afford this" from "the request failed", and one gating a money control on
  `typeof snap.cost?.total === 'number'` saw the same dead-control shape #250
  fixed for `estimate`.

  ## The discriminator

  `cost` presence, and it was already on the wire — no new field. The asymmetry is
  not incidental: **all 13** `status: 'failed'` sites on the server's submit path
  attach a price. Twelve are budget/cap exits (the per-call `buzzBudget` gate, the
  per-user daily Buzz cap, the per-app aggregate and velocity caps, the dev-tunnel
  session cap — across all three body kinds); the thirteenth is the
  **missing-price-quote** exit, which is not a cap at all but is priced just the
  same. `failureSnapshot(err)` never carries a price.

  🔴 **Not every priced refusal is affordability.** The per-app velocity limit, the
  per-app aggregate daily cap, a fail-closed "temporarily unavailable" deny and a
  missing price quote are priced, resolving outcomes that buying Buzz cannot fix.
  Docs and examples branch before offering a top-up.

  ## The change

  `submit()` rejects with the newly exported `WorkflowSubmitError` when the reply
  is failure-shaped **and** carries no numeric `cost.total`. `err.code`
  (`'exception'`) is the structural discriminator and `err.snapshot` is the host's
  raw reply, so nothing reachable before is lost.

  **Both clauses of the guard are load-bearing**, and each has its own control in
  the test file:

  - dropping `status === 'failed'` would reject every ordinary in-flight reply —
    `{ workflowId:'wf_…', status:'pending' }` is cost-less too;
  - dropping the cost test would reject the budget rejection and **break the
    top-up recovery flow**, which is the one thing #251 says must not break. The
    scope-pin test #250 left behind (`submit() still RESOLVES a budget rejection`)
    survives this change **unaltered** and is that clause's killing test.

  The cost test is `typeof … !== 'number'`, never `!snapshot.cost?.total`: `0` is a
  real price and falsy.

  `result` is published **before** the rejection, so a failed submit can never
  leave a previous submit's workflow sitting in `result`.

  **Where the reason lives: `err.snapshot.error`.** `err.message` is deliberately a
  generic developer-facing constant naming only the code — the lesson from #253,
  where two real apps piped `WorkflowEstimateError.message` straight into rendered
  UI. Raw upstream text (Prisma/`pg` constraint names among it) can reach
  `snapshot.error`, and `message` is what an uncaught rejection prints and what a
  third-party block's error reporter ships upstream by default. A regression test
  built from a realistic `Unique constraint failed: Key (email)=(…)` fixture
  asserts the raw string is preserved verbatim on `.snapshot.error` and absent from
  `message` fragment by fragment.

  ## Two codes, because they differ on whether MONEY MOVED

  `err.code` is the branch target and it is **not** a formality:

  - `'exception'` — the host built the reply itself (`failureSnapshot(err)`, which
    hardcodes `workflowId: 'failed'`), from a `catch` **or** a non-catch
    short-circuit such as the moderator-review nack. It means **the host had no
    workflow to report — not that nothing happened**. Usually nothing was queued or
    charged and a retry is fine, but a **lost response** (the server's own catch
    concedes a retry "DID create a workflow server-side despite a lost response"),
    an **in-progress idempotency CONFLICT**, or a **transient 5xx/408/429/401** on
    `dev:live` all land here. Retry with the SAME `idempotencyKey`, and never
    render "nothing was charged" as a certainty.
  - `'workflow-failed'` — an id that was NOT that sentinel came back failed and
    unpriced (normally a real orchestrator id; the `'whatif'` sentinel lands here
    too, and has nothing to poll)
    (`snapshotFromWorkflow` omits `cost` on any non-numeric total). 🔴 **Buzz may
    already be committed**: server-side, _any_ resolved submit keeps its
    reservation "regardless of snapshot status", with no refund on a non-throwing
    failed snapshot, and `finalizeGenIdempotency` runs on that path. So this arm
    must not tell the viewer it was free, and must not auto-retry — `submit()`
    mints a fresh `idempotencyKey` per call, so a blind retry is a SECOND
    reservation. Read `err.snapshot.workflowId` and poll it — after checking it is
    not `'whatif'`, which the server also treats as a non-workflow sentinel (it
    emits `workflow.id ?? 'whatif'` and skips persistence/settle on either).

  Classification is **fail-safe in ONE direction only**, and an earlier draft
  overstated it: an id that is not the host's `'failed'` sentinel falls to
  `'workflow-failed'`, so an unrecognised shape never buys the reassuring reading.
  The converse does not hold — the sentinel arm is itself reachable by cases where
  money may have moved, which is why its copy is now hedged rather than absolute.

  The sentinel is matched with `===` — exact and case-sensitive. Every looser
  comparison reclassifies a reply the host did not synthesise into the reassuring
  arm, and each direction needs its own near-miss fixture: `.startsWith()` accepts
  `failed-x`, `.endsWith()` accepts `x-failed`, a case-folding compare accepts
  `FAILED`. All are WIDENINGS, and a mutation sweep that only DELETES clauses sees
  none of them — three distinct widenings were found in review this way, each after
  the previous fix, including one where the source comment said "never a prefix
  test" while the tests pinned only that single direction.

  `err.message` is one template for both codes and deliberately makes **no claim
  about money** — an earlier draft read "submit did not queue a workflow", which is
  false for the second arm.

  ## Behaviour changes to know before upgrading

  - **Moderator review preview now rejects on submit**, as it already does on
    estimate: the host answers every workflow request there with
    `failureSnapshot('not available in review preview')`. A block without a `catch`
    turns a reviewer's first click into an unhandled rejection.
  - **Mock-host submit knobs that simulate a THROWN server error now reject** —
    `generation.failNext`, `generation.failRate`, `failMode: 'some'`, and
    `disallowedAccountTypes`. They emit the host's `failureSnapshot(err)` shape
    (the `'failed'` sentinel id, no `cost`), so they reject with
    `code: 'exception'`. The reason is unchanged and still fully recoverable, on
    `err.snapshot.error`.
    (`failMode: 'all'` / `'insufficient'` are the _priced_ arm and still RESOLVE.)
    🔴 **Correction to an earlier draft of these notes**: the claim that "the real
    backend has no generic submit-time failure outcome" was **wrong**. It does have
    generic transient failures — a fail-closed `unavailable` deny and a
    missing-price-quote exit — but it returns them as **priced, resolving**
    snapshots. That is a shape the mock does not yet simulate; the knobs above
    model a thrown error, which is a different thing.
  - **Mock-host failure snapshots now carry the real `workflowId: 'failed'`
    sentinel** instead of a synthetic `wf_fail_N`. Required for correctness, not
    tidiness: a made-up id classifies as `'workflow-failed'`, i.e. as a workflow
    that probably exists, with possibly-committed spend.
  - **Balance / `insufficient` mock paths still RESOLVE** — they model a priced
    refusal, and they now carry the `cost` the real server sends (see the fixture
    fix below).

  ## Also in this change

  - **New mock-host knob `generation.failSubmitException` (+
    `failSubmitExceptionMessage`)** — the estimate-side `failEstimate`'s twin.
    Until now an _errored_ submit was unreachable in every local harness: the
    balance / `insufficient` knobs model a budget rejection, which resolves, so a
    block author testing "what if submit goes wrong" only ever exercised the arm
    that never throws. That gap is a large part of how this stayed invisible. The
    knob is covered end-to-end through the real hook + transport, with a negative
    control asserting submits behave normally when it is unset.
  - **Fixture fidelity fix — the mock host's insufficient-Buzz snapshot was missing
    its `cost`.** The real server quotes the price at every budget/cap exit; the
    mock did not. Left alone, the fix would have made the mock's own top-up path
    reject, i.e. the local harness that exists to exercise the recovery flow could
    no longer reach it.
  - **Pre-existing defect fixed in the `buzz-purchase` example harness**: its
    insufficient-budget reply used `workflowId: ''`, which the SDK's inbound
    validator DROPS — so the reply never resolved the pending request and the
    demo's insufficient path hung to the transport's 120s timeout rather than
    showing the top-up CTA. It now uses the real `'failed'` sentinel and carries a
    `cost`, matching the server.

  ## What this does NOT change

  The budget-rejection arm. It resolves, exactly as before, and the recovery flow
  blocks depend on is untouched.

  ## Correction to an earlier draft

  An earlier draft of these notes said a real failed workflow was indistinguishable
  from a `failureSnapshot(err)` and called it an accepted residual. **That was
  wrong.** The wire does separate them: every host-synthesised failure goes through
  `failureSnapshot()`, which hardcodes `workflowId: 'failed'`, while
  `snapshotFromWorkflow` returns the real `workflow.id`. That is what
  `'workflow-failed'` is keyed on, and it is why the money language can now be
  correct per code instead of uniformly optimistic.

### Patch Changes

- 5871331: fix(blocks-react): treat a PRESENT `error` (not a truthy one) as the reject signal in the six hooks whose reply validators early-accept on `error` — `error: ''` is falsy, so it skipped the success-field checks and resolved with unvalidated garbage
- 5871331: fix(blocks-react): normalize the `{ok, error}` reply validators so an error reply is always valid — six of them dropped `{requestId, error}` and hung the block to its request timeout

## 0.43.1

### Patch Changes

- 5d9a37a: Document `WorkflowEstimateError.message` as DEVELOPER-facing, so a migrating app
  stops piping it into rendered UI.

  `0.43.0` moved the server's raw text off `message` and onto `.snapshot.error`,
  leaving `message` a generic constant
  (`estimate did not return a usable price (failed) — reason on .snapshot.error`).
  That was deliberate — `message` is what an uncaught rejection prints and what a
  third-party error reporter ships upstream, so raw upstream text (Prisma/`pg`
  constraint names among it) must not live there.

  But the guidance said **"print `err.message`"**, which reads as viewer-facing.
  Two apps migrated to `0.43.0` on the same day and **both** had a `try/catch`
  piping `err.message` straight into rendered UI; both would have shipped that
  sentence to end users, and each was caught only by a test asserting the exact
  string. Nothing in the docs told them not to.

  No behaviour change — this is documentation only, but the class JSDoc ships in
  `dist/hooks/useBuzzWorkflow.d.ts` and is the IDE hover text every block author
  reads, so it is a change to the published contract surface.

  The three fields are now documented by AUDIENCE, and the point that none of them
  is viewer-facing copy is stated explicitly:

  - **`code`** (`'failed' | 'no-cost'`) — the **branch target**, and the only
    stable one. Switch on it to pick a viewer-facing string the APP owns.
  - **`snapshot.error`** — the **diagnostic** read. Server-authored and
    unsanitised; log it or show it in a developer-facing surface, never render it
    verbatim into markup.
  - **`message`** — **developer-facing**. Safe to log and to let a stack trace
    print; not intended for display to viewers (it names an internal field path
    and is not localised), and **its exact wording is not a contract**, so a UI
    built on it silently rots.

  The `@example` on `useBuzzWorkflow` and the README snippet now show the shape the
  two migrating apps both converged on independently — catch, branch on `code`,
  render an app-owned constant, log `message` + `snapshot.error`:

  ```ts
  const estimateFailureMessage = (err: WorkflowEstimateError) =>
    err.code === "no-cost"
      ? "We could not get a price for this configuration. Try adjusting it."
      : "Pricing is unavailable right now. Please try again shortly.";

  try {
    await estimate(body);
  } catch (err) {
    if (!(err instanceof WorkflowEstimateError)) throw err;
    logForDebugging(err.message, err.snapshot.error); // developer-facing: LOG only
    showError(estimateFailureMessage(err)); // viewer-facing: app-owned
  }
  ```

  The `0.43.0` CHANGELOG entry's "print `err.message`" bullet was amended in place
  rather than only corrected here, because that entry is what a consumer migrating
  to `0.43.0` opens — a correction filed one version later would never be read by
  the people the defect targets. The amendment is marked as a post-publish
  correction and changes wording only.

## 0.43.0

### Minor Changes

- 6cbb2d1: `useBuzzWorkflow().estimate()` now REJECTS when the host's reply carries no
  usable price, instead of resolving a snapshot with no `cost` (civitai/civitai#4159).
  Adds the exported `WorkflowEstimateError` and a `generation.failEstimate` mock-host
  knob.

  **`minor`, and deliberately so.** This is a behaviour change, not purely additive
  — but the package is pre-1.0, where this repo's practiced convention is that
  breaking changes ride a `minor` (see the `0.4x` line's earlier entries). It also
  genuinely _adds_ API (`WorkflowEstimateError`, `failEstimate`). Calling it
  `patch` would be wrong; calling it `major` would break that convention.

  ## Why

  A server-side `blocks.estimateWorkflow` error cannot reach the block as a
  rejection — the reply crosses `postMessage` — so the host posts a well-formed
  `ESTIMATE_RESULT` carrying `{ workflowId: 'failed', status: 'failed', error }`
  with no `cost`. `estimate()` used to resolve that and move the hook to
  `'confirming'`, so a block that correctly gates Confirm on
  `typeof snapshot.cost?.total === 'number'` rendered a confirm dialog it could
  never confirm ("Cost unavailable"), while the server's explanation — already
  present on `snapshot.error` — was discarded.

  There are **two** producers of that observable, and the guard covers both:

  - `code: 'failed'` — the estimate errored server-side.
  - `code: 'no-cost'` — an otherwise-successful snapshot whose `cost` the server
    omitted because the whatIf reply had no numeric total.

  The server's reason is on **`err.snapshot.error`** — that is the diagnostic read,
  and recovering it is the point of the fix. `err.message` is deliberately generic
  and names the code instead; it is developer-facing, not viewer-facing copy.

  A cost of `0` is a real price (a whatif cache hit prices at 0) and still
  resolves; only a non-numeric `cost.total` rejects.

  ## Migration

  Callers that already wrap `estimate()` in `try/catch` — the shape the hook's
  docs and every starter use — need no change. Others must add one:

  ```ts
  // Viewer-facing copy is a string YOUR APP owns, chosen by `code`.
  const estimateFailureMessage = (err: WorkflowEstimateError) =>
    err.code === "no-cost"
      ? "We could not get a price for this configuration. Try adjusting it."
      : "Pricing is unavailable right now. Please try again shortly.";

  try {
    await estimate(body);
  } catch (err) {
    if (!(err instanceof WorkflowEstimateError)) throw err;
    logForDebugging(err.message, err.snapshot.error); // developer-facing: LOG only
    showError(estimateFailureMessage(err)); // viewer-facing: app-owned
  }
  ```

  Three things to know:

  - **Moderator review preview now rejects too.** The host answers every workflow
    request there with `'not available in review preview'`, so a block without a
    `catch` turns a reviewer's first click into an unhandled rejection.
  - **The raw server string is on `err.snapshot.error`, never on `err.message`.**
    Exposure to the block is unchanged (`snapshot.error` was always on the wire),
    but `message` is what an uncaught rejection prints and what a third-party
    block's error reporter ships upstream — and raw upstream text (database
    constraint names among it) can reach **`snapshot.error`**. So `message` is a
    constant template carrying only the `code`, with no server text in it at all,
    while **`snapshot.error`** holds the server's words and is documented as
    server-authored and unsanitised.

    🔴 **Neither field is viewer-facing copy.** `err.message` is
    **developer-facing** — safe to log and to let a stack trace print, but it
    names an internal field path, it is not localised, and its exact wording is
    **not a contract**. `err.snapshot.error` is the **diagnostic** read and must
    never be rendered verbatim into markup. **`err.code` is the branch target**:
    switch on it to pick a viewer-facing string your app owns. _(Corrected
    after publish — this bullet originally read "print `err.message`", which two
    migrating apps reasonably took as viewer-facing and piped straight into
    rendered UI. The wording above is the only thing that changed; no behaviour
    did.)_

  - **`result` is updated before the rejection**, so a failed estimate can never
    leave a previous config's price in `result` for a Confirm gate to read.

  ## Not changed

  `submit()` still resolves failure-shaped snapshots. It has the same two
  producers (budget rejections, which carry a `cost` and are a documented outcome
  the block recovers from; and caught server exceptions via the same
  `failureSnapshot`, which do not) — so the defect is live there too, discriminated
  by `cost` presence rather than `status`. Fixing it is a separate change with its
  own blast radius on the top-up recovery path.

### Patch Changes

- 168de29: Fix `usePublishGenerationOutputs()` rejecting mid-consent-dialog, which billed the viewer for outputs that reached nothing.

  `PUBLISH_GENERATION_OUTPUTS` is consent-gated: the host opens its own "publish to
  the shared grid?" confirm and replies only on an explicit human click or dismiss.
  The hook passed no `timeoutMs`, so it inherited the transport's
  `DEFAULT_REQUEST_TIMEOUT_MS` of 30 seconds — the budget for a fast protocol
  round-trip, not for a person noticing a modal and reading it. Past 30s the bridge
  rejected with `IframeTransport: request "PUBLISH_GENERATION_OUTPUTS" timed out
after 30000ms` while the dialog was still on screen. The generation itself had
  already succeeded and been billed, and a dead publish bridge has no refund path,
  so the charge stood and the outputs were lost (civitai/civitai#4158, reproduced
  2 of 2 across different models, ecosystems and prices).

  `publish()` now passes the same 10-minute human-interaction bound the pickers and
  the image upload already used. It still does not hang: the host resolves the
  instant the viewer acts, and the ceiling still bounds an abandoned dialog.

  Two more changes ride along, both internal:

  - `useBuzzPurchase().openPurchaseModal()` had the identical defect — its reply
    arrives when the viewer closes a purchase modal, and on the 30s default it
    rejected mid-checkout, reading to the block as "purchase failed" for a purchase
    that may have succeeded.
  - `PICKER_REQUEST_TIMEOUT_MS` is renamed `HUMAN_INTERACTION_TIMEOUT_MS` and moved
    to `internal/requestTimeouts.ts`, alongside a TOTAL bucketing of every
    block→parent message type into `human` / `protocol` / `no-reply`. The old name
    described the first caller rather than the property that selects the timeout,
    which is how a consent confirm failed to read as "a picker" to the author who
    omitted it. **No public API changes** — the constant is not reachable by
    consumers: it was never re-exported from the package entry point, and the
    `exports` map declares no deep subpath, so a deep import fails at resolution
    with `ERR_PACKAGE_PATH_NOT_EXPORTED`.

## 0.42.0

### Minor Changes

- c30b30c: Deep-copy the host-side slot context, so the dev harnesses match the production
  `postMessage` boundary instead of aliasing the caller's nested values.

  `hostContextWithTheme` — the host-side helper that layers the resolved `theme`
  onto a slot context on its way into `BLOCK_INIT` — returned `{ ...ctx }`, a
  SHALLOW copy. That fenced off whole-key reassignment and nothing else.

  The divergence that made it matter: the function is imported by exactly two call
  sites, both DEV hosts (`createMockHost`, `createLiveHost`), and both deliver
  host→block messages with `win.dispatchEvent(new MessageEvent('message', …))` — a
  same-realm synthetic event that passes `data` **by reference**. There is no
  structured clone anywhere on that path. Production's real cross-origin
  `postMessage` does structured-clone, but production never calls this function. So
  every nested value on a dev-delivered context kept the harness's identity — for a
  `ModelSlotContext` that is `checkpoint` (an object) and `showcaseImages` (an
  array). A harness mutating `ctx.showcaseImages` IN PLACE after init still reached
  the block's `BlockSnapshot`, which a block is entitled to treat as immutable; and
  in the other direction anything downstream of the snapshot writing through its own
  context corrupted the harness's own fixture.

  It now returns `structuredClone(ctx)`. The rationale is **production parity, not
  defensiveness**: the clone is exactly what the real boundary does, so a block that
  behaves correctly in the harness behaves correctly in production — which is the
  entire point of a dev harness.

  🔴 **A non-cloneable `options.context` now THROWS, and that is fidelity, not a
  regression.** A function, class instance, proxy or DOM node makes
  `structuredClone` raise `DataCloneError`, and production's `postMessage` would
  reject the same input; a silent shallow fallback would re-open the divergence the
  clone exists to close. Because a raw `DataCloneError` from this depth names
  nothing useful, it is re-thrown as an error naming the function, the offending
  `slotId` and the likely cause, with the original `DataCloneError` preserved as
  `cause`.

  The theme-merge semantics are unchanged: still keyed on the slot id (not on
  `'theme' in ctx`), and still never invents a `theme` on an `UnknownSlotContext`.

## 0.41.0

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

### Patch Changes

- 747038d: Retire the last "customComfy is recipe-only" claims — an app CAN ship its own
  ComfyUI graph.

  `WorkflowBodyCustomComfy` became a real discriminated union on `mode` in #215
  (`@civitai/app-sdk` 0.32.0-to-be), so a block can carry the ComfyUI graph itself
  (`mode: 'inline'`) instead of naming a server-registered recipe. That fix landed
  on the TYPE and its doc comment. Three comments in `@civitai/blocks-react` went
  on describing `customComfy` as a recipe-only `{ kind, recipe, params }` shape:

  - `useBuzzWorkflow`'s JSDoc — the one a block author reads on hover — listed the
    `WorkflowBody` members as "a `customComfy` recipe body (`{ kind, recipe,
params }`)". It now names both arms and says plainly that an app can ship its
    own graph.
  - `createMockHost`'s docblock claimed the money path "drives BOTH `WorkflowBody`
    arms", naming two of three members and reducing `customComfy` to its recipe
    shape. It also asserted that "a customComfy body's preferred pool lives under
    `params.accountType`" — false for an inline body, which has no `accountType`
    at all, as `preferredAccountType` a thousand lines above already documents.
    The docblock contradicted the function.
  - The `ESTIMATE_WORKFLOW` handler comment repeated "both WorkflowBody arms —
    `textToImage` AND `customComfy` ({ recipe, params })". The adjacent
    `SUBMIT_WORKFLOW` comment is corrected in the same pass.

  Comments only — no runtime behaviour, no type, and no API changes. The reason it
  is worth a release rather than a silent doc tidy is what the false version cost:
  in a blind dogfood a developer working against the LIVE inline feature read the
  equivalent claim, believed it over their own instinct, and concluded the
  capability did not exist.

  Adds `test/customComfy-doc-currency.test.ts`, which pins the two specific
  regressions that happened — the recipe-only phrasings are absent, and each
  docblock names the inline arm _within that docblock_ rather than anywhere in the
  file (a whole-file check passes on an unrelated mention a thousand lines away,
  which is precisely how the stale block hid next to a correct one).

## 0.40.0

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

### Patch Changes

- 31f5c55: Make `WorkflowBodyCustomComfy` a discriminated union on `mode`, and delete the false "the iframe never sends a graph" claim.

  The host has shipped an INLINE-GRAPH arm of `customComfy` (`mode: 'inline'`) — a block can ship the ComfyUI graph itself instead of naming a server-registered recipe. The SDK's type did not have it, and worse, its doc comment asserted the opposite: "there is no way for a block to run an arbitrary/unreviewed graph". That sentence was written when it was true and was never revisited. In a blind dogfood a developer working against the live feature read it, believed it over their own instinct, and concluded the capability did not exist.

  `WorkflowBodyCustomComfy` is now `WorkflowBodyCustomComfyRecipe | WorkflowBodyCustomComfyInline`, mirroring the host's `blockCustomComfyMemberSchema`:

  - `WorkflowBodyCustomComfyRecipe` — the existing shape, unchanged except that `mode` is now an OPTIONAL `'recipe'` literal. A body that omits `mode` still lands here, so every deployed block and every body written against an earlier SDK is byte-identical and keeps working. (The host declares it `.optional()` and specifically NOT `.default()` for this reason.)
  - `WorkflowBodyCustomComfyInline` — `{ kind, mode: 'inline', workflow, resources, prompt?, negativePrompt?, maxBuzz }`, matching the host's `.strict()` `blockInlineComfyBodySchema` field-for-field. `InlineComfyNode` (`{ class_type, inputs }`) is exported alongside it.

  The new doc comments describe what is actually enforced: the arm is developer-only and page-token-only; code review is replaced by three fail-closed server gates (AIR containment over the declared `resources`, an entitlement belt stricter than the onsite generator, and a moderation sweep over every string leaf in the graph); and `maxBuzz` is documented as what it really is — the host stamps `stepTimeoutSeconds = maxBuzz`, so it is simultaneously the Buzz ceiling and the step timeout in seconds, and setting it low to be thrifty buys a silently `expired` job rather than a cheap one.

  The package README's type inventory now lists the new exports and explains the two arms, so the shipped npm page describes the same contract the types do — including that the inline arm is developer-only and page-token-only, and that a registered recipe is still how a graph reaches every viewer.

  Wire parity is pinned against the HOST'S OWN fixtures rather than against our mental model of them: `test/blocks/inline-comfy-wire-parity.test-d.ts` transcribes the payloads from civitai's `workflow.schema.inline-comfy.test.ts` and asserts each body the host ACCEPTS satisfies these types, each field the host `.strict()`-REJECTS (`sessionOwnerApiToken`, `comfyImage`, `minVramGb`, `sessionId`, `useSageAttention`, `minimumDurationSeconds`, `trace`) stays unassignable, and the mode-less recipe body every deployed block sends still type-checks.

  Additive for producers; narrowing for consumers that read `customComfy` fields without a second narrow on `mode` — which is the union doing its job. `@civitai/blocks-react`'s mockHost `preferredAccountType` is fixed accordingly (an inline body has no `params.accountType`; it resolves to Auto host-side, so `undefined` is the accurate answer). No runtime behaviour changes in either package.

- Updated dependencies [77ce989]
  - @civitai/components@0.3.1
  - @civitai/theme@0.2.1

## 0.39.0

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

## 0.38.0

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

- ce7611e: Surface the App Blocks Batch-D platform seams as hooks: `useSharedStorage().get()` / `.report()` / per-item `viewerVoted`, and a new `useSaveImage()`.

  - **`useSharedStorage().get(key)`** — resolve ONE shared entry by key (`SharedListItem | null`), for a `?g=<key>` deep-link to any item, not just the first page. Respects the same per-viewer visibility as `list` (a hidden/withdrawn row resolves to `null`).
  - **`useSharedStorage().report(key, reason?)`** — report a posted entry for moderator review. Trust-gated + rate-limited server-side (same `apps:storage:shared:write` boundary as `append`).
  - **`SharedListItem.viewerVoted: boolean`** — hydrate a vote button's state on load instead of guessing (fixes the "double-click to unvote" bug). `list()` and `get()` both populate it; it defaults to `false` when talking to an older host that doesn't send the field, so a new block on an old host degrades to today's behavior. Anonymous viewers are always `false`.
  - **`useSaveImage()`** — `saveImage({ url, filename? })` for the block's OWN output (origin-allowlisted host-side to the civitai image/blob CDN) or `saveImage({ imageId, filename? })` for a cross-user grid image (routed through the gated per-viewer read, so a withheld image can't be saved). The host does the blob fetch + download in its unsandboxed top frame — the only way a sandboxed block (no `allow-downloads`) can save a paid output.

  Adds transport-boundary validators for the three new `*_RESULT` replies (a malformed reply is dropped rather than resolving a promise with corrupt data), and the mock host now serves `SHARED_GET` / `SHARED_REPORT` / `SAVE_IMAGE` for local dev. All additive; existing hooks and blocks are unaffected.

### Patch Changes

- b773b0b: Widen the `@civitai/app-sdk` peer range to `>=0.29.0 <1.0.0` (was `^0.28.0`).

  `^0.28.0` on a **0.x** package means `>=0.28.0 <0.29.0`, so every SDK _minor_ put the
  peer out of range. With `onlyUpdatePeerDependentsWhenOutOfRange: true` in
  `.changeset/config.json`, changesets then promotes the peer-dependent to a **major** —
  which is why the first release after the Batch-D SDK minor computed
  `@civitai/blocks-react` **1.0.0** out of four changesets that all declared `minor`.

  That was mechanical, not a stability declaration, and it recurred: the regenerated
  range would have been `^0.29.0`, taking the next SDK minor to `2.0.0`, then `3.0.0` —
  one major burned per SDK minor.

  With the range spanning the whole 0.x line, an SDK minor stays in range and
  `blocks-react` versions on its own changesets again (verified: this release now
  computes `0.38.0` / `0.29.0`, and the range is not rewritten).

  The floor is `0.29.0`, not `0.28.0`: this package's `useSaveImage` /
  `useSharedStorage` hooks depend on message types that ship in the same release, so
  `0.28.0` is not a compatibility claim that can be substantiated.

## 0.37.0

### Minor Changes

- 2238b41: Move the `@civitai/app-sdk` peer range to `^0.28.0`, in lockstep with the SDK
  minor that adds the optional manifest `tagline`.

  No functional change here — this package's code is untouched. The bump exists
  because a pre-1.0 caret pins the minor: `^0.27.0` means `>=0.27.0 <0.28.0`, so
  leaving it would put the peer out of range the moment `@civitai/app-sdk` goes to
  `0.28.0`. Changesets would then bump this package as an out-of-range peer
  dependent, which it treats as a breaking change and resolves to a phantom
  `1.0.0`. Setting the range to the _actual_ resulting SDK release keeps it in
  range, so the release stays inside 0.x. Same lockstep the `safe-storage` minor
  used.

  `minor` rather than `patch` is deliberate: this raises the minimum peer a
  consumer must satisfy. As a patch it would reach anyone tracking `^0.36.0`
  automatically and conflict with an `@civitai/app-sdk` pinned to `^0.27.0`; as a
  minor, existing `^0.36.x` consumers stay put and pick it up when they move the
  SDK too.

## 0.36.1

### Patch Changes

- Updated dependencies [6b0a2e6]
  - @civitai/components@0.3.0

## 0.36.0

### Minor Changes

- 0db05b7: Auto-install the SDK's opaque-origin web-storage shim on import, so React blocks (and any block using this package's transport) can't be taken down by a dependency that touches `localStorage` / `sessionStorage` unguarded.

  `src/index.ts` now imports `@civitai/app-sdk/safe-storage` first. That module replaces `localStorage` / `sessionStorage` with an in-memory `Storage` only when a round-trip probe proves them unusable — working storage is untouched, a store that reads but refuses writes has its entries carried over, nothing is fabricated in Node/SSR, and it's idempotent. Nothing to call, no API change here.

  `package.json` also declares `"sideEffects": ["./dist/index.js"]`. That import is the entire mechanism, and it is a bare side-effect import: without the declaration, a later blanket `"sideEffects": false` would let a bundler skip this entry module and drop the shim, with every test still green.

  Bumps the `@civitai/app-sdk` peer range to `^0.27.0` (the minor that adds the `safe-storage` subpath), matching the established lockstep pattern.

## 0.35.2

### Patch Changes

- Updated dependencies [cce1716]
  - @civitai/components@0.2.1

## 0.35.1

### Patch Changes

- Updated dependencies [b896dd9]
  - @civitai/theme@0.2.0
  - @civitai/components@0.2.0

## 0.35.0

### Minor Changes

- ae7aa83: 🎨 **VISIBLE REPAINT — `@civitai/blocks-react/ui` migrated onto the published design system** (civitai/civitai-app-starters#185).

  The `/ui` component pack no longer bundles its own private `--ci-*` token palette or the CSS for its 10 presentational components. It now **delegates** to the published design-system packages **`@civitai/theme` + `@civitai/components` (0.1.2)** — added as runtime dependencies — and keeps only the 5 interactive components' CSS in-package (Modal / Select / Slider / Collapse / SegmentedControl), repointed onto the `--civitai-*` tokens. `injectBlocksStyles()` now injects three separately-marked `<style>`s (theme tokens + components CSS + the interactive-5 sheet); each has its own idempotency marker so they compose cleanly in the sandbox iframe.

  **This changes how live App Blocks LOOK.** The design-system tokens differ from the retired `--ci-*` palette — the visible deltas are:

  - **Corner radius 8px → 4px** (all buttons, inputs, cards, alerts, modal, segmented control).
  - **Success green → teal** (light `#2f9e44` → `#299C7A`, dark `#51cf66` → `#326D5C`) — Button/Badge `color="success"`, Alert `color="success"`.
  - **Dark primary `#228be6` → `#1971C2`** (filled buttons/badges + accents in dark theme).
  - **Dark hover direction reverses** (`colorPrimaryHover` `#339af0` → `#1864AB`): filled buttons/badges now **darken** on hover in dark mode instead of brightening.
  - **SegmentedControl track `#f4f4f5` → `#fefefe`** (in light; the active pill now separates from the track by shadow, not background).
  - Smaller error / warning / info / border / text / font-stack shifts.

  **Why minor (pre-1.0 breaking signal):** this is a behavioral break — the visual repaint plus the `--ci-*` → `--civitai-*` inline-var rename (any block author who overrode `--ci-color-primary` etc. directly must update to `--civitai-color-primary`). Per this repo's pre-1.0 convention a **minor** is the breaking signal; flag for the maintainer if you'd rather cut a **major** to shout it louder.

  **Rollout is per-app, NOT instant.** Block CSS is bundled **per-app**, so publishing this package repaints a given block **only when that block's author bumps `@civitai/blocks-react` and redeploys** — the repaint rolls out gradually, app by app. **Rollback = pin the previous `@civitai/blocks-react` version** in the affected app and redeploy.

  **Public API preserved.** All `/ui` components keep their props and markup contract. The Badge `color` prop still accepts any CSS color string (kept the inline `--civitai-color-primary` override rather than mapping to `@civitai/components`' new `data-color`, which only covers the 4 named intents).

## 0.34.0

### Minor Changes

- b9eccf6: `createMockHost` (the `@civitai/blocks-react/testing` harness) now documents and tests `customComfy` generation support, so a scaffolded App Block's `dev:harness` loop plus its unit/e2e tests can exercise a `{ kind: 'customComfy', recipe, params }` sample generation with no real backend.

  The estimate → submit → poll → terminal money path was already kind-agnostic — it drives both `WorkflowBody` arms (`textToImage` and `customComfy`) through the identical lifecycle, honors the same `generation` / `buzz` scenario config (`costPerGen` / `failRate` / `failNext` / `insufficient` / `latencyMs`), and stamps `spentAccountType` from the customComfy body's `params.accountType`. This release makes that a documented, tested contract:

  - A customComfy `estimate` returns a `cost.total` on a non-empty sentinel `workflowId` (survives the SDK inbound validator).
  - A customComfy `submit` polls to `succeeded` carrying an image url and a `cost`.
  - The fail / insufficient-Buzz / disallowed-account scenario config applies to customComfy identically to textToImage.
  - The mock accepts **any** `recipe` id without validating it against a registry (the recipe registry is server-only) — it stands in for the server, fail-open.

  No API surface change and no new config knobs; `@civitai/app-sdk` is unchanged (the `customComfy` `WorkflowBody` kind already ships there).

## 0.33.0

### Minor Changes

- 121c1b1: Convert `WorkflowBody` into a real discriminated union and add a bounded `customComfy` recipe member (App Blocks customComfy bridge, v1). Pure-additive and back-compatible: the existing `{ kind: 'textToImage', modelId, modelVersionId, params }` body is unchanged (now the exported `WorkflowBodyTextToImage` arm). The new `WorkflowBodyCustomComfy` (`{ kind: 'customComfy', recipe, params: { prompt, seed?, engine?, accountType? } }`) runs a server-registered, code-reviewed ComfyUI recipe end-to-end — the iframe never sends a graph; `recipe` is a registered id (unknown ids rejected server-side, fail-closed) and `params` are bounded + validated per-recipe. Mirrors civitai's forthcoming `blockCustomComfyBodySchema`. Billing is post-paid (a per-recipe display estimate, no exact pre-price; a per-recipe `maxBuzz`/timeout caps the job server-side). `useBuzzWorkflow().{estimate,submit}` now accept the full union (type-only; the hook forwards the body verbatim, no runtime change). `@civitai/blocks-react`'s peer range on `@civitai/app-sdk` is bumped to `^0.26.0` to match this minor.

## 0.32.0

### Minor Changes

- 8163111: Add an "Open on Civitai" fallback for blocks loaded directly (top-level) instead of embedded.

  A block is served from `<slug>.civit.ai` but is designed to run embedded in the Civitai host iframe, which delivers its context via the `BLOCK_INIT` handshake. Opened directly (top-level navigation to the bare origin — a shared link, a social crawl), no parent ever sends `BLOCK_INIT`, so `ready` never flips and the block hangs on its loading spinner forever.

  New, in the SDK so every block degrades uniformly:

  - `<BlockGate>` (from `@civitai/blocks-react/ui`) — wrap your app root once; it renders a branded, theme-aware "Open on Civitai" landing (linking to `civitai.com/apps/run/<slug>`) on a direct load, and is a transparent pass-through otherwise.
  - `<DirectLoadFallback>` (from `/ui`) — the landing itself, for a custom gate.
  - `useDirectLoad()` and `hostToRunUrl()` (from the package root) — the detection hook and pure slug→URL helper, for building your own UI.

  The trigger is precise, so the embedded happy path and the dev harness are untouched: the fallback shows only when the block is top-level (`window.self === window.top`) **and** no `BLOCK_INIT` arrives within a short timeout (~2s, overridable). Framed blocks never trip it; the harness posts `BLOCK_INIT` immediately, so it never trips there either. On a non-`*.civit.ai` host (e.g. `localhost`), it shows a neutral "waiting for the host" state rather than a broken `apps/run/localhost` link.

## 0.31.0

### Minor Changes

- 0401e04: Add `SegmentedControl` to the `/ui` component pack — a horizontal view/tab
  switcher (`role="tablist"`), the primitive block authors previously hand-rolled
  as a Group-of-Buttons. Controlled: `data` (segments) + `value` + `onChange(value)`.
  Supports `size` (`sm | md | lg`), `fullWidth` (equal-width segments), per-segment
  and whole-control `disabled`, and ArrowLeft/ArrowRight roving selection across the
  enabled segments (roving tabindex, focus follows). Zero-dep and auto-themed via the
  existing `--ci-color-*` tokens (correct in light + dark).

## 0.30.0

### Minor Changes

- 88cf71d: Add the `PUBLISH_GENERATION_OUTPUTS`/`PUBLISH_RESULT` and `GET_IMAGES_BY_IDS`/`IMAGES_RESULT` block↔host message pairs, the `BlockGatedImage` per-viewer gated-image projection, and the `usePublishGenerationOutputs()` + `useGatedImages()` hooks. Bridges a block's own generation outputs into bare real-scanned public Image rows and reads them back under each viewer's browsing-level clamp.

## 0.29.0

### Minor Changes

- 5a3724d: Add `useAppWorkflows()` — the React hook for an app's **own** generator subqueue.
  Returns `{ workflows, cursor, loading, error, refetch, cancel }` (fetch-on-mount,
  paginated via `cursor`, unmount-safe, timeout-not-hang); `cancel(workflowId)` sends
  `CANCEL_APP_WORKFLOW` and optimistically splices the confirmed terminal state into
  `workflows` in place. Adds the `isValidAppWorkflowsResult` /
  `isValidCancelAppWorkflowResult` transport validators (accepting the legitimate
  `number | null` image dims / nsfwLevel / cost and `string | null` cursor), and
  `createMockHost` / `createLiveHost` coverage for both bridges. Requires
  `@civitai/app-sdk` ≥ 0.24.0 (peer range bumped to `^0.24.0`).

## 0.28.0

### Minor Changes

- f53903e: Add the missing trust-boundary validators, hook docs, and dev-harness coverage the last audit found — user-visible robustness, no message-contract change (the `@civitai/app-sdk` peer stays `^0.23.0`).

  - **Transport validators for 15 reply types that previously crossed the boundary unchecked** (`payloadValidatorFor` returned `null` for them, so a malformed host reply resolved the hook with `undefined`-typed-as-`number`/`string` — silent corruption, no throw, no timeout). Now wired into the same drop-on-malformed path as the already-validated bridges (a bad reply is dropped → the request rejects at its timeout instead of returning corrupt data):
    - the 5 `APP_STORAGE_*_RESULT` reads (`GET`/`SET`/`DELETE`/`LIST`/`QUOTA`) behind `useAppStorage`;
    - the 7 `SHARED_*_RESULT` replies (`LIST`/`GET_COUNT`/`GET_COUNTS`/`APPEND`/`VOTE`/`UNVOTE`/`WITHDRAW`) behind `useSharedStorage` — closes the `getCount`/`getCounts`/`append`/`vote`/`unvote`/`list` silent-corrupt-return hole;
    - `CHECKPOINT_PICKER_RESULT`, `RESOURCE_PICKER_RESULT`, and `USER_CHECKPOINT_SET` — the money-adjacent `versionId` a picker hands to a workflow body is now shape-checked (positive integer) at the boundary. Each validator matches the host's real reply shape (dates are ISO strings; error paths carry zeroed success fields; pickers omit `selected` on dismiss; nullish is accepted where the host sends it).
  - **README sections for 8 previously-undocumented exported hooks**: `useSharedStorage`, `useResourcePicker`, `useImageUpload`, `useGenerationResources`, `useRequestSignIn`, `useRequestConsent`, `useDomainMaturity`, and `SfwGate` — each with a `typecheck:readme`-verified example.
  - **Dev-harness fidelity fixes** (a hook no longer hangs against a harness that models the protocol): `createMockHost` now answers `SET_USER_CHECKPOINT` (`useCheckpointPicker().persist()` no longer hangs); `createLiveHost` now forwards `OPEN_IMAGE_UPLOAD` (honest dismiss — no headless upload contract) and all eight `SHARED_*` bridges to `apps.shared.*` (`useSharedStorage` no longer hangs in `dev:live`).
  - **Smaller fixes**: `useGenerationResources` gained an `AbortController` + timeout + unmount-cancel (the only fetch path that could hang indefinitely); `useBlockToken`'s refresh-dedup is now keyed by `blockInstanceId` (a latent inline-mode v2 bug where one instance's token refresh coalesced onto another's).

## 0.27.0

### Minor Changes

- c5ef2df: Add the non-blocking (async-scan) cosmetic-image upload flow for App Blocks: the host early-resolves the upload modal on persist and streams the scan verdict to the block, so a display upload no longer blocks on the scan.

  - **app-sdk (`@civitai/app-sdk/blocks`):** new `BlockPendingImageInfo` (`{ status: 'pending', imageId, url }` — an author-preview-only early-resolve handle) and `BlockImageScanResult` (the discriminated async verdict `scanned` | `blocked` | `error`), both re-exported from the blocks barrel. `OPEN_IMAGE_UPLOAD` gains an opt-in `asyncScan?: boolean` (absent/false = byte-compatible blocking path); `IMAGE_UPLOAD_RESULT.selected` widens to also carry the pending handle; and a new parent→block `IMAGE_SCAN_RESOLVED` message delivers the verdict (correlated by `requestId` + `imageId`). Only the `scanned` verdict carries a usable moderated image.
  - **blocks-react:** `useImageUpload({ asyncScan: true })` returns `{ open, scanStatus }` — `open()` early-resolves a `BlockPendingImageInfo` (or `null` on dismiss) and `scanStatus(handle)` resolves the streamed verdict (buffered if it arrives first; re-callable for retry; forgery-resistant correlation by the generated `requestId`). Existing overloads (blocking `display`, `generationSource`) are unchanged. A host that predates `asyncScan` (blocking-resolves a moderated image) is handled transparently — the hook treats it as immediately-scanned. `createMockHost` models the early-resolve → async verdict with a new `cannedImageScan` option (`'scanned'` default | `{ status: 'blocked', reason? }` | `'error'`).
  - The block-side security invariant is unchanged: the pending handle is author-preview-only, only a `scanned` verdict carries the moderated image projection, and cross-user serving stays gated server-side.

  blocks-react bumps its `@civitai/app-sdk` peer range `^0.22.0` → `^0.23.0` in lockstep (it consumes the new types), so the app-sdk minor does not force a blocks-react major.

## 0.26.0

### Minor Changes

- 522d051: Add `useViewer()` — the block-side hook for the `GET_VIEWER` → `VIEWER_RESULT` host bridge (host bridge `blocks.getMyViewer` shipped in parallel in civitai/civitai).

  - **`useViewer()`** — the signed-in viewer as an on-demand authoritative self-read (`{ id, username, status, buzzBudget? }`), distinct from `useBlockContext().viewer` (the coarse BLOCK_INIT-time snapshot). Follows the `useBuzzBalance` model exactly (fetch on mount, `refetch`, timeout-not-hang, unmount-safe); returns `{ viewer, loading, error, refetch }`. Exported from the package root along with its `UseViewer` type + the SDK's `BlockViewer`.

  The trust-boundary validator `isValidViewerResult` is wired into `payloadValidatorFor`; it validates `id` (number), `username` (`string | null`), `status` (`active`/`muted`), and `buzzBudget` (`number | null`) — per host PR #3152 both `username` and `buzzBudget` are present-but-NULLABLE, and the guard ACCEPTS `null` for both (rejecting a valid `null` is the too-strict-guard trap that previously hung a read hook on a null value). The `createMockHost` (canned viewer + `viewerError` knob) + `createLiveHost` (forwards to the `blocks.getMyViewer` tRPC mutation) dev harnesses answer the bridge.

  Also documents the hooks shipped in 0.25.0 that the README had not yet covered — `useBuzzTransactions`, `useBuzzAccounts`, `useDailyCompensation`, `useWildcardPack` — plus this release's `useViewer`.

  Bumps the `@civitai/app-sdk` peer dependency to `^0.22.0` (the new `GET_VIEWER` message types), matching the established lockstep pattern.

## 0.25.0

### Minor Changes

- c9548f3: Add React hooks for the buzz self-read + wildcard-pack host bridges, completing the block-side surface for the message pairs added to `@civitai/app-sdk` (host bridges shipped in civitai/civitai #3144 + #3133):

  - **`useBuzzTransactions(params?)`** — the viewer's Buzz-transaction ledger page (`GET_BUZZ_TRANSACTIONS`). Rehydrates each row's `date` (and normalizes `cursor`) — tolerating both an ISO string and a `Date` instance on the wire. `error` surfaces the host's free-text message.
  - **`useBuzzAccounts()`** — the viewer's all-pool balances (`GET_BUZZ_ACCOUNTS`).
  - **`useDailyCompensation({ date, source?, accountType? })`** — per-modelVersion generation compensation for the month of `date` (`GET_DAILY_COMPENSATION`), exposing `resources` + `hasPublishedResources`.
  - **`useWildcardPack(modelVersionId)`** — import a wildcard pack's parsed prompt lists (`GET_WILDCARD_PACK`). On failure `error` is a **`WildcardPackError`** whose `.code` is the discriminated reason (`not-found` | `forbidden` | `too-large` | `parse-failed` | `busy`), so a block can branch (e.g. retry on `busy`). A non-positive `modelVersionId` is a no-op.

  All four follow the `useBuzzBalance` model (fetch on mount, `refetch`, timeout-not-hang, unmount-safe). Each hook + its result types are exported from the package root, plus the SDK result types (`BlockBuzzTransaction`, `BlockBuzzAccount`, `BlockDailyCompensationResource`, `BlockWildcardPack`, `BlockWildcardPackErrorCode`) are re-exported.

  Trust-boundary validators (`isValidBuzzTransactionsResult` / `isValidBuzzAccountsResult` / `isValidDailyCompensationResult` / `isValidWildcardPackResult`) are wired into `payloadValidatorFor`; the wildcard guard enforces the CLOSED error enum (a rogue free-text error is dropped). The `createMockHost` + `createLiveHost` dev harnesses answer all four bridges (`createLiveHost` forwards the three buzz reads to their block-token tRPC mutations; wildcard import is dev:mock-only — it needs the session-authed in-tab zip parse — so `createLiveHost` replies with an honest `parse-failed`).

  Bumps the `@civitai/app-sdk` peer dependency to `^0.21.0` (the new message types), matching the established lockstep pattern.

## 0.24.0

### Minor Changes

- 0ae2821: Add `useSharedStorage().update(key, value)` — an author-scoped, in-place update of a SHARED-storage entry the viewer contributed. Mirrors the new civitai platform op `apps.shared.update`.

  - **`@civitai/app-sdk`** (`blocks`): new postMessage pair `SHARED_UPDATE` (block→parent, `{ requestId, key, value }`) and `SHARED_UPDATE_RESULT` (parent→block, `{ requestId, ok, error? }`). Reuses the existing `SharedStorageValue` (`{ title, body?, data? }`) — no new value type.
  - **`@civitai/blocks-react`**: `useSharedStorage()` gains `update(key: string, value: SharedStorageValue): Promise<void>` alongside `append`/`list`/`vote`/`unvote`/`withdraw`. Resolves once the update lands; rejects with the host's `error` (`NOT_FOUND` when the key is missing/hidden, `FORBIDDEN` when the viewer isn't the author, or a belt/size rejection). Gated by the same `apps:storage:shared:write` scope as `append` — no new scope. The entry's `key` and vote/report totals are preserved; only the contributed `{ title, body?, data? }` value changes.

  The `createMockHost` SHARED backend now answers `SHARED_UPDATE` (author gate + `NOT_FOUND`/`FORBIDDEN`/`INVALID_VALUE`), so `dev:mock` exercises the full author-scoped update path locally.

## 0.23.0

### Minor Changes

- 87d2286: Add form primitives to the `@civitai/blocks-react/ui` component pack: `Slider`, `NumberInput`, `Select`, and `Collapse`.

  These are the controls block apps (e.g. Custom Generators) previously hand-rolled on native elements; the pack versions let those apps drop the hand-rolls and get consistent theming + accessibility for free.

  - **`Slider`** — labeled range control (`value: number`, `onChange`, `min`/`max`/`step`, `disabled`, `showValue`). Native `input[type="range"]` — keyboard-operable, implicit `role="slider"`; accent tracks `--ci-color-primary`. (The LoRA-weights control.)
  - **`NumberInput`** — labeled numeric input (`value: number | null`, `onChange`, `min`/`max`/`step`, `disabled`). Rejects non-numeric input (never emits `NaN`), clamps to `[min, max]` on blur, empty → `null`. (steps / cfg / quantity params.)
  - **`Select`** — labeled dropdown (`value: string`, `onChange`, `options: {value,label,disabled}[]` or `<option>` children, `placeholder`, `disabled`). (sampler / base-model / workflow-type.)
  - **`Collapse`** — controlled disclosure (`open` + `onOpenChange`, `title`, `disabled`) for the "advanced params reveal" — `aria-expanded`/`aria-controls` wired, content region `hidden` when closed. (Optional extra.)

  All are controlled, ref-forwarded, and follow the pack's conventions: `useBlocksStyles()` auto-injection, `data-civitai-ui="…"` styling hooks, `data-theme` light/dark theming, and the shared `label` / `description` / `error` / `required` a11y wiring (`htmlFor`/`id`, `aria-describedby`, `aria-invalid`, `role="alert"`). Exported from `@civitai/blocks-react/ui`. No SDK change — UI only.

## 0.22.0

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

## 0.21.0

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

## 0.20.0

### Minor Changes

- 1171ecc: feat(blocks-react): expose the validated host origin via `useHostOrigin()`

  Blocks that need to direct-fetch the Civitai App Blocks HTTP API (bypassing the
  host bridge) must send their bearer block token to the RIGHT host. Add a public
  way to get that host: the origin the SDK already validated `BLOCK_INIT` came
  from — never a spoofable signal like `document.referrer`.

  - New React hook `useHostOrigin(): string | undefined` (sibling of
    `useBlockToken`, same `useSyncExternalStore` subscription). `undefined` until
    init, then exactly the validated parent origin.
  - New transport accessor `getHostOrigin(): string | null` on the `BlockTransport`
    interface, implemented by both `IframeTransport` (returns the `parentOrigin`
    captured from the first allowlist-passing `BLOCK_INIT`) and `InlineTransport`
    (returns the same-document host origin once bootstrapped).

  Security invariant: the returned value is ONLY ever an origin that passed the
  transport's trust gate (the iframe `OriginMatcher` allowlist, or the inline
  same-origin host). It is never derived from `document.referrer`,
  `window.location` of a cross-origin parent, or an unvalidated `event.origin`.
  The block token is a money-scoped bearer credential, so returning an unvalidated
  origin would be a token-exfiltration vector — a non-allowlisted `BLOCK_INIT` is
  dropped at the origin gate and the host origin stays null.

## 0.19.0

### Minor Changes

- 72fbf63: `createMockHost` gains per-account Buzz money-path parity so the scaffold no longer needs to patch around three mock-host gaps:

  - **Balance-read errors** — new `buzzBalanceError?: boolean | string | Error` option forces `GET_BUZZ_BALANCE` to FAIL (replying with the exact `{ requestId, error }` shape `createLiveHost` uses, no `balance`) so a block's balance-read error UI (`useBuzzBalance().error`) is exercisable locally. `true` → a default message, a string → that message, an `Error` → its `.message`.
  - **Disallowed-account rejection** — new `disallowedAccountTypes?: BuzzAccountType[]` option makes a `SUBMIT_WORKFLOW` whose `body.accountType` names a disallowed pool resolve to a `failed` snapshot carrying the real backend's content-rating message (exported as `disallowedAccountError(accountType)`). Checked BEFORE the insufficient-Buzz / generic-failure paths, mirroring the real backend rejecting at the currency-resolution boundary before any spend.
  - **Pick-aware `spentAccountType`** — the succeeded snapshot now stamps `spentAccountType` from the SUBMITTED `body.accountType` (the picked pool) instead of always the largest wallet pool, falling back to the largest-pool heuristic only when no `accountType` was submitted. FIDELITY CAVEAT: the picked pool equals the real backend's primary realized debit only in the common FULL-COVERAGE case. The mock's single-total-balance model cannot simulate split/fallback debits, so `spentAccountType` may differ from the real backend when a gen splits across pools; the mock also always stamps on success and cannot model the no-debit / field-omitted case. Treat it as an approximation, not a guarantee.

  Both new options are live-tunable via `setScenario()`. Backward-compatible: absent options preserve existing behavior; only the pick-aware `spentAccountType` change alters a default (and only when the block actually submits an `accountType`).

- 2809475: App Blocks **SHARED (app-global / cross-user) storage** — `useSharedStorage` + the `SHARED_*` message contract.

  - **`@civitai/app-sdk`**: adds the `SHARED_LIST / SHARED_GET_COUNT / SHARED_GET_COUNTS / SHARED_APPEND / SHARED_VOTE / SHARED_UNVOTE / SHARED_WITHDRAW` request/reply message types + the `SharedStorageValue` / `SharedStorageItemWire` types (the block↔host contract for the shared datastore). Publishing these is required for `@civitai/blocks-react`'s new hook types to resolve for consumers.
  - **`@civitai/blocks-react`**: new `useSharedStorage()` hook (`list` / `append` / `vote` / `unvote` / `withdraw` / `getCount` / `getCounts` over a per-app, cross-user store) + a `shared` scenario in `createMockHost` for local dev. Pairs with the civitai host bridge + server core.

## 0.18.0

### Minor Changes

- 2a507f3: `createMockHost` now answers `GET_BUZZ_BALANCE`, so `useBuzzBalance()` resolves against the mock host instead of hanging to the request timeout in local dev / tests. Adds an optional `buzzBalance?: { blue; green; yellow }` mock-host option (defaults to a plausible non-zero wallet) that the new `BUZZ_BALANCE_RESULT` reply carries — mirroring `createLiveHost`'s reply shape exactly. The mock succeeded-snapshot also stamps a synthetic `spentAccountType` (primary-funder) for parity with the real backend. Backward-compatible: absent option → the default wallet.

## 0.17.0

### Minor Changes

- a963b4d: `createLiveHost` (the `dev:live` real-backend proxy) now answers
  `GET_BUZZ_BALANCE` by calling the token-bound `blocks.getMyBuzzBalance` tRPC
  mutation (POST — the block JWT rides in the request body, not the URL) and
  replying with `BUZZ_BALANCE_RESULT` carrying the viewer's per-pool balance
  (`{ blue, green, yellow }`), or an `error` on failure. This closes the last
  `dev:live` gap for the per-account Buzz feature: `useBuzzBalance()` and the
  account-picker balance panel now work in local real-Buzz testing, matching the
  production host and the mock host. No new message types (they already ship in
  `@civitai/app-sdk`); `spentAccountType` already flows through the submit/poll
  snapshot passthrough unchanged.

## 0.16.0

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

### Patch Changes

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

## 0.15.3

### Patch Changes

- 24363eb: dev:live picker: defer off-screen thumbnail loads with an IntersectionObserver scoped to the grid

  Native `loading="lazy"` does not defer images inside the picker's `overflow:auto` modal grid — the browser measures "near viewport" against the document viewport, and the whole modal sits within it, so all ~24 thumbnails fetched and decoded on open (the open-time main-thread freeze on real CDN images). The thumbnail `src` is now parked on `data-src` and promoted only when its card nears the grid's viewport (a +150px prefetch), via the same IntersectionObserver mechanism the infinite-scroll sentinel already uses. Guarded by a real-Chromium perf test (off-screen thumbnails stay deferred on open).

## 0.15.2

### Patch Changes

- 2b19d78: dev:live picker shows a labeled video tile for video-only models instead of a blank placeholder

## 0.15.1

### Patch Changes

- 76a8adb: docs: dev:live block token lifetime is now ~4h (was 15min)

## 0.15.0

### Minor Changes

- ad29d3b: dev:live picker paginates with infinite scroll (24/page, IntersectionObserver) instead of rendering 50 at once
- ad29d3b: dev:live picker no longer seeds a model card thumbnail from a VIDEO cover — picks the first IMAGE-type media instead (a video url in an <img> downloaded the full ~73 MB mp4 and rendered nothing; the edge transcode-to-jpeg trick doesn't defuse it). Video-only versions fall through to the neutral placeholder.

## 0.14.3

### Patch Changes

- 67c8c2e: dev:live picker grid no longer collapses its rows (align-content:start + grid-auto-rows:max-content) — fixes broken cards, missing thumbnails, and lag

## 0.14.2

### Patch Changes

- eed9cf8: dev:live picker lazy-loads thumbnails (no freeze) + scroll-bounds the grid + smaller page

## 0.14.1

### Patch Changes

- 49416ec: dev:live picker filters resources by family server-side instead of starving a single generic page

## 0.14.0

### Minor Changes

- 3086d68: dev:live live host now serves App-Storage KV + forwards SET_USER_CHECKPOINT against the real backend

## 0.13.2

### Patch Changes

- 56ad26c: fix(pickers): give resource/checkpoint picker requests a human-interactive timeout

  `useCheckpointPicker().open()` / `useResourcePicker().open()` used the default
  ~30s request timeout — but a picker waits for the USER to browse + choose, so a
  slow pick rejected mid-flow with "request OPEN\_\*\_PICKER timed out after 30000ms"
  and the selection was lost. They now use a generous 10-minute bound (the host
  still resolves earlier on pick/dismiss/close). Fake-timer regression test:
  advancing 60s no longer rejects the open() promise.

## 0.13.1

### Patch Changes

- 0826d32: fix(live host): bind the default fetch to globalThis

  `createLiveHost`'s default fetch was the bare `globalThis.fetch` reference;
  called detached it throws "Illegal invocation" in browsers (fetch is a
  DOM-bound builtin), which broke the catalog/picker overlay and every live-host
  network call when no `fetchImpl` was supplied. The default now wraps it so the
  call is always bound. Regression test asserts the global fetch is invoked with
  `this === globalThis`.

## 0.13.0

### Minor Changes

- b47ca66: Live host (`createLiveHost`, used by `dev:live`) now SERVES the resource pickers locally instead of stubbing them. On `OPEN_CHECKPOINT_PICKER` / `OPEN_RESOURCE_PICKER` it opens an in-harness catalog-browser overlay (real models fetched with the dev block token via `/api/v1/blocks/models`, public `/api/v1/models` fallback), the dev picks one, and the host replies with a real `BlockCheckpointInfo` / `BlockResourceInfo` in the exact shape the production host returns — so `useCheckpointPicker()` / `useResourcePicker()` are byte-identical in `dev:live` and in production (protocol fidelity, not chrome fidelity). Honors the request filters (`baseModelGroup`/ecosystem, `resourceType`, `currentVersionId` pre-highlight). A pick is discovery only — the server re-validates and prices every id at estimate/submit. Production is unchanged; this only fills in a local dev-host capability.

## 0.12.4

### Patch Changes

- 1f02b7b: Dev harness: restyle the fixed `DEV HARNESS` info strip to a minimal console / terminal aesthetic (dark terminal slab, monospace, subtle accent top border, dim chrome text with brighter accents on the live `viewer/consent/theme/outbound` values). Presentation-only — all content, the expand/collapse toggle, positioning, and pointer-events behavior are unchanged. This strip is shared chrome rendered by every block app's `dev:harness`.

## 0.12.3

### Patch Changes

- fe87382: fix(live host): surface read-only dev tokens instead of silently dead-ending

  A dev token minted from an OAuth login carries no `ai:write:budgeted` scope, so
  the block's `granted` is false and clicking Generate posts `REQUEST_CONSENT` —
  which `createLiveHost` previously swallowed as a silent no-op (live mode can't
  grant a scope the token lacks). Result: Generate did nothing, with no network,
  no console output, no error.

  Now the live host (1) logs a prominent, actionable warning at install when the
  token lacks the budgeted scope ("READ-ONLY … re-mint with `civitai login
--token <key>`"), and (2) logs a clear error on `REQUEST_CONSENT` instead of
  swallowing it. No protocol/API change — it can't grant the missing scope, but
  it no longer fails silently.

## 0.12.2

### Patch Changes

- 8989d94: Mock host: label the default synthetic generation result image as `MOCK`.

  When a block runs in `dev:harness` with no custom `generation.image(s)` configured, the mock host returns a `placehold.co` placeholder for the succeeded workflow. It previously showed only the last 4 chars of the workflow id, which looked like a real (or broken) result — a first-run developer who ran `civitai app create` → `npm run dev:harness` → Generate reported mistaking it for a real generation. The placeholder now prominently reads `MOCK` (with the short workflow id retained on a second line for per-gen uniqueness), so the scaffolded result is unmistakably a mock.

## 0.12.1

### Patch Changes

- 8113fd0: Alert: derive the ARIA live-region role from `color` instead of always using `role="alert"`.

  `error`/`warning` keep `role="alert"` (assertive, interrupts), while `info`/`success` now use `role="status"` (polite) so a static, always-present callout (e.g. a "How this works" panel on mount) is no longer announced assertively to screen-reader users. A new `role?` prop on `AlertProps` overrides the color-derived default (explicit value always wins). Backward-compatible for `error`/`warning`.

## 0.12.0

### Minor Changes

- 0554f63: feat(blocks-react): W6 component pack — `@civitai/blocks-react/ui` opinionated UI components

  Adds a zero-setup, Civitai-looking component pack to the `/ui` subexport so external App Block authors get coherent UI inside the iframe without a Mantine dependency or a CSS import step.

  - **Ten components**, each in its own file under `src/ui/`: `Button`, `TextInput`, `Textarea`, `Card`, `Stack`, `Group`, `Alert`, `Loader`, `Badge`, `Modal`. Each forwards `className` + `style` and a `ref` (where it wraps a DOM node), exports its TS props interface, and carries a `data-civitai-ui="<name>"` styling/test hook.
  - **Zero setup.** The pack ships its CSS as a TS string constant (`BLOCKS_UI_STYLES`) and injects it into the block document's `<head>` once, idempotently, the first time any component renders — the build is `tsc`-only (no bundler, no CSS pipeline), so there's nothing for the author to import or wire up. `injectBlocksStyles(doc?)` (manual/SSR) and the `useBlocksStyles()` hook are exported too.
  - **Auto-themed via your block's `data-theme`** (gotcha #60). Tokens are CSS custom properties (`--ci-*`) under `:root`, flipped by `[data-theme='dark']`; no attribute = light, matching the starter palette. The host can't reach across the iframe, so the block sets `data-theme={theme}` on its own root and the pack reads the ancestor selector.
  - **Accessibility baked in:** inputs link label/description/error via `htmlFor` + `aria-describedby` + `aria-invalid`; `Alert` is `role="alert"`; `Loader` is `role="status"`; `Modal` is `role="dialog"` + `aria-modal`, closes on Escape and overlay click, focuses its panel on open and restores focus on close. (Modal does not trap focus in v0 — a documented v1 follow-up.)

  `SettingsForm` is unchanged (it intentionally keeps its unstyled-native contract and is host-themed; migrating it to the pack is a separate change). No new runtime dependencies. 92 new behavior-driven tests.

## 0.11.2

### Patch Changes

- 735b08f: fix(testing): `createLiveHost` no longer turns a transient poll transport error into a terminal `failed` workflow.

  `dev:live` polls a workflow via the `blocks.pollWorkflow` tRPC mutation. Previously, ANY non-2xx response or network throw on a poll (a not-yet-rolled-out backend pod 401ing for a few seconds, a momentary network hiccup, a 5xx blip) was fabricated into a terminal `WORKFLOW_STATUS` snapshot with `status: 'failed'` — so a generation that succeeded server-side showed as FAILED in the block and the poll loop stopped. The round-5 dogfood hit exactly this (its success needed manual retries past bad pods).

  The poll path now distinguishes a transport/infra blip from a genuine workflow failure: a real workflow failure is a 200 response whose snapshot is `status: 'failed'` (forwarded as-is, terminal), whereas any non-2xx / network throw is a transport error. Transport errors are retried with bounded exponential backoff (up to 4 attempts, ~1.75s worst case). If the backend stays unreachable after the retries, the host replies with a NON-terminal `processing` snapshot carrying the transient error (so the block's own poll loop keeps polling and the real outcome can still surface) — never a synthesized terminal `failed`. `ESTIMATE`/`SUBMIT`/`CANCEL` behavior is unchanged.

## 0.11.1

### Patch Changes

- f20d590: docs: repoint the dead `developer.civitai.com/docs/blocks` README link

  The dev portal has no App Blocks section, so the intro link returned 404. Point
  it at the real, public "Build your first App Block" guide in this repo instead.

## 0.11.0

### Minor Changes

- c8d928c: feat(testing): add `createLiveHost` — the LIVE sibling of `createMockHost`. Where the mock host synthesizes every reply with no network, `createLiveHost` FORWARDS the App-Block postMessage protocol to the REAL Civitai backend using a short-lived, pasted dev block token (minted via `POST /api/v1/blocks/dev-token`), so a harness's `dev:live` mode runs local block code against real compute / real Buzz / the real catalog (Phase 2 of the dev-token live-mode design).

  It returns the same `{ install, setScenario, buzz }` interface as `createMockHost` (so a harness can swap them; `setScenario`/`buzz` are inert in live mode). On install it decodes the token JWT payload (no signature verification) to seed `BLOCK_INIT`, fetches the viewer via `GET /api/v1/blocks/me`, and forwards `ESTIMATE/SUBMIT/POLL/CANCEL_WORKFLOW` to the corresponding `blocks.*` tRPC mutations (Bearer = block token), mapping `BlockWorkflowSnapshot` back to the right reply keyed by `requestId`. Backend/network errors map to a failed-shape snapshot (never a hung promise). `OPEN_BUZZ_PURCHASE` deep-links to the real purchase page and replies `purchased: false` (honest — the out-of-band purchase isn't observable). Pickers / `SET_USER_CHECKPOINT` / the app-storage KV protocol reply with a clearly-labelled "not supported in live v1" outcome. Accepts an injectable `fetchImpl` for tests.

  Exported from `@civitai/blocks-react/testing` as `createLiveHost`, `decodeBlockTokenPayload`, and the `LiveHostOptions` type.

## 0.10.1

### Patch Changes

- f87da00: fix(testing): the dev `Harness` log badge no longer overlaps or intercepts the block's own bottom content. The fixed bottom-right badge now reserves matching bottom padding on the harness frame and is `pointer-events: none` (re-enabled only on the summary/log), so clicks on a block's last row of controls (e.g. action buttons) land on the controls instead of the badge.

## 0.10.0

### Minor Changes

- 216f3ca: `createMockHost`: rich, configurable scenario controls for local-dev DX (Layer 1).

  The mock host now lets a block dev exercise the full money / error / storage UX
  locally — synthetically, with no real Buzz and no network. All additions are
  optional and backward-compatible (existing `createMockHost({ viewer })` calls and
  the legacy `cost` / `failMode` / `buzzBudget` / `pollsUntilDone` knobs are
  unchanged).

  - **`generation`** scenario: `costPerGen` (number or `(body) => number`),
    `latencyMs` (number or `[min, max]`), `failRate` (0..1), `failNext` (fail the
    next N submits), and `image` / `images` (custom result URLs). Simulate real
    costs, slow gens, and failures.
  - **`buzz`** scenario: `balance` (a simulated spendable wallet — a gen that would
    exceed it returns an insufficient-Buzz outcome; successes debit it; a top-up
    refills it) and `insufficient` (force the insufficient path). Exercise the
    top-up / insufficient UX.
  - **`storage`** scenario + a working in-memory KV backend: the mock host now
    answers the full `APP_STORAGE_*` protocol (`get` / `set` / `delete` / `list`
    with cursor pagination / `getQuota`), with `seed`, `quotaBytes`,
    `valueCapBytes`, and `failNext` knobs. W4 KV apps (e.g. Prompt Library) can
    test load / quota / error states against `createMockHost` directly instead of
    hand-injecting a fake store.
  - **Runtime handle**: `createMockHost(...)` now returns `setScenario(patch)` plus
    a `buzz` handle (`getBalance()` / `setBalance(n)`) so a harness UI can flip
    scenarios mid-session.
  - `readMockHostUrlOptions` maps new query params onto the scenarios:
    `?balance`, `?insufficient`, `?latency` (`2000` or `500-2000`), `?costPerGen`,
    `?failNext`, `?failRate`, `?seed=<json>`.

  The mock host remains pure + synthetic (a test asserts the full protocol never
  calls `fetch`).

## 0.9.0

### Minor Changes

- 37d8465: Add `useDomainMaturity()` and `<SfwGate>` for reading the surrounding
  color-domain's maturity ceiling. `useDomainMaturity()` returns
  `{ domain, maxBrowsingLevel, isSfw, isLevelAllowed(level) }` from the same init
  state as `useBlockContext`, deriving `isSfw` from the `maxBrowsingLevel` bitmask
  (host PR #2670) and **failing closed to SFW** before `BLOCK_INIT` / when the host
  omits the field. `<SfwGate>` renders its children only when the domain is SFW (or
  when a given `level` is allowed), else an optional `fallback`. `createMockHost`
  now emits `domain`/`maxBrowsingLevel` on `BLOCK_INIT` (driven by `domain`,
  `maxBrowsingLevel`, or a `maturity: 'sfw'|'mature'` convenience) so the hook and
  gate are exercisable in tests and the dev harness. Additive only; forward-
  compatible (works before #2670 deploys). Requires `@civitai/app-sdk` >=0.13.0
  (for `isSfwCeiling`/`isLevelAllowed`/`ColorDomain` and the `browsingLevel`
  constants); the peer-dependency constraint is bumped accordingly.

## 0.8.0

### Minor Changes

- eca1252: Add `createMockHost()` + a React `<Harness>` (a.k.a. `<MockHostProvider>`) to the `@civitai/blocks-react/testing` subpath.

  `createMockHost()` is a framework-agnostic, test-and-dev-only fake of the civitai.com embedding host. It patches `window.parent.postMessage`, dispatches a configurable `BLOCK_INIT`, and answers the full block protocol — `REQUEST_TOKEN`, the lazy-consent `REQUEST_CONSENT` → `TOKEN_REFRESH` round-trip, `ESTIMATE_WORKFLOW`, `SUBMIT_WORKFLOW`, `POLL_WORKFLOW` (processing ×N → succeeded with image + cost), `OPEN_BUZZ_PURCHASE`, `OPEN_CHECKPOINT_PICKER`, and `OPEN_RESOURCE_PICKER` (canned picks). It is driven by an options object (`viewer`, `consentGranted`, `failMode`, `cannedPicks`, `pollsUntilDone`, `cost`, `theme`, `context`, + forward-compat `domain`/`maturity`) and also honors the dev URL toggles (`?viewer/?consent/?fail/?theme/?pick/?pickCkpt`). It returns an `{ install(): uninstall }` handle so it works from node/jsdom/happy-dom tests as well as a browser dev harness.

  `<Harness>` is a thin React wrapper that installs the mock host on mount (cleanup on unmount) and optionally renders the on-screen message-log panel.

  This replaces the ~250-line hand-rolled per-block harness. Test/dev-only — no change to the block runtime API or money/transport semantics. The existing `resetTransport` / `mockParentMessage` testing exports are unchanged.

## 0.7.0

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

## 0.6.0

### Minor Changes

- Add `useRequestSignIn()` — anonymous conversion. Returns
  `requestSignIn(payload?)`, a fire-and-forget helper that posts the new
  `REQUEST_SIGN_IN` message (`{ returnUrl?: string }`) through the active
  transport. A block rendered for a logged-out viewer (`viewer === null`) calls
  it when the user clicks an action that needs auth/money (e.g. Generate) so the
  host starts civitai.com's login flow. Pairs with `@civitai/app-sdk@^0.9`.

- Add `useRequestConsent()` — lazy consent. Returns `requestConsent(payload?)`,
  a fire-and-forget helper mirroring `useRequestSignIn()` that posts the new
  `REQUEST_CONSENT` message (`{ scopes?: string[] }`). A block rendered for a
  logged-in viewer whose token is missing a consent-gated scope calls it on the
  gated action (instead of prompting on load); the host opens its consent UI and,
  on grant, re-mints and pushes a `TOKEN_REFRESH` with the now-granted scopes so
  the block can retry.

- Suffix-wildcard support in the `IframeTransport` origin allowlist (new
  `internal/originMatcher`). The allowed-parent-origin list now accepts entries
  like `https://*.civitai.com`: a bare host still matches exactly; a `*.` prefix
  matches any subdomain of the suffix (never the apex unless listed separately,
  never a different registrable domain). Lets a block be embedded under
  preview/canary hosts without enumerating every one.

- Fix `peerDependencies["@civitai/app-sdk"]`: widened from `^0.7.0` (which
  excluded the `0.8.x`/`0.9.x` it is actually used with) to `>=0.7.0 <1`, so
  installing the current `@civitai/blocks-react` alongside the current
  `@civitai/app-sdk` no longer emits an unmet-peer-dependency warning.

## 0.4.2

### Patch Changes

- `useBuzzWorkflow` now gives the orchestrator-bound requests (`estimate` / `submit` / `poll`) a 120s timeout instead of the transport's 30s `DEFAULT_REQUEST_TIMEOUT_MS`. `submit` does a whatif cost-preflight + the real submit (two orchestrator round-trips) plus a prompt audit server-side, which legitimately exceeds 30s on a busy generation queue — the old default surfaced that as a spurious `request "SUBMIT_WORKFLOW" timed out after 30000ms` rejection even though the submit was healthy.

## 0.4.1

### Patch Changes

- Republish to fix `workspace:^` protocol leaking into `peerDependencies."@civitai/app-sdk"` of the 0.4.0 tarball — npm consumers got `EUNSUPPORTEDPROTOCOL` on install. Replaced with explicit `^0.6.0` semver.

## 0.4.0

### Minor Changes

- Initial public release of `@civitai/blocks-react` (0.4.0 — pre-1.0 v0): React hooks and iframe transport for Civitai App Blocks. Pairs with `@civitai/app-sdk/blocks` (the framework-agnostic contract) so block apps don't need to wire `postMessage` themselves.

  **Transport**

  - `IframeTransport` — origin-validated `postMessage` transport. Awaits `BLOCK_INIT` with a 10s timeout, queues outbound messages until init lands, correlates request/response by `requestId`, and auto-sends `BLOCK_READY` after applying init so the platform's 10s ready timeout doesn't fire on blocks that never explicitly send one (`useBlockResize` follows with real height measurements). Refuses to mount without at least one allowed parent origin. Every inbound payload passes a shape-validation gate (`payloadValidatorFor`) before reaching state-mutating code: malformed messages drop with `console.warn` instead of clobbering the token snapshot or producing `Invalid Date`. Handles both host-pushed `TOKEN_REFRESH` (no `requestId`) and `TOKEN_REFRESH_RESPONSE` (optional `requestId`); both replace the full wrapped token — scopes and `buzzBudget` included — not just `raw`/`expiresAt`.
  - `InlineTransport` — v2 stub. Reads `window.__CIVITAI_BLOCK_CONTEXT__`; not wired in v1.
  - `BlockTransportDetector.detect()` — picks iframe vs inline based on bootstrap presence; reads the allowlist from `VITE_` / `NEXT_PUBLIC_` / `PUBLIC_` env vars.
  - `getTransport()` — process-wide singleton so hooks share one instance.

  **Hooks**

  - `useBlockContext` — primary; returns the host-provided context, viewer (`ViewerInfo | null` — `null` for anonymous), theme (`'light' | 'dark'`), `appId`, `blockId`, `blockInstanceId`, and a `ready` gate.
  - `useBlockSettings`, `useBlockToken` (with `refresh()` for 401 retries and in-flight dedup so the scheduled and synchronous refresh paths never fan out duplicate `REQUEST_TOKEN` messages), `useBuzzWorkflow` (estimate/submit/poll with a shared terminal-status set so a host-returned `canceled` / `expired` snapshot exits `polling` correctly), `useBlockResize` (ResizeObserver → `RESIZE_IFRAME`), `useBuzzPurchase`, `useCivitaiNavigate`, `useBlockAnalytics`, `useCheckpointPicker`.

- Manifest-driven settings (W3 v0): `@civitai/blocks-react/ui` `SettingsForm` headless component. Renders a typed form from a `ManifestSettings` declaration, filters fields by scope + `requires_scope`, surfaces inline server-side validation errors, and delegates `resource_picker` widgets to the host via the existing `useCheckpointPicker` bridge.

- App Storage KV substrate (W4 v0): `useAppStorage()` hook with `get`, `set`, `delete`, `list`, `getQuota`. Anon viewers get a clean null on `get` + a thrown `UNAUTHORIZED` on `set`. Server-side enforces 50MB per-app quota and 64KB per-value cap. Pairs with the platform's per-app PostgreSQL schema (one schema per approved app block, isolated by a NOLOGIN role).

  Tracks `BlockInitPayload` and the postMessage protocol from civitai/civitai's `src/components/AppBlocks/types.ts` / `IframeHost.tsx` — viewer/theme/`appId` field layout and the wrapped-token shape match the platform contract.

  Peer-depends on `react ^18 || ^19` and `@civitai/app-sdk ^0.6`. Test surface covers origin validation, the 10s init timeout, requestId correlation, payload shape validation at the trust boundary (rejecting malformed `BLOCK_INIT` / `TOKEN_REFRESH` / `TOKEN_REFRESH_RESPONSE` / workflow replies), host-pushed token refresh, auto-`BLOCK_READY`, token-refresh scheduling + snapshot updates, the workflow state machine, the `SettingsForm` field rendering + validation, and the `useAppStorage` request/response cycle.
