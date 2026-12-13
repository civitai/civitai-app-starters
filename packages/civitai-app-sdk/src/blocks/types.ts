/**
 * Public type surface for the `@civitai/app-sdk/blocks` subpath.
 *
 * Framework-agnostic. Hooks and transport classes that consume these types
 * live in a separate package so this module stays usable from any runtime.
 */

import type { BlockCategory } from './scopes.js';

// ============================================================
// Runtime context delivered to a block at init
// ============================================================

/**
 * The slot ids the host renders a block into TODAY, as a closed union.
 *
 * Mirrors `SLOT_REGISTRY` in civitai/civitai's
 * `src/shared/constants/slot-registry.ts`. Keep in lockstep — the registry is
 * the authority, this is the mirror.
 *
 * `model.actions_extra` is registered and live but has no production producer
 * yet; it is listed because the registry lists it, not because a page emits it.
 */
export type ModelSlotId =
  | 'model.sidebar_top'
  | 'model.below_images'
  | 'model.actions_extra';

/** The single PAGE slot (`<slug>.civit.ai` / `/apps/run/<slug>`). */
export type PageSlotId = 'app.page';

/** Every slot id this SDK version knows a context shape for. */
export type KnownSlotId = ModelSlotId | PageSlotId;

/**
 * Per-instance context the host page passes to the block at mount time — a
 * DISCRIMINATED UNION keyed on `slotId`.
 *
 * v1 shipped this as `{ slotId: string; [key: string]: unknown }`. An untyped
 * index signature in a public third-party contract can't be relied on (it types
 * every misspelling as a legal `unknown` read) and it leaks by accident (any
 * field a producer happens to set is typed as readable, whether or not the host
 * actually forwards it). It is replaced by named per-slot members:
 *
 *  - {@link ModelSlotContext} — the three `model.*` slots.
 *  - {@link PageSlotContext}  — the `app.page` slot.
 *  - {@link UnknownSlotContext} — the FORWARD-COMPAT arm: a slot this SDK
 *    version has no shape for. It carries `slotId` and NOTHING else, so a host
 *    that adds a slot cannot break a block's typecheck, and reading a field off
 *    it requires an explicit, visible cast rather than an accidental
 *    index-signature read.
 *
 * NARROW WITH THE GUARDS, not with a bare `===`. {@link isModelSlotContext} /
 * {@link isPageSlotContext} narrow exactly (and are real RUNTIME checks — the
 * value crossed a `postMessage` boundary, so its static type is a claim, not a
 * fact). A bare `ctx.slotId === 'model.sidebar_top'` cannot exclude
 * {@link UnknownSlotContext}, whose `slotId` is a plain `string`, so it narrows
 * to `ModelSlotContext | UnknownSlotContext` and the model fields stay
 * unreadable. That is the cost of staying open to new slots; the guards pay it.
 *
 * Mirrors `BlockSlotContext` in civitai/civitai's
 * `src/components/AppBlocks/types.ts`.
 *
 * @example
 * const { context } = useBlockContext();
 * if (isModelSlotContext(context)) {
 *   // context.modelId is `number` here
 *   submit({ kind: 'textToImage', modelId: context.modelId, ... });
 * }
 */
export type BlockContext = ModelSlotContext | PageSlotContext | UnknownSlotContext;

/**
 * A slot this SDK version has no named shape for — the forward-compat arm of
 * {@link BlockContext}.
 *
 * DELIBERATELY has no index signature. A host that adds a slot id keeps
 * typechecking (the arm absorbs it), but nothing becomes silently readable: to
 * read a field the author must cast, which is a visible, reviewable act rather
 * than the accidental `ctx.whatever` an index signature permits.
 */
export interface UnknownSlotContext {
  slotId: string;
}

/**
 * Snapshot of the effective Checkpoint the block will generate against —
 * already merged from publisher default + viewer override on the host.
 * For Checkpoint-bound installs this is the model itself; for LoRA installs
 * it's whichever Checkpoint the resolver picked.
 *
 * `null` (via `ModelSlotContext.checkpoint`) means no checkpoint is
 * configured; blocks should render a "missing checkpoint" CTA pointing the
 * user at the model owner.
 *
 * Mirrors `BlockCheckpointInfo` in civitai/civitai's
 * `src/components/AppBlocks/types.ts`.
 */
export interface BlockCheckpointInfo {
  versionId: number;
  modelId: number;
  modelName: string;
  versionName: string;
  baseModel: string;
}

/**
 * The resource types the PAGE resource picker (`useResourcePicker`) accepts in
 * v1: Checkpoint + LoRA only. Matches the page-LoRA body contract — a
 * Checkpoint pick goes into `body.modelVersionId`, a LoRA pick into
 * `body.additionalResources`. The host REJECTS any other requested type (the
 * native modal never opens). Widen here + on the host when the body schema
 * grows.
 */
export type BlockResourcePickerType = 'Checkpoint' | 'LORA';

/**
 * What the host returns from the PAGE resource picker
 * (`RESOURCE_PICKER_RESULT.selected`). DELIBERATELY narrow: only the fields a
 * block needs to build a generation body + dedupe/display — never the catalog,
 * a list, or any private / availability / early-access / NSFW internal. The
 * picker is DISCOVERY ONLY: `versionId` is re-validated server-side at
 * estimate/submit by the page gate + orchestrator belt, so nothing here is an
 * entitlement.
 *
 * Mirrors the host's `RESOURCE_PICKER_RESULT` projection in civitai/civitai's
 * `PageBlockHost.tsx`. Keep in lockstep.
 */
export interface BlockResourceInfo {
  /** ModelVersion id — the wire identifier `body.modelVersionId` /
   * `additionalResources[].modelVersionId` needs. */
  versionId: number;
  modelId: number;
  /** Public display name of the picked model — the user chose this resource,
   * so the host surfaces its name for the block to render (instead of `#id`).
   * Same source as `BlockCheckpointInfo.modelName`. */
  modelName: string;
  /** Public display name of the picked model version. Same source as
   * `BlockCheckpointInfo.versionName`. */
  versionName: string;
  /** The resource's base model (e.g. 'Flux.1 D', 'SDXL 1.0') so the block can
   * keep a LoRA pick in the checkpoint's family client-side. */
  baseModel: string;
  /** 'Checkpoint' | 'LORA' (the canonical model type the host resolved). */
  modelType: string;
  // --- Public recommended-settings projection (App Blocks Phase-2a PR-C) ---
  // The host WIDENED the `RESOURCE_PICKER_RESULT.selected` projection (and the
  // sibling `GET /api/v1/blocks/generation-resources` rehydrate endpoint) to also
  // carry the PUBLIC recommended settings a block needs to render a per-resource
  // weight slider + trigger words — nothing availability/entitlement-related. All
  // OPTIONAL + additive: a host predating PR-C omits them, and the values are
  // still DISCOVERY-ONLY hints (the server re-derives + re-prices at submit).
  // Mirrors civitai's `SafeGenerationResource` / `projectSafeGenerationResource`.
  /** Recommended default resource weight (the host defaults this to `1`). */
  strength?: number;
  /** Recommended min weight clamp (host default `-1`). */
  minStrength?: number;
  /** Recommended max weight clamp (host default `2`). */
  maxStrength?: number;
  /** Public trigger words (host default `[]`). */
  trainedWords?: string[];
  /** Public recommended CLIP-skip; `null` when the resource has none. */
  clipSkip?: number | null;
}

/**
 * A Civitai-hosted source image for an img2img generation. Mirrors civitai's
 * `blockSourceImageSchema` (`{ url, width, height }` — all three REQUIRED), the
 * element type of BOTH `blockTextToImageBodySchema.sourceImages` (current) and
 * its deprecated singular alias `.sourceImage`.
 *
 * `url` MUST resolve to a Civitai-controlled host — the server rejects an
 * arbitrary remote URL (SSRF / arbitrary-fetch). An image obtained from
 * {@link BlockUploadedImageInfo.url} (via `useImageUpload`) satisfies this.
 * `width`/`height` are the intrinsic dimensions the graph uses for its
 * denoise/aspect derivation; the server bounds each to 64–2048.
 *
 * In the array form EVERY element is validated individually against exactly
 * these rules — there is no "first element only" shortcut server-side.
 */
export interface BlockSourceImage {
  url: string;
  width: number;
  height: number;
}

/**
 * The moderated image the host returns from `OPEN_IMAGE_UPLOAD`
 * (`IMAGE_UPLOAD_RESULT.selected`) — see {@link BlockUploadedImageInfo} usage in
 * `useImageUpload`. The platform's only guarantee is that the image is scanned
 * clean, within the SFW ceiling, and unflagged before its id crosses back into
 * the (untrusted) block.
 *
 * Mirrors the host's `BlockUploadedImageInfo` projection in civitai/civitai's
 * `src/components/AppBlocks/BlockImageUploadModal.tsx`. Keep in lockstep.
 * NOTE: `imageId` is a NUMBER (the `Image` row id), matching the host — not a
 * string. `contentRating` is the off-site rating ladder value (identical to
 * {@link ContentRating}).
 */
export interface BlockUploadedImageInfo {
  /** The moderated `Image` row id. */
  imageId: number;
  /** The scanner's resolved NSFW-level bitmask value. */
  nsfwLevel: number;
  /** Off-site content rating (`'g' | 'pg' | 'pg13' | 'r' | 'x'`). */
  contentRating: ContentRating;
  /** The Civitai-hosted image URL — usable directly as a {@link BlockSourceImage.url}. */
  url: string;
}

/**
 * A `useImageUpload({ share: true })` result: the moderated image, plus whether
 * sharing TOOK EFFECT. `shared: true` only when the host reports that the
 * server recorded the upload as shared with the app's other viewers; `false`
 * on a host that predates sharing (or did not record it), in which case the
 * upload is private to the uploader and the app must not say otherwise.
 *
 * A shared upload is shown to the app's other viewers through its gated image
 * read only once Civitai has scanned it, only at PG / PG13 (shared uploads are
 * held to SFW), and clamped to each viewer's own browsing level.
 */
export type BlockSharedUploadImageInfo = BlockUploadedImageInfo & { shared: boolean };

/** The `asyncScan: true` + `share: true` early handle: {@link BlockPendingImageInfo} plus `shared`. */
export type BlockSharedPendingImageInfo = BlockPendingImageInfo & { shared: boolean };

/**
 * Early-resolve handle for an ASYNC-SCAN `'display'` upload (`asyncScan: true`
 * on `OPEN_IMAGE_UPLOAD`). The image has been PERSISTED (its `imageId` is known)
 * but is NOT yet scanned — so it is AUTHOR-PREVIEW-ONLY until the verdict lands.
 * The host early-resolves the upload modal with this handle and streams the scan
 * verdict later via {@link BlockImageScanResult} on a host→block `IMAGE_SCAN_RESOLVED`.
 *
 * `status: 'pending'` is the on-wire DISCRIMINANT that tells the SDK hook this is
 * a pending handle rather than a moderated {@link BlockUploadedImageInfo} (a host
 * that predates async-scan returns the moderated shape directly — the hook treats
 * that as immediately-scanned; see the compat matrix in `useImageUpload`).
 *
 * SECURITY: a pending handle is NOT a moderation stamp. Its `imageId`/`url` are
 * the author's OWN just-uploaded image and are safe to preview to that author,
 * but MUST NOT be persisted to any cross-user surface until a `'scanned'` verdict
 * arrives — the server-side display gate remains authoritative and refuses to
 * serve an unscanned/blocked image to others.
 *
 * Mirrors the host's pending projection in civitai/civitai's
 * `BlockImageUploadModal.tsx` / `PageBlockHost.tsx`. Keep in lockstep.
 */
export interface BlockPendingImageInfo {
  /** On-wire discriminant vs the moderated {@link BlockUploadedImageInfo}. */
  status: 'pending';
  /** The persisted `Image` row id (NOT yet scan-cleared). */
  imageId: number;
  /**
   * Civitai-hosted edge URL of the author's OWN just-uploaded image (an
   * unguessable UUID key). AUTHOR-ONLY preview; NOT persisted to any cross-user
   * surface until the scan verdict is `'scanned'`.
   */
  url: string;
}

/**
 * Async scan verdict for a pending `'display'` upload, delivered host→block on
 * `IMAGE_SCAN_RESOLVED` (correlated to the originating `OPEN_IMAGE_UPLOAD` by its
 * `requestId` + the `imageId`). A discriminated union:
 *
 *  - `'scanned'` — the image cleared the pipeline: scanned clean, within the SFW
 *    ceiling, and unflagged. ONLY this verdict carries a usable moderated
 *    {@link BlockUploadedImageInfo} projection (the same shape the BLOCKING path
 *    returns). This is the only verdict on which a block may persist the image to
 *    a cross-user surface.
 *  - `'blocked'` — a TERMINAL non-clean outcome (scan verdict / over the NSFW
 *    ceiling / flagged / import-failed). Carries NO usable image — the block must
 *    NOT persist it. `reason` is an optional UI-renderable message.
 *  - `'error'` — a TRANSIENT / host-side error or poll-budget timeout. RETRYABLE
 *    (a network blip must NOT be mislabelled `'blocked'`); the block may re-call
 *    `scanStatus`. Carries NO usable image. `message` is an optional detail.
 *
 * Mirrors the host's `BlockImageScanPoller` verdict in civitai/civitai's
 * `PageBlockHost.tsx`. Keep in lockstep.
 */
export type BlockImageScanResult =
  | { status: 'scanned'; image: BlockUploadedImageInfo }
  | { status: 'blocked'; reason?: string }
  | { status: 'error'; message?: string };

/**
 * Upload MODE for `OPEN_IMAGE_UPLOAD` (via {@link useImageUpload}). Mirrors the
 * host's `BlockUploadPurpose` in civitai/civitai's `pageBlockHostLogic.ts`.
 *
 *  - `'display'` (DEFAULT — absent/unrecognized normalizes to this on the host,
 *    so an SDK that omits `purpose` stays byte-compatible): a PUBLIC image that
 *    routes through the session-authed scan pipeline (SFW + no-flag gate). The
 *    host returns a moderated {@link BlockUploadedImageInfo}.
 *  - `'generationSource'`: a PRIVATE generation INPUT (an img2img source image).
 *    The host returns the source shape ({@link BlockUploadedGenerationSource});
 *    no `nsfwLevel`/`contentRating` crosses back into the block. While the
 *    host's scanned-rows rule is on, the source is a private SCANNED row and
 *    the reply also carries its `imageId` and `ready`.
 *  - `'trainingData'`: PRIVATE training images for a `kind: 'training'` run
 *    (civitai/civitai#6461). The viewer picks up to
 *    {@link BLOCK_TRAINING_DATASET_MAX_ITEMS} PNG, JPEG or WebP files in a host
 *    modal; each is uploaded as a consumer blob, as Civitai's own training form
 *    does. ONE reply carries every image that uploaded
 *    ({@link BlockTrainingDataUploadResult}), and the host remembers each key it
 *    uploaded for this block — `RUN_TRAINING` refuses a quote naming any other.
 *    Page apps only. A host that predates the purpose normalises it to
 *    `'display'` and answers with ONE moderated image instead.
 */
export type BlockUploadPurpose = 'display' | 'generationSource' | 'trainingData';

/**
 * Which SPACE a `NAVIGATE` path is resolved in. Mirrors the host's
 * `NavigateScope` in civitai/civitai's `pageBlockHostLogic.ts`. Keep in lockstep.
 *
 *  - `'app'` (DEFAULT): the path is resolved under the block's OWN route
 *    (`<base>/<slug>/<path>`) and pushed shallowly, so the page stays mounted.
 *  - `'site'`: the path is resolved at the SITE root, non-shallow, and the viewer
 *    leaves the app. Granted per-surface — the host refuses it outright on a
 *    surface that does not hold the capability — and `/api/*` is refused in this
 *    scope regardless.
 *
 * 🔴 ABSENT IS `'app'`, and the host compares against the literal `'site'` rather
 * than validating against this union, so an UNKNOWN value fails CLOSED onto
 * `'app'` too. That is what makes the field additive: a block built against an
 * SDK that predates `scope` sends nothing and keeps the behaviour it always had.
 *
 * 🔴 A LEADING SLASH CARRIES NO MEANING. `scope` selects the space and `path` is a
 * path WITHIN it, so the host normalises leading slashes away:
 * `{ scope: 'app', path: '/settings' }` and `{ scope: 'app', path: 'settings' }`
 * are one request. Do not reintroduce punctuation semantics.
 */
export type BlockNavigateScope = 'app' | 'site';

/**
 * How the host delivered a `SHARE_LINK` URL to the viewer:
 *  - `'clipboard'` — the host's clipboard write RESOLVED (`copied` is `true`);
 *  - `'share'` — the native share sheet completed (phones; `copied` is `false`);
 *  - `'none'` — nothing was delivered: the clipboard write was refused, there was no
 *    click to act on, the share sheet was cancelled, or no API was available. Show
 *    `url` as selectable text so the viewer can copy it by hand.
 */
export type BlockShareLinkMethod = 'clipboard' | 'share' | 'none';

/**
 * The view a `SHARE_LINK` links to. Every field is RELATIVE to the app: the host
 * builds the absolute `/apps/run/<slug>/<subPath><search><hash>` URL from its own
 * origin and slug, and refuses anything that would leave it (`..`, `//host`, a
 * scheme), and drops the host-owned `from` / `sl` / `src` pairs. `subPath` carries no `?` or `#`; `search` is `''` or starts with `?`;
 * `hash` is `''` or starts with `#`; each at most 2048 chars.
 */
export interface BlockShareLinkRequest {
  subPath?: string;
  search?: string;
  hash?: string;
}

/**
 * What the host did with a `SHARE_LINK`. 🔴 `copied` is `true` ONLY when the
 * clipboard write resolved; `false` is a normal outcome, not an error.
 */
export interface BlockShareLinkResult {
  /** The canonical absolute URL, e.g. `https://civitai.com/apps/run/<slug>/c/42?take=3`. */
  url: string;
  copied: boolean;
  method: BlockShareLinkMethod;
}

/**
 * The source-image result the host returns from `OPEN_IMAGE_UPLOAD` when the
 * block requested `purpose: 'generationSource'` (`IMAGE_UPLOAD_RESULT.selected`)
 * — an UNSCANNED private img2img input. Identical to {@link BlockSourceImage}
 * (the element type of {@link WorkflowBodyTextToImage.sourceImages}): only
 * `{ url, width, height }`, with no `imageId`/`nsfwLevel`/`contentRating` (the
 * image is scanned later, at generation time, not before its handle crosses into
 * the block). The `url` is a Civitai-hosted host, so it feeds straight into a
 * `WorkflowBody.sourceImages` entry (or the deprecated singular
 * `WorkflowBody.sourceImage`).
 *
 * Mirrors the host's `BlockSourceImageInfo` in civitai/civitai's
 * `src/components/AppBlocks/BlockGenerationSourceUploadModal.tsx`. Keep in
 * lockstep.
 */
export type BlockGenerationSourceImageInfo = BlockSourceImage;

/**
 * What `useImageUpload({ purpose: 'generationSource' })` resolves with: a
 * {@link BlockGenerationSourceImageInfo} (`{ url, width, height }`, straight into
 * a `sourceImages` entry), plus `imageId` and `ready` when the host kept the
 * picked file as a private, SCANNED `Image` row.
 *
 * The host does that while its `app-block-source-scanned-rows` rule is on: it
 * then refuses a generation source that is not a scanned image on Civitai, so it
 * copies the upload into a row owned by the viewer, never on the app's shared
 * grid and not postable, and returns that row, as `PERSIST_GENERATION_SOURCE`
 * does ({@link BlockPersistedGenerationSource}):
 *
 * - `imageId` is the row's id.
 * - `ready` says whether the scan finished; the host waits up to about 30 s.
 *   `ready: false` means it is still running: a generation that uses the source
 *   is refused with the `source-scan-pending` error code until it finishes, so
 *   retry that generation later. A scan that refuses the image is an upload
 *   error, and `open()` never resolves with that image.
 *
 * Both are ABSENT when the rule is off, and from a host that predates it: the
 * source is then an unscanned private upload the orchestrator scans when the
 * workflow runs, usable at once.
 *
 * Mirrors the host's `BlockSourceImageInfo` in civitai/civitai's
 * `src/components/AppBlocks/BlockGenerationSourceUploadModal.tsx`.
 */
export interface BlockUploadedGenerationSource extends BlockGenerationSourceImageInfo {
  imageId?: number;
  ready?: boolean;
}

/**
 * What a block sends in `PERSIST_GENERATION_SOURCE`: ONE output of one of the
 * calling app's OWN workflows, named by `workflowId` and `imageIndex` — the
 * output's POSITION in that workflow's `outputs` ({@link AppWorkflow.outputs} /
 * {@link BlockWorkflowSnapshot.outputs}), which keeps restricted outputs in place,
 * so an index never moves when a rating lands late. NOT an index into `images` /
 * `imageUrls`. A restricted position is refused (`output N is restricted`). Never a
 * url: the host resolves the output server-side from the ownership-verified
 * workflow.
 */
export interface BlockPersistGenerationSourceRequest {
  workflowId: string;
  imageIndex: number;
}

/**
 * What the host returns from `PERSIST_GENERATION_SOURCE`
 * (`GENERATION_SOURCE_PERSISTED.result`): the app's own output, saved as a
 * PRIVATE, scanned generation source.
 *
 * `url` / `width` / `height` are a {@link BlockGenerationSourceImageInfo}, so
 * the value (or that subset of it) goes straight into a `sourceImages` entry,
 * or anywhere else a generation source is accepted.
 *
 * - The image is private to the viewer and is NOT on the app's shared grid.
 *   The host shows no confirm.
 * - `imageId` is the persisted `Image` row id.
 * - `ready` says whether the scan finished. The host waits up to about 30 s for
 *   it. `ready: false` means the scan is still running: a generation that uses
 *   the source is refused with the `source-scan-pending` error code until it
 *   finishes, so retry that generation later.
 */
export interface BlockPersistedGenerationSource extends BlockGenerationSourceImageInfo {
  imageId: number;
  ready: boolean;
}

/**
 * One image an `OPEN_IMAGE_UPLOAD { purpose: 'trainingData' }` uploaded — an
 * element of {@link BlockTrainingDataUploadResult.images}. Mirrors the host's
 * `TrainingDataUpload` in civitai/civitai's
 * `src/components/AppBlocks/trainingDataUpload.ts` (civitai/civitai#6461).
 *
 * The image is PRIVATE training data: it is not published, scanned or given an
 * `Image` row, so there is no `imageId`.
 */
export interface BlockTrainingDataImage {
  /**
   * An AIR reference to the uploaded image — pass it as {@link BlockTrainingDatasetItem.air}.
   * Opaque. The host compares keys case-insensitively.
   */
  air: string;
}

/**
 * `IMAGE_UPLOAD_RESULT.selected` for `purpose: 'trainingData'`: every image that
 * uploaded, in one reply. The viewer may finish with fewer than they picked when
 * some failed to upload; a cancel is a reply with NO `selected`.
 */
export interface BlockTrainingDataUploadResult {
  images: BlockTrainingDataImage[];
}

/**
 * Which of the viewer's own image libraries `OPEN_IMAGE_PICKER` (via
 * `useImagePicker`) offers:
 *  - `'posted'` — images the viewer has posted to Civitai.
 *  - `'generated'` — outputs the viewer made with the Civitai generator.
 *
 * The request's `sources` narrows the picker to one of them; omitting it offers
 * both. Images only — neither library offers video through this picker.
 *
 * The request's `publicOnly: true` further narrows `'posted'` to images whose
 * post is published and not `Private` (for a public-facing pick such as an App
 * Store sub-listing card image); it does not change `'generated'`. A host that
 * predates `publicOnly` ignores it.
 */
export type BlockImagePickerSource = 'posted' | 'generated';

/**
 * One image the viewer picked from their own Civitai images
 * (`IMAGE_PICKER_RESULT.selected` / `.selectedImages`, via `useImagePicker`).
 * The host lists and filters the library in its own chrome; the block receives
 * only what the viewer picked.
 *
 * WHAT IS PICKABLE is decided by the host, never by the block:
 *  - `'posted'`: the viewer's own images that are in a published post, fully
 *    scanned, not flagged, and rated. A `Private` post counts as published
 *    here unless the request set `publicOnly: true`, which leaves those out.
 *  - `'generated'`: the viewer's own succeeded generator outputs that carry a
 *    rating the host recognises.
 *  - Either way the image's rating has to be one the VIEWER'S OWN browsing
 *    level on the site allows: the viewer is offered what they can already
 *    browse. An unrated image is never pickable.
 *
 * 🔴 A PICK CAN BE A MATURE IMAGE. `nsfwLevel` is the image's rating and is
 * never 0. The pick was offered to this viewer under this viewer's settings;
 * nothing about it says anyone else may see it. An app that shows a pick to
 * anybody other than the viewer who picked it has to gate that on `nsfwLevel`
 * itself.
 *
 * WHAT `url`, `width` AND `height` ARE differs by library:
 *  - `'posted'`: `url` is a RESIZED RENDITION of the image, not the original
 *    file. `width` / `height` are the size that rendition is requested at, and
 *    the host picks one with both sides within 64–2048 (a small original is
 *    upscaled). The image CDN normally serves exactly that size; it can serve
 *    the original instead while a rendition is still being produced. A posted
 *    image with no rendition in that range (an extreme aspect ratio) is not
 *    pickable.
 *  - `'generated'`: `url` is the generator's own output URL, and `width` /
 *    `height` are the output's own size, which can exceed 2048. 🔴 That URL
 *    may be time-limited: use it promptly and do not store it.
 *
 * AS A GENERATION SOURCE: `url` is Civitai-hosted, so `{ url, width, height }`
 * has the shape of a {@link BlockSourceImage} and passes the generation body's
 * source-image URL check. That is all this type promises. The generation body
 * still applies its own rules, including 64–2048 per side, which a generated
 * pick can exceed.
 */
export interface BlockPickedImageInfo {
  /** Which library the viewer picked it from. */
  source: BlockImagePickerSource;
  /** Civitai-hosted image URL. What it points at differs by `source`; see above. */
  url: string;
  /** Pixel width that goes with `url`; see above for each `source`. */
  width: number;
  /** Pixel height that goes with `url`; see above for each `source`. */
  height: number;
  /**
   * The image's NSFW-level bitmask value (same scale as
   * {@link BlockUploadedImageInfo.nsfwLevel}). Can be a mature level; never 0.
   */
  nsfwLevel: number;
  /**
   * The `Image` row id. Present for `source: 'posted'`; ABSENT for
   * `source: 'generated'` (a generator output that was never posted has no
   * `Image` row).
   */
  imageId?: number;
}

/**
 * What kind of media `OPEN_MEDIA_UPLOAD` (via `useMediaUpload`) uploads. The
 * host decides the file's real type from its MAGIC BYTES, never from a declared
 * MIME type, and accepts per kind:
 *  - `'image'`: PNG, JPEG or WebP;
 *  - `'video'`: MP4 or WebM;
 *  - `'audio'`: MP3, WAV or WebM.
 */
export type BlockMediaKind = 'image' | 'video' | 'audio';

/**
 * One media file the host uploaded for the block as a GENERATION INPUT
 * (`MEDIA_UPLOAD_RESULT.selected`, via `useMediaUpload`).
 *
 * `url` is a PRIVATE generation-input URL: pass it into a workflow step input
 * (an image, video or audio input). It is not a public Civitai image and has no
 * `imageId`. The host refuses data URIs and inline
 * base64 in step inputs, so this is how a block gets media it holds (a picked
 * file, a canvas, a recording) into a step.
 *
 * Per kind:
 *  - `'image'`: the host RESIZES the picture so both sides are within 64–2048
 *    pixels and RE-ENCODES it as JPEG. `mimeType` is always `'image/jpeg'`,
 *    and `sizeBytes`, `width` and `height` describe that JPEG.
 *  - `'video'`: uploaded as sent. `width` / `height` are always set (the host
 *    refuses a file with no video track); `durationMs` is set when the browser
 *    reports a finite duration.
 *  - `'audio'`: uploaded as sent. No `width` / `height`; `durationMs` as for
 *    video. A `MediaRecorder` WebM can report no duration, so do not rely on it.
 */
export interface BlockMediaUploadInfo {
  /** The private generation-input URL. Pass it into a step input. */
  url: string;
  /** The kind that was requested. */
  kind: BlockMediaKind;
  /** The type actually uploaded. Always `'image/jpeg'` for `'image'`. */
  mimeType: string;
  /** Bytes actually uploaded (for `'image'`, the re-encoded JPEG's size). */
  sizeBytes: number;
  /** Pixel width. Always set for `'image'` and `'video'`; absent for `'audio'`. */
  width?: number;
  /** Pixel height. Always set for `'image'` and `'video'`; absent for `'audio'`. */
  height?: number;
  /** Duration in milliseconds, for `'video'` / `'audio'` when known. Never set for `'image'`. */
  durationMs?: number;
  /** As on {@link BlockUploadedGenerationSource}, for a single `'image'` upload. */
  imageId?: number;
  /** As on {@link BlockUploadedGenerationSource}. */
  ready?: boolean;
}

/**
 * One item's answer in a batch media upload (`MEDIA_UPLOAD_BATCH_RESULT.results`,
 * via `useMediaUpload().uploadBatch`). The host answers EXACTLY ONE entry per
 * item, in item order, and `index` is that item's position in the request.
 *
 * Exactly one of `selected` and `error` is set:
 *  - `selected`: the item was uploaded, the same {@link BlockMediaUploadInfo}
 *    `MEDIA_UPLOAD_RESULT.selected` carries;
 *  - `error`: the item was refused (the same per-file strings as a single
 *    bytes upload: too large, wrong type, `mimeType` mismatch, invalid) or its
 *    upload failed (`this image was refused by the upload service`,
 *    `media upload failed — please try again`, …). The other items are not
 *    affected.
 */
export interface BlockMediaUploadBatchItemResult {
  /** The item's position in the request's `items`. */
  index: number;
  /** The uploaded file. Never set beside `error`. */
  selected?: BlockMediaUploadInfo;
  /** Why this item was not uploaded. Never set beside `selected`. */
  error?: string;
}

/**
 * One of the model version's curated preview images, with the standard
 * gen params extracted from its source meta. Block UIs use these to let
 * the user "remix" a known-good prompt without typing it.
 *
 * `null` on a gen-param field means the source image's meta didn't have
 * that value (or it was malformed). The block should treat null as "keep
 * the current value" rather than clearing the field — that way a partial
 * meta doesn't trash a prompt the user already typed.
 *
 * Mirrors `ShowcaseImage` in civitai/civitai's
 * `src/components/AppBlocks/types.ts`. Keep in lockstep.
 */
export interface ShowcaseImage {
  id: number;
  url: string;
  width: number;
  height: number;
  prompt: string | null;
  negativePrompt: string | null;
  cfgScale: number | null;
  steps: number | null;
  seed: number | null;
  sampler: string | null;
  /** Per-resource CLIP layer skip count (SD1/SDXL). Flux ignores it. */
  clipSkip: number | null;
}

/**
 * The shape the host delivers for the three model-page slots
 * (`model.sidebar_top`, `model.below_images`, `model.actions_extra`).
 *
 * Every field here is one the host's `projectBlockInitContext` ALLOWLIST
 * actually forwards — see the note below; the v1 shape of this interface named
 * five more that no longer arrive. (They DID arrive once: before the
 * data-minimisation projection landed, `IframeHost` spread the entire producer
 * context onto the wire, which is what the allowlist was written to stop. So the
 * accurate claim is "not forwarded since the projection", not "never sent".)
 *
 * Narrow to it with {@link isModelSlotContext}:
 *
 *   const { context } = useBlockContext();
 *   if (isModelSlotContext(context)) { context.modelId // number }
 *
 * Mirrors `ModelSlotContext` in civitai/civitai, INTERSECTED WITH that repo's
 * `CONTEXT_ALLOWLIST` (`src/components/AppBlocks/projectBlockInit.ts`). Keep in
 * lockstep — and note the two sides are not the same set: the host's interface
 * describes what a PRODUCER passes to `<BlockSlot>`, this one describes what
 * survives the projection and reaches the iframe.
 */
export interface ModelSlotContext {
  slotId: ModelSlotId;
  modelId: number;
  modelVersionId: number;
  modelName: string;
  modelType: string;
  modelNsfwLevel: number;
  /** Host-page color scheme; lets the iframe match without a flicker. */
  theme?: Theme;
  /**
   * Effective Checkpoint after publisher-default ∪ viewer-override merge.
   * `null` when no checkpoint is configured (publisher hasn't set one AND
   * the bound model isn't a Checkpoint itself) — block should render a
   * "missing checkpoint" state and prompt the user to ask the model owner.
   *
   * The host sets this EXPLICITLY on every model-slot init (never spread from
   * the producer), so on a model slot it is always present — `null` or a value.
   */
  checkpoint?: BlockCheckpointInfo | null;
  /**
   * Top showcase images for the bound model version, ordered by all-time
   * reactions. Capped at 6 by the host. Empty array means the version
   * has no preview images yet. The block uses these to render a "click
   * to remix" carousel that populates the form from the selected image's
   * gen meta.
   */
  showcaseImages?: ShowcaseImage[];
}

/**
 * The shape the host delivers for the PAGE slot (`app.page`) — a per-app page
 * at `<slug>.civit.ai` / `/apps/run/<slug>`.
 *
 * 🔴 This member is NEW in the SDK, not new on the wire. `PageBlockHost` has
 * been sending exactly this object since the page surface shipped; v1's
 * `BlockContext` index signature simply meant page blocks read it untyped. So
 * adding it changes no runtime behaviour on either side — it only stops page
 * authors from guessing.
 *
 * Unlike the model slots, this context is NOT run through
 * `projectBlockInitContext` — `PageBlockHost.buildContext()` builds it directly,
 * which is why `viewerUserId` / `viewerUsername` DO arrive here even though the
 * model-slot allowlist drops them.
 *
 * Mirrors `PageContext` in civitai/civitai's `src/components/AppBlocks/types.ts`.
 */
export interface PageSlotContext {
  slotId: PageSlotId;
  /** Always `'none'` — a page slot is not bound to an entity. */
  entityType?: 'none';
  /** The app's slug (the `<slug>` in `<slug>.civit.ai`). */
  slug: string;
  /**
   * The path segment BELOW the app root, from `router.query.path` — `''` on the
   * app's own index. Lets a page app route internally without owning history.
   */
  subPath: string;
  /**
   * The query string of the host URL below the app route — `''` or starting with
   * `?` (`'?take=3'`). The host strips the query pairs it owns (`from`, `sl`, `src`);
   * every other pair arrives byte-for-byte, uncapped. Lets an app deep-link into its own STATE, not
   * just a route. Absent from a host that predates the field; read it through
   * `useCivitaiLocation()` (blocks-react), which reads absent as `''`.
   */
  search?: string;
  /** The fragment — `''` or starting with `#` (`'#top'`). Same source as `search`. */
  hash?: string;
  /** `null` for an anonymous viewer. */
  viewerUserId: number | null;
  /** Absent/`null` when the viewer has no handle. */
  viewerUsername?: string | null;
  /** Host-page color scheme; lets the iframe match without a flicker. */
  theme?: Theme;
}

/**
 * Narrow a {@link BlockContext} to {@link ModelSlotContext}.
 *
 * A real runtime check, not just a cast: the context arrived over
 * `postMessage`, so its static type is the host's claim about it. Returning
 * `true` here is what lets the block render a useful "wrong slot" state instead
 * of `undefined`-ing its way through a generation body.
 *
 * 🔴 IT CHECKS EVERY FIELD IT ASSERTS, not just `slotId`. A `slotId`-only check
 * is not enough, because {@link UnknownSlotContext} declares `slotId: string` —
 * so a structurally-incomplete known slot (`{ slotId: 'model.sidebar_top' }` and
 * nothing else) is a legal `BlockContext` that COMPILES, passes a `slotId`-only
 * guard, and then hands the block `ctx.modelId` typed `number` and valued
 * `undefined`. The five required fields are asserted individually so the
 * predicate is true exactly when the type it claims is true.
 *
 * No legitimate host payload is rejected by the extra checks. The only
 * production producer of a model slot (civitai/civitai
 * `ModelVersionDetails.tsx`) sets all five unconditionally, and the host's own
 * pinned allowlist test (`__tests__/projectBlockInit.test.ts`) asserts the
 * projected context carries them as an EXACT key set. A payload that somehow
 * lacked one is precisely the case the block must not treat as a model context.
 */
export function isModelSlotContext(ctx: BlockContext): ctx is ModelSlotContext {
  if (
    ctx.slotId !== 'model.sidebar_top' &&
    ctx.slotId !== 'model.below_images' &&
    ctx.slotId !== 'model.actions_extra'
  ) {
    return false;
  }
  const c = ctx as Partial<ModelSlotContext>;
  return (
    typeof c.modelId === 'number' &&
    typeof c.modelVersionId === 'number' &&
    typeof c.modelName === 'string' &&
    typeof c.modelType === 'string' &&
    typeof c.modelNsfwLevel === 'number'
  );
}

/**
 * Narrow a {@link BlockContext} to {@link PageSlotContext}. Same shape and same
 * reasoning as {@link isModelSlotContext}: the three fields `PageSlotContext`
 * declares REQUIRED are checked, not just `slotId`.
 *
 * `subPath` is checked as a string, not a NON-EMPTY one — `''` is the real value
 * on an app's own index (`PageBlockHost.buildContext()`), and rejecting it would
 * make every app's landing route fail to narrow. `viewerUserId` is `number |
 * null`, and `null` is the genuine anonymous value.
 */
export function isPageSlotContext(ctx: BlockContext): ctx is PageSlotContext {
  if (ctx.slotId !== 'app.page') return false;
  const c = ctx as Partial<PageSlotContext>;
  return (
    typeof c.slug === 'string' &&
    typeof c.subPath === 'string' &&
    (typeof c.viewerUserId === 'number' || c.viewerUserId === null)
  );
}

/**
 * Short-lived, block-scoped JWT minted by civitai.com for a single block
 * instance. Carries the scopes the user consented to plus an optional
 * Buzz spend budget the parent enforces on orchestrator calls.
 */
export interface BlockToken {
  raw: string;
  scopes: string[];
  expiresAt: Date;
  buzzBudget?: number;
}

/**
 * Settings the block sees: publisher-controlled (from manifest defaults +
 * any per-deployment overrides) and user-controlled (per-instance prefs).
 */
export interface BlockSettings {
  publisherSettings: Record<string, unknown>;
  userSettings: Record<string, unknown>;
}

/**
 * The signed-in viewer. `null` in `BlockInitPayload.viewer` means anonymous.
 *
 * 🔴 DATA-MINIMISATION IN PROGRESS — never read `id`/`username` to answer "is
 * someone signed in?". Call {@link isSignedIn} instead; it is the one place the
 * gate is spelled, and its doc states the rule in full.
 *
 * `BLOCK_INIT` discloses the viewer's identity to EVERY block unconditionally
 * on load, before any interaction. Almost every block only needs to know
 * *whether* someone is signed in (to choose between a real UI and a
 * sign-in CTA) — and for that, a boolean is sufficient. A block that genuinely
 * needs the identity should call {@link BlockViewer} via `GET_VIEWER` /
 * `useViewer()`, which is scope-gated and auditable PER CALL rather than
 * broadcast to everyone on mount.
 *
 * `id` and `username` are therefore `@deprecated` and will be removed in a
 * later release — but they are still SENT, and this interface is still an
 * OBJECT-OR-NULL on the wire. Both of those are load-bearing: the
 * `isValidBlockInitPayload` guard compiled into every already-deployed block
 * bundle rejects a `viewer` that is not `null` and not an object with a numeric
 * `id`. A rejected `BLOCK_INIT` is re-sent — the host re-posts it every
 * `INIT_RETRY_INTERVAL_MS` (400ms) until the block acks `BLOCK_READY`, ~25 times
 * inside one `BLOCK_READY_TIMEOUT_MS` (10s) window — and each re-post carries
 * the FRESHEST payload, not a byte-identical copy (both hosts re-point
 * `buildInitPayloadRef` on every render). That freshness only ever varies
 * query-resolved VALUES, never whether a required FIELD is present, so a guard
 * rejecting for a missing field rejects every retry too. What happens at the end
 * of the window is per-surface: `IframeHost` (model slot) has no auto-retry and
 * renders `null`; `PageBlockHost` auto-retries the whole handshake twice more.
 * See the `BlockInitPayload.blockId` doc in `messages.ts` for the per-surface
 * detail, and the migration note in the changeset.
 *
 * `status` is OPTIONAL and a coarse surface — `/api/v1/blocks/me` is the
 * authoritative re-check if the block needs to gate on it. The platform omits
 * it from BLOCK_INIT to third-party iframes for privacy (civitai #2521), so
 * blocks must not assume it is present.
 *
 * Mirrors the inline viewer shape in `BlockInitPayload` on the platform
 * side (civitai/civitai `src/components/AppBlocks/types.ts`).
 */
export interface ViewerInfo {
  /**
   * Whether a viewer is signed in. The MINIMAL signal, and the one this
   * contract is migrating TO: it is what replaces `id`/`username` once those
   * are removed. It exists as a field rather than as "non-null means signed in"
   * so that a block reading it keeps compiling, and keeps meaning the same
   * thing, after `id`/`username` go away.
   *
   * 🔴 DO NOT WRITE A GATE ON THIS FIELD — call {@link isSignedIn}. This field
   * is OPTIONAL and unvalidated at the trust boundary; `isSignedIn` answers the
   * same question from the property the boundary does enforce, and its doc
   * carries the three measured reasons.
   *
   * The settled facts about the field itself, and where each is checkable:
   *
   *  - The host stamps it. civitai/civitai `src/components/AppBlocks/
   *    projectBlockInit.ts` exports `withSignedInFlag()`, which returns `null`
   *    for an anonymous viewer and `{ id, username, signedIn: true }` otherwise.
   *    BOTH host surfaces funnel through it — `IframeHost` (the model slot,
   *    which derives its viewer from the slot context) and `PageBlockHost` (the
   *    full-page surface, which receives an already-resolved `viewer` prop) —
   *    so there is no half-covered fleet.
   *  - That repo's own contract test (`__tests__/projectBlockInit.test.ts`) now
   *    pins the BLOCK_INIT viewer key set as exactly
   *    `['id', 'signedIn', 'username']` — plus {@link ViewerInfo.image} when the
   *    token carries `user:read:self` — and asserts the value is literally
   *    `true` rather than a computed boolean.
   *  - It arrived with civitai/civitai#3707 (merged 2026-08-07). Earlier
   *    revisions of this doc first told authors to write `viewer !== null`
   *    (correct at the time — the field was not yet on the wire) and then told
   *    them to write `viewer?.signedIn === true`. Both spellings are now
   *    confined to {@link isSignedIn}, which is the answer to "which one?".
   *
   * OPTIONAL, and it must stay optional: `BlockInitPayload` is also the shape
   * older host code paths and test fixtures construct, so a REQUIRED field here
   * would break them at compile time for no wire benefit. That optionality is
   * also the first reason {@link isSignedIn} does not read it — an omitting host
   * makes `viewer?.signedIn === true` read `false` for a signed-in viewer.
   *
   * A malformed value is not rejected at the trust boundary — see the note on
   * `isValidBlockInitPayload` in `@civitai/blocks-react`: failing the whole init
   * over one advisory flag would cost the block every other field. So this is
   * the one viewer property nothing validates, which is the second reason
   * {@link isSignedIn} gates on presence instead. If a block reads the field
   * directly anyway, compare it to `true` rather than treating it as a boolean.
   */
  signedIn?: true;
  /**
   * @deprecated Init-time identity disclosure. For the viewer id use
   * `useViewer()` (`GET_VIEWER`) in React, or `app.site.get('blocks/me')` from
   * `@civitai/sdk` anywhere else — both are scope-gated and audited per call.
   * Still sent; scheduled for removal once block adoption of `useViewer()` is
   * measured.
   */
  id: number;
  /**
   * @deprecated Init-time identity disclosure. For the username use
   * `useViewer()` (`GET_VIEWER`) in React, or `app.site.get('blocks/me')` from
   * `@civitai/sdk` anywhere else. Still sent; scheduled for removal alongside `id`.
   */
  username: string | null;
  /** @deprecated Not sent by the platform to third-party iframes (civitai #2521). */
  status?: 'active' | 'banned' | 'muted';
  /**
   * The viewer's avatar — see {@link ViewerImage}. Sent only when the block token
   * carries `user:read:self`; ABSENT otherwise, and on a host that predates the
   * field. Computed when the token is minted and not re-sent after a later consent
   * grant: read `useViewer()` / `blocks/me` for a fresh value.
   */
  image?: ViewerImage;
}

/**
 * The viewer's avatar as the platform lets an app see it — the same value on
 * `BLOCK_INIT.viewer.image`, `useViewer()` (`GET_VIEWER`) and
 * `GET /api/v1/blocks/me`. The platform judges it against the block token's
 * maturity ceiling — the one that restricts workflow outputs — and fails closed:
 *
 *  - `{ url, nsfwLevel }` — a ready-to-render CDN image url and the avatar's
 *    rating (the same vocabulary as a workflow output's `nsfwLevel`:
 *    {@link KnownBlockWorkflowOutputRating}, open-ended).
 *  - `{ restricted: true }` — the viewer HAS an avatar this app may not show:
 *    rated above what this app may show this viewer (e.g. an X avatar in an SFW
 *    app), or not rated (still being scanned, or never). No url, and no reason —
 *    which of the two it is would disclose the avatar's rating.
 *  - `null` — the viewer has no avatar to show.
 *
 * Mirrors civitai/civitai's `BlockInitViewerImage`
 * (`src/components/AppBlocks/types.ts`) and `projectBlockViewerImage`
 * (`src/server/services/blocks/block-viewer-image.ts`).
 */
export type ViewerImage =
  // Open-ended like a workflow output's rating: a rating this SDK does not know
  // still arrives (compare against the known ones, never assume the set is closed).
  | { url: string; nsfwLevel: KnownBlockWorkflowOutputRating | (string & {}) }
  | { restricted: true }
  | null;

/**
 * THE sign-in gate. Pass `useBlockContext().viewer` (or a `BlockInitPayload`'s
 * `viewer`) and render the signed-in branch when it returns `true`.
 *
 * ```ts
 * import { isSignedIn } from '@civitai/app-sdk/blocks';
 * // …
 * return <p>{isSignedIn(viewer) ? 'signed in' : 'anonymous'}</p>;
 * ```
 *
 * It exists so that "is someone signed in?" is spelled ONCE, here, instead of
 * being open-coded in every block, every doc snippet and every `tiged`-copied
 * starter. If the wire contract ever changes, this body is the only thing that
 * has to change with it.
 *
 * 🔴 IT DOES NOT READ {@link ViewerInfo.signedIn}, AND THAT IS THE POINT.
 * `viewer?.signedIn === true` looks like the more precise gate; it is the more
 * FRAGILE one, for three reasons that are checkable rather than stylistic:
 *
 *  1. `signedIn` is OPTIONAL (`signedIn?: true`) and must stay optional — a
 *     host that predates it omits the field entirely. `viewer?.signedIn === true`
 *     then reads `false` for a viewer who is genuinely signed in. Presence does
 *     not have that failure mode: `viewer: null` is the ONLY anonymous value on
 *     the wire, from every host version.
 *  2. PRESENCE IS WHAT THE TRUST BOUNDARY ACTUALLY ENFORCES. `@civitai/blocks-
 *     react`'s `isValidBlockInitPayload` pins `viewer` as object-or-null (that
 *     shape is a compatibility floor compiled into every already-deployed block
 *     bundle) and — in the same guard, deliberately — does NOT reject a
 *     malformed `signedIn`, because failing the whole init over one advisory
 *     flag would cost the block its token, context and settings too. So a gate
 *     on `signedIn` is a gate on the one viewer property nothing validates,
 *     while a gate on presence is a gate on the one property everything does.
 *  3. THE NAMED FUTURE HAZARD LANDS ON `signedIn`, NOT ON PRESENCE. That same
 *     guard's comment names the case it refuses to brick for: a host writing
 *     `signedIn: !!user`. Under it, `viewer?.signedIn === true` shows a sign-in
 *     CTA to someone already signed in; presence still answers correctly.
 *
 * The stated reason to prefer `signedIn` — that it outlives the `@deprecated`
 * `id`/`username` — is delivered here in full: this predicate reads NEITHER
 * field, so nothing a block writes through it has to change when they are
 * removed. That was always the real requirement; reading `signedIn` was one way
 * to meet it, and the weaker one.
 *
 * `signedIn` remains on `ViewerInfo` and is still sent — it is the explicit,
 * self-describing wire signal, and it is what this function would switch to if
 * presence ever stopped meaning sign-in. Today it is redundant with presence by
 * construction: the host's `withSignedInFlag()` returns `null` for an anonymous
 * viewer and stamps the literal `true` on every present one, so there is no
 * value of the pair that the two spellings disagree about.
 *
 * Accepts `undefined` as well as `null` so it is safe on a pre-`BLOCK_INIT`
 * snapshot and on a hand-built payload whose `viewer` key is simply absent.
 */
export function isSignedIn(viewer: ViewerInfo | null | undefined): boolean {
  return viewer !== null && viewer !== undefined;
}

/**
 * Host-page color scheme. v2 will add a sibling `themeCssVars` field on
 * `BlockInitPayload` for design-token sharing; v1 ships the string only.
 */
export type Theme = 'light' | 'dark';

// ============================================================
// Workflow surface
// ============================================================

export type WorkflowStatus =
  | 'idle'
  | 'estimating'
  | 'confirming'
  | 'submitting'
  | 'polling'
  | 'done'
  | 'error';

/**
 * The Buzz currency pools a Civitai App may spend from / read a balance for.
 *
 * DELIBERATELY narrow — the domain-clamped set the Civitai Apps host honors:
 * `blue` (free/earned), `green` (creator-compensation pool), and `yellow`
 * (purchased). It intentionally omits the platform-internal pools (`red`,
 * `purple`, …) that appear in the broader `@civitai/app-sdk/oauth`
 * `BuzzAccountType` — a block can neither prefer nor read those. Keep this in
 * lockstep with civitai/civitai's block submit-body schema clamp.
 */
export type BuzzAccountType = 'blue' | 'green' | 'yellow';

/**
 * Generation parameters a block can override. All optional — the host fills
 * sensible defaults (the family's default sampler, steps=25, dimensions from the
 * base-model family) when omitted, so the simplest block can submit
 * `{ kind: 'textToImage', modelId, modelVersionId, params: { prompt } }`.
 *
 * Bounds mirror civitai/civitai's `blockWorkflowBodySchema` zod gate; over-
 * limit values are rejected server-side before reaching the orchestrator.
 */
export interface BlockTextToImageParams {
  prompt: string;
  negativePrompt?: string;
  /** Range 1–30. */
  cfgScale?: number;
  /**
   * Sampler name. Valid names depend on the model family: read them with
   * `fetchGenerationSamplers` from `@civitai/app-sdk/blocks`. A name the family
   * does not offer is replaced by the family's default, with no error. Omitted,
   * the host uses the family's default, and sends none for a family with no
   * sampler control.
   */
  sampler?: string;
  /** Range 1–50. */
  steps?: number;
  /** `null` lets the orchestrator pick. */
  seed?: number | null;
  /** Range 64–2048. Defaults to 1024 for SDXL/Flux, 512 for SD1/SD2. */
  width?: number;
  /** Range 64–2048. Same defaults as width. */
  height?: number;
  /** Per-resource CLIP layer skip count (SD1/SDXL). Range 0–12. Flux ignores it. */
  clipSkip?: number;
  /** Range 1–4. Defaults to 1. */
  quantity?: number;
}

/**
 * The text-to-image member of the {@link WorkflowBody} discriminated union
 * (`kind: 'textToImage'`). This is the original, single-member shape — kept
 * byte-identical for backward compatibility. An existing
 * `{ kind: 'textToImage', modelId, modelVersionId, params }` body must
 * continue to satisfy {@link WorkflowBody} unchanged.
 *
 * Both `modelId` and `modelVersionId` are required even though they're
 * conceptually redundant — the host validates that `modelId` matches the
 * JWT's `ctx.modelId` (context binding) AND that the version belongs to
 * that model (DB lookup). The block always has both values from
 * `useBlockContext().context as ModelSlotContext`.
 */
export type WorkflowBodyTextToImage = {
  kind: 'textToImage';
  modelId: number;
  modelVersionId: number;
  /**
   * Optional additional generation resources (LoRAs) layered on top of the
   * checkpoint (`modelVersionId`). Mirrors civitai's `blockWorkflowBodySchema`:
   *  - max 5 entries
   *  - each: { modelVersionId: positive int, strength?: number in [-1, 2], default 1 }
   *  - the server is LoRA-only for additional resources (non-LoRA versions are
   *    rejected) and enforces base-model-family compatibility with the checkpoint
   *    + per-resource entitlement (early-access/Private) before any Buzz spend.
   * Omit for a checkpoint-only generation (backward compatible).
   */
  additionalResources?: Array<{ modelVersionId: number; strength?: number }>;
  /**
   * Optional img2img init/source image (App Blocks IMAGE bridge). When present,
   * the block bridge emits an img2img graph workflow instead of `txt2img`; omit
   * for a plain text-to-image generation (backward compatible). Constraints
   * (all SERVER-ENFORCED — mirrors civitai's `blockTextToImageBodySchema`):
   *  - `url` must be a Civitai-hosted https image (an uploaded image from
   *    {@link BlockUploadedImageInfo.url} qualifies) — never an arbitrary remote URL.
   *  - The checkpoint's ecosystem must support an img2img variant — SD-family →
   *    `img2img`, edit-capable (OpenAI / Qwen / Flux Kontext / …) →
   *    `img2img:edit`. An ecosystem supporting NEITHER is rejected fail-closed.
   *  - PAGE apps only — the server rejects source images on a model-bound token.
   *
   * @deprecated Send {@link WorkflowBodyTextToImage.sourceImages} instead — a
   * 1-element `sourceImages` array produces a byte-identical generation (the
   * server normalizes this singular field into a 1-element array and everything
   * downstream sees only arrays). This alias keeps working INDEFINITELY — every
   * deployed block and the published developer docs ship it — so nothing breaks
   * by leaving it; it just cannot express more than one image. Sending BOTH
   * fields is rejected as ambiguous.
   */
  sourceImage?: BlockSourceImage;
  /**
   * Optional img2img/edit source images — multi-image conditioning (App Blocks
   * IMAGE bridge). The current field; supersedes the deprecated singular
   * {@link WorkflowBodyTextToImage.sourceImage}. Omit BOTH for a plain
   * text-to-image generation (backward compatible).
   *
   * Constraints (all SERVER-ENFORCED — mirrors civitai's
   * `blockTextToImageBodySchema.sourceImages`, which is
   * `z.array(blockSourceImageSchema).min(1).max(BLOCK_SOURCE_IMAGES_WIRE_MAX)`):
   *  - **Every element is validated individually** — each `url` must be a
   *    Civitai-hosted **https** image (an image from
   *    {@link BlockUploadedImageInfo.url}, or a
   *    {@link BlockGenerationSourceImageInfo} from a `'generationSource'`
   *    upload, qualifies) and each `width`/`height` must be within 64–2048.
   *    A bad element ANYWHERE rejects the whole body — there is no
   *    "first element only" path.
   *  - **The maximum count is PER-ECOSYSTEM, not a constant.** It is derived
   *    from the checkpoint's own generation-graph `images` node, so it tracks
   *    what the ecosystem actually supports: SD-family / Flux.1 Kontext / Boogu
   *    / MAI **1**; Qwen / Qwen2 / MageFlow **3**; Reve / HiDream-O1 **4**;
   *    WanImage **5**; Flux.2 / Flux.2 Klein / OpenAI / NanoBanana / Seedream /
   *    Grok **7**. Exceeding the checkpoint's cap is REJECTED (never silently
   *    truncated), and the error names both the count sent and the ecosystem's
   *    limit. A flat wire bound of 10 additionally rejects an oversized array
   *    before the body is parsed — it is NOT the product cap.
   *  - **An empty array is REJECTED** (`.min(1)`); it is NOT treated as "no
   *    source image". Omit the field entirely for text-to-image.
   *  - **PAGE apps only** — the server rejects source images on a model-bound
   *    token, for this array form as well as the singular one.
   *  - Sending **both** `sourceImage` and `sourceImages` is REJECTED as
   *    ambiguous rather than resolved to a winner. TypeScript cannot express
   *    that mutual exclusion here (both are independently optional on this
   *    member), so it surfaces as a server-side validation error — send exactly
   *    one.
   *  - Element ORDER is preserved into the graph's `images` input.
   *
   * 🔴 Requires a host running civitai/civitai#3518 or later. The text-to-image
   * body schema is NOT `.strict()`, so a host predating #3518 does not error on
   * this field — it SILENTLY STRIPS it and runs (and bills) a plain
   * text-to-image generation with no image conditioning at all. There is no
   * client-side way to detect that, so until #3518 is deployed everywhere you
   * target, send the singular `sourceImage` (which works on both).
   */
  sourceImages?: BlockSourceImage[];
  /**
   * Optional shared-storage key of the published content this generation runs on
   * behalf of. The server resolves it to the content's author for attribution
   * (see the G5 civitai PR). Opaque string — the block passes back the `key` of
   * the shared entry the generation runs against; omit when not applicable.
   */
  sharedContentKey?: string;
  /**
   * Optional preferred Buzz pool to fund this generation from — a *preference*,
   * not a guarantee. The host clamps it server-side to what the viewer actually
   * holds and to the domain-allowed pools (a `blockWorkflowBodySchema` field on
   * civitai/civitai; preferred-first, then falls back). Omit for today's default
   * host-chosen funding order (backward compatible). Whichever pool ended up the
   * primary funder is echoed back on {@link BlockWorkflowSnapshot.spentAccountType}.
   */
  accountType?: BuzzAccountType;
  params: BlockTextToImageParams;
};

/**
 * The RECIPE arm of {@link WorkflowBodyCustomComfy} — runs a
 * **server-registered, code-reviewed ComfyUI recipe** end-to-end. The block
 * sends only a registered `recipe` id plus a small, per-recipe-validated
 * `params` object; the civitai server owns the entire graph (built by object
 * construction, so the prompt is a leaf value that cannot perturb graph
 * topology).
 *
 * This is the DEFAULT arm. `mode` is optional here and a body that omits it
 * lands on this arm, so every body written before the inline arm existed is
 * unchanged and keeps working byte-for-byte.
 *
 * Trust / safety model (all SERVER-ENFORCED — mirrors civitai's
 * `blockCustomComfyBodySchema`):
 *  - `recipe` is a **registered recipe id** resolved against a code-reviewed,
 *    in-repo recipe registry. An unknown id is **rejected server-side, fail-
 *    closed** (the schema enum is derived from the registry keys).
 *  - `params` are **bounded and validated per-recipe** by the server's
 *    `.strict()` Zod param schema (extra fields rejected); each recipe pins
 *    its own resources (checkpoint/LoRA/diffusion AIRs) — the block cannot
 *    supply them.
 *
 * Billing is **post-paid** (the underlying orchestrator `customComfy` step
 * bills measured GPU runtime at a fixed rate, so there is NO exact pre-price):
 *  - `estimate` returns a per-recipe **display estimate**, not a firm quote —
 *    surface it as an estimate; the actual cost is known only on terminal.
 *  - Each recipe declares a hard per-job `maxBuzz` ceiling backed by an
 *    aggressive step `timeout`; the orchestrator physically caps the job at
 *    that ceiling server-side (worst-case Buzz = the timeout in seconds), and
 *    the host gates `maxBuzz <= token.buzzBudget` before submit. A single job
 *    therefore cannot exceed the recipe's declared ceiling no matter what.
 */
export type WorkflowBodyCustomComfyRecipe = {
  kind: 'customComfy';
  /**
   * The arm discriminator, OPTIONAL on this arm. Omit it (the normal case) or
   * set it to `'recipe'`; both land here. It exists so the inline arm can be
   * selected explicitly with `mode: 'inline'`.
   *
   * 🔴 The host's schema declares this `z.literal('recipe').optional()` — NOT
   * `.default('recipe')` — precisely so a body with no `mode` key still parses
   * as a recipe. Do not "helpfully" send `mode: undefined` as a spread from an
   * optional variable if you can avoid it; it parses fine today, but omitting
   * the key entirely is the shape every deployed block sends.
   */
  mode?: 'recipe';
  /**
   * A **registered recipe id** (e.g. `'seamless-pano-360'`). Resolved server-
   * side against the code-reviewed recipe registry; an unknown id is rejected
   * fail-closed. The recipe fixes the graph, the resource allowlist, the
   * checkpoint policy, and the `maxBuzz`/`timeout` budget ceiling — none of
   * which the block can influence beyond selecting the recipe + `params`.
   */
  recipe: string;
  /**
   * Bounded, per-recipe-validated parameters. Only the fields a recipe's
   * `.strict()` Zod schema accepts are honored; extra fields are rejected
   * server-side. The common shape:
   *  - `prompt` — the generation prompt (a leaf string; injected into the
   *    server-built graph by object construction, never string-templated).
   *  - `seed` — optional; `null`/omitted lets the orchestrator pick.
   *  - `engine` — optional recipe engine-variant selector (e.g. a DiT engine);
   *    the recipe defaults it when omitted.
   *  - `accountType` — optional preferred Buzz pool (a preference, clamped
   *    server-side to pools the viewer actually holds; see {@link BuzzAccountType}).
   */
  params: {
    prompt: string;
    seed?: number | null;
    engine?: string;
    accountType?: BuzzAccountType;
  };
};

/**
 * The most nodes an inline `customComfy` graph may carry. Mirrors civitai's
 * `INLINE_GRAPH_NODES_MAX` (`src/server/schema/blocks/workflow.schema.ts`); the
 * host refuses a larger graph before any spend.
 */
export const BLOCK_INLINE_COMFY_MAX_NODES = 300;

/**
 * The largest an inline `customComfy` graph may be, as `JSON.stringify(workflow)
 * .length`. Mirrors civitai's `INLINE_GRAPH_BYTES_MAX` (256 KiB, same file). The
 * host counts UTF-16 code units (its `jsonLengthWithin` default), which equals
 * bytes for an ASCII graph. Calling the REST routes
 * `POST /api/v1/blocks/workflows/estimate` / `submit` directly with a block
 * token also caps the WHOLE request body at 256 KiB, so on that path the real
 * room for the graph is a little less than this. A page app using the hooks
 * goes through the host bridge, which has no such 256 KiB request cap.
 */
export const BLOCK_INLINE_COMFY_MAX_GRAPH_BYTES = 262144;

/**
 * One node of a ComfyUI `/prompt` graph, as it travels on the wire.
 *
 * Mirrors the host's `inlineComfyNodeSchema`, which is `.strict()` with exactly
 * these two fields — so a node carrying anything else (a `_meta` key from a
 * ComfyUI export, for instance) is REJECTED at the wire, not dropped. Strip
 * extras before submitting.
 *
 * `inputs` values are whatever ComfyUI accepts: literals, or a
 * `[nodeId, outputIndex]` pair wiring this input to another node's output.
 */
export type InlineComfyNode = {
  /** The ComfyUI node class, e.g. `'KSampler'`, `'CLIPTextEncode'`. */
  class_type: string;
  /** The node's inputs, keyed by input name. */
  inputs: Record<string, unknown>;
};

/**
 * The INLINE-GRAPH arm of {@link WorkflowBodyCustomComfy} (`kind:
 * 'customComfy'`, `mode: 'inline'`) — the block ships **the ComfyUI graph
 * itself**, so it can run a workflow the server's recipe registry does not
 * contain.
 *
 * 🔴 THIS IS LIVE IN PRODUCTION. An earlier revision of this doc comment
 * asserted that "there is no way for a block to run an arbitrary/unreviewed
 * graph". That is FALSE and was removed: it predates the inline arm and cost a
 * developer a dogfooding session, who trusted it over a working feature.
 *
 * 🔴 IT IS NOT "APP DEVELOPERS ONLY", AND THAT CLAIM USED TO BE HERE. This
 * block read "**App developers only** — the host runs
 * `assertViewerIsAppDeveloper` on every `customComfy` estimate AND submit. A
 * non-developer viewer of your published block cannot submit one." Both
 * sentences are FALSE: NEITHER `customComfy` arm runs any app-developer check,
 * on the estimate or on the submit. The host's own schema module records the
 * same retraction. Do not reintroduce it, in any wording — it is a SECURITY
 * claim, and believing it is what makes an author ship an inline graph they
 * would not ship to every viewer. An ordinary viewer of your published block
 * CAN reach this arm once the refusals below pass.
 *
 * WHO CAN USE IT — stated as the refusals the host actually runs, before either
 * arm's body is inspected. Each is a path your block has to handle:
 *  - **Page tokens only** — a model-bound token is rejected.
 *  - The token must carry the **`ai:write:budgeted`** consent scope.
 *  - The viewer must be **signed in** — a token whose subject does not resolve
 *    is refused.
 *  - The viewer must be **enabled for Apps** (the runtime kill-switch, evaluated
 *    on the token's subject; this is a closed beta).
 *  - On **submit** only: the token must carry a **positive per-call Buzz
 *    budget**. That budget is minted from YOUR OWN manifest
 *    (`page.buzzBudgetPerGen`) — it is not a property of the viewer.
 * A registered recipe is how you get a reviewed graph you do not have to ship in
 * the body. It is not a way onto a surface the inline arm cannot reach.
 *
 * WHAT REPLACED CODE REVIEW. A recipe is reviewed in-repo, and that review was
 * the trust root. An inline graph has none, so the host substitutes three
 * mechanical, fail-closed gates that all run BEFORE any spend or orchestrator
 * call (a rejection therefore costs nothing):
 *  1. **AIR containment.** Every AIR URN appearing anywhere in the graph —
 *     including as an object KEY — must also appear in {@link resources}. The
 *     match is whole-string (trimmed, case-insensitive), so an AIR embedded in
 *     a longer string does not count as declared and the body is rejected.
 *  2. **Entitlement**, over the declared `resources`. Stricter than the onsite
 *     generator: early-access `hasAccess` and Private/epoch subscription are
 *     both folded in, an unresolvable version id is a hard `FORBIDDEN`, and a
 *     resource the site would silently SUBSTITUTE with a sibling version is
 *     REJECTED instead — your graph names one specific AIR and nothing rewrites
 *     it.
 *  3. **Moderation sweep.** The audit reads the declared `prompt` AND every
 *     distinct string leaf in the graph, because a real graph carries its
 *     prompts inside `CLIPTextEncode` nodes. A clean declared `prompt` cannot
 *     launder a graph prompt.
 *
 * @example A minimal inline body.
 * ```ts
 * const body: WorkflowBody = {
 *   kind: 'customComfy',
 *   mode: 'inline',
 *   resources: ['urn:air:sdxl:checkpoint:civitai:101055@128078'],
 *   workflow: {
 *     '1': {
 *       class_type: 'CheckpointLoaderSimple',
 *       inputs: { ckpt_name: 'urn:air:sdxl:checkpoint:civitai:101055@128078' },
 *     },
 *     '2': {
 *       class_type: 'CLIPTextEncode',
 *       inputs: { text: 'a mountain at dawn', clip: ['1', 1] },
 *     },
 *     // …sampler, VAE decode, SaveImage…
 *   },
 *   prompt: 'a mountain at dawn',
 *   maxBuzz: 60,
 * };
 * ```
 */
export type WorkflowBodyCustomComfyInline = {
  kind: 'customComfy';
  /**
   * The arm discriminator. REQUIRED and exactly `'inline'` — omitting it does
   * not "default to inline because a `workflow` is present"; it routes the body
   * to the recipe arm, which then rejects it for a missing `recipe`.
   */
  mode: 'inline';
  /**
   * The ComfyUI `/prompt` graph, keyed by node id (the same object shape
   * ComfyUI's "Save (API Format)" export produces).
   *
   * Server-enforced bounds — all three REJECT, none truncates:
   *  - at least **1** node, at most **300**;
   *  - the serialized graph must be at most **262144 bytes** (256 KB);
   *  - nesting at most **128** levels deep (the gate walks the graph, and a
   *    graph it cannot finish walking is one it cannot prove safe).
   */
  workflow: Record<string, InlineComfyNode>;
  /**
   * The DECLARED DOWNLOAD MANIFEST: every resource the graph needs, as an AIR
   * URN. This is the array the entitlement gate runs over, and gate 1 above is
   * what makes gating it sufficient.
   *
   * 🔴 **Declaring is not optional and it is not inferred.** Every AIR your
   * graph names must ALSO be listed here or the submit is rejected — and
   * anything the graph references that is missing from this list would fail at
   * load time inside ComfyUI anyway. At most **24** entries, each at most 512
   * characters.
   *
   * A `civitai`-sourced AIR MUST carry a model VERSION id
   * (`urn:air:<ecosystem>:<type>:civitai:<modelId>@<versionId>`) — without one
   * there is no version to check entitlement against and the body is rejected.
   * The AIR grammar is read strictly here: all of
   * `urn:air:<ecosystem>:<type>:<source>:<id>[@<version>]` is required, unlike
   * the lenient parser used elsewhere.
   *
   * The permitted AIR `type`s are model WEIGHTS — `checkpoint`,
   * `diffusion_model`, `unet`, `lora`, `lycoris`, `dora`, `embedding`,
   * `hypernet`, `controlnet`, `vae`, `upscaler`, `clip`, `clipvision`,
   * `text_encoders`, `motion` and a few siblings. An `oci:image` container AIR
   * is NOT permitted. Anything the allowlist does not name is rejected rather
   * than passed through.
   *
   * Duplicate entries are rejected, not deduped.
   */
  resources: string[];
  /**
   * The prompt to surface and to audit alongside the graph sweep. Optional
   * (defaults to `''` server-side) and at most 1500 characters.
   *
   * It is NOT the moderation surface on its own — the graph's own strings are
   * swept too — and it is NOT what generates: the text that generates is
   * whatever your `CLIPTextEncode` node carries. Set it to the same text so
   * what you show the user matches what ran.
   */
  prompt?: string;
  /** Optional declared negative prompt, at most 1500 characters. Same posture as {@link prompt}. */
  negativePrompt?: string;
  /**
   * The per-job Buzz ceiling. Required, an integer in **1…250**.
   *
   * 🔴 **IT IS ALSO THE STEP TIMEOUT, IN SECONDS.** The host stamps
   * `stepTimeoutSeconds = maxBuzz` — there is only one number, which is exactly
   * what makes the ceiling physically enforceable rather than merely asserted.
   * So `maxBuzz: 10` does not buy a cheap generation; it buys a job that is
   * KILLED after 10 seconds and comes back `expired`. Size it to the wall-clock
   * time your graph actually needs, not to what you hope to pay.
   *
   * You are billed the REAL cost. Billing is post-paid against measured GPU
   * seconds and settles to actual, refunding the unused remainder of the
   * ceiling — so a generous `maxBuzz` costs nothing extra when the job finishes
   * early. The only thing a low value guarantees is a timeout.
   *
   * `estimate` on an inline body echoes this number back as `cost.total`. That
   * is an upper bound, not a price — surface it as "up to N Buzz". There is no
   * honest per-graph estimate: the orchestrator forwards the graph opaquely and
   * cannot price it.
   *
   * The host additionally requires `maxBuzz <= token.buzzBudget` before submit;
   * over-budget comes back as a `failed` snapshot naming both numbers.
   */
  maxBuzz: number;
};

/**
 * The `customComfy` member of the {@link WorkflowBody} discriminated union
 * (`kind: 'customComfy'`) — itself a discriminated union on `mode`, mirroring
 * the host's `blockCustomComfyMemberSchema`:
 *
 *  - {@link WorkflowBodyCustomComfyRecipe} (`mode` omitted, or `'recipe'`) —
 *    names a server-registered, code-reviewed recipe. The default.
 *  - {@link WorkflowBodyCustomComfyInline} (`mode: 'inline'`) — ships the
 *    ComfyUI graph itself. Page-tokens-only, and fenced by three server-side
 *    gates instead of code review. 🔴 NOT developer-only — this line said it was,
 *    and no `customComfy` arm runs an app-developer check. See that type's own
 *    doc comment for the refusals that DO run.
 *
 * Both arms are `.strict()` server-side, so a body naming BOTH `recipe` and
 * `workflow` is rejected by both rather than resolved to a winner. Narrow on
 * `body.mode === 'inline'` — NOT on the presence of a `mode` key, and not on
 * the presence of a `workflow` key.
 */
export type WorkflowBodyCustomComfy =
  | WorkflowBodyCustomComfyRecipe
  | WorkflowBodyCustomComfyInline;

/**
 * The REGISTRY ARM of the `kind: 'step'` member — a **registered orchestrator
 * step**, submitted through the host's step registry, the uniform bridge for
 * step types that are not full generation recipes (image conversion, chat
 * completion, captioning, …).
 *
 * 🔴 `kind: 'step'` HAS TWO ARMS, discriminated by whether `step` is present.
 * This one names a REGISTERED id and the host translates it; the other is
 * {@link WorkflowBodyPassThroughStep}, which omits `step`, names an orchestrator
 * `$type` directly and has the host forward `input` unmodified. The trust model
 * below describes THIS arm only — the pass-through arm deliberately drops four
 * of these controls, and its own doc comment enumerates which.
 *
 * Mirrors the host's `blockStepBodySchema` element-for-element. That schema is
 * `.strict()` with exactly these three fields, so anything else on this object
 * is REJECTED server-side rather than dropped.
 *
 * Trust / safety model (all SERVER-ENFORCED, same posture as
 * {@link WorkflowBodyCustomComfy}):
 *  - `step` is a **registered step id** resolved against a code-reviewed,
 *    non-DB-editable registry. THIS ARM's wire enum is DERIVED from the registry
 *    keys, so an unregistered id is rejected **fail-closed at the schema**,
 *    before any translator, any spend reservation, or any orchestrator call.
 *    🔴 That is a statement about the REGISTRY ARM, not about `kind: 'step'` as
 *    a whole: a body that omits `step` lands on
 *    {@link WorkflowBodyPassThroughStep} instead, where an id the registry has
 *    never heard of is exactly the supported case.
 *  - `params` are **bounded and validated per-step** by that step's own
 *    `.strict()` Zod schema. They are deliberately opaque on the wire (the host
 *    keeps the transport step-agnostic), so this field is `Record<string,
 *    unknown>` here and the host's per-step schema is the authority for what a
 *    given step accepts. An unknown param is a `BAD_REQUEST`, never a silent
 *    drop.
 *  - Each entry declares its own billing mode and moderation posture in that
 *    registry; a step that produces free text has its output scanned before it
 *    can reach the block.
 *
 * Registered ids at the time of writing: `'convert-image'` (fixed-price image
 * format conversion + resize) and `'chat-completion'` (fixed-price LLM chat
 * completion over a server-pinned model allowlist). The set grows additively —
 * `step` is typed `string` rather than a literal union on purpose, because the
 * registry lives on the host and a pinned union here would go stale against any
 * host deploy that adds one.
 */
export type WorkflowBodyStep = {
  kind: 'step';
  /**
   * A **registered step id** (e.g. `'chat-completion'`). Resolved server-side
   * against the code-reviewed step registry; on THIS arm an unregistered id is
   * rejected fail-closed at the wire schema.
   *
   * Its presence is also the ARM DISCRIMINATOR. Omit it and the body is read as
   * a {@link WorkflowBodyPassThroughStep} instead, where an unregistered id is
   * not rejected because there is no registry lookup at all.
   */
  step: string;
  /**
   * Bounded, per-step-validated parameters. Only the fields that step's
   * `.strict()` schema accepts are honored; anything else is rejected.
   *
   * For `'chat-completion'` the accepted shape is
   * `{ model: string; messages: Array<{ role: 'system' | 'user' | 'assistant';
   * content: string }>; maxTokens: number; temperature?: number }`, where
   * `model` must be one of the host's allowlisted models and `maxTokens` is
   * REQUIRED and bounded. Documented rather than typed here: the host's schema
   * is the single source of truth, and a hand-mirrored param type in this
   * package would drift against it silently.
   */
  params: Record<string, unknown>;
  /**
   * Optional Buzz pool to try FIRST for this job. The host puts it at the front of
   * the pools this app may spend and keeps the others as fallback, so a job the
   * picked pool cannot cover alone still runs (an SFW app may spend `blue` and
   * `green`; a mature app `blue` and `yellow`). Omit it for the host's default
   * order, blue first.
   *
   * A pick outside the app's allowed pools is REFUSED, with an error naming the
   * pool, on the estimate and the submit alike, before anything is priced or
   * reserved. Estimate with the same pick you submit with: the estimate prices
   * that order.
   *
   * 🔴 It does NOT guarantee an unrestricted output. When the picked pool runs
   * out the fallback pays, and a fallback to `blue` can still leave a mature
   * output restricted.
   *
   * Top-level, NOT inside `params` — a pool is not a step parameter, and the
   * step's own `.strict()` param schema would refuse it there. A host predating
   * this field refuses it as an unknown key.
   */
  accountType?: BuzzAccountType;
};

/**
 * The PASS-THROUGH ARM of the `kind: 'step'` member — the block names an
 * ORCHESTRATOR `$type` directly and the host forwards `input` **unmodified**.
 * No registry entry, no server-side translator, no per-step param schema.
 *
 * Mirrors the host's `blockPassThroughStepBodySchema`. That schema is
 * `.strict()` with exactly these fields, so anything else on this object is
 * REJECTED server-side rather than dropped.
 *
 * 🔴 **`step` IS THE ARM DISCRIMINATOR AND IT MUST BE ABSENT.** Send
 * `{ kind: 'step', $type, input, maxBuzz }` with no `step` key at all. It is
 * typed `step?: undefined` here so that omitting it satisfies the type while
 * setting it to anything is a compile error — the host's discriminated union
 * uses `z.undefined()` for the same job, and a body carrying both `step` and
 * `$type` is rejected by BOTH arms (each is `.strict()`) rather than resolved to
 * a winner.
 *
 * WHAT THIS ARM GIVES UP relative to {@link WorkflowBodyStep}. Four of the
 * registry's controls are deliberately absent, by operator decision — this is
 * documented so it reads as a decision rather than an oversight:
 *  1. **No per-step `.strict()` param schema.** `input` is opaque; the
 *     orchestrator's own per-`$type` validation is the only shape gate, and it
 *     runs AFTER the spend reservation rather than at the wire.
 *  2. **No moderation posture and no prompt audit.** Nothing audits `input`.
 *     Moderation moved to the PUBLISH boundary — nothing a block generates is
 *     public until published, and that path is moderated.
 *  3. **No resource policy / `urn:air:` scan.** AIR resources are ALLOWED here.
 *     Spend, not entitlement, is the binding control.
 *  4. **No `billingMode` and no load-time price invariant.** {@link maxBuzz}
 *     and a per-request orchestrator `whatif` quote replace them — see
 *     `maxBuzz` below for how the two combine.
 *
 * WHAT STILL BOUNDS IT, all server-side:
 *  - A **denylist** of platform-internal `$type`s (scanners, moderation
 *    classifiers, hashing/model-ingestion, web egress) is refused by the host
 *    router before any spend reservation or orchestrator call. It is a DENYLIST,
 *    not an allowlist: a `$type` the host has never heard of is allowed through
 *    by construction, which is the point of this arm. `training` and
 *    `imageResourceTraining` are deliberately NOT on it (a host operator
 *    decision): both may be submitted here, on the same terms as every other
 *    `$type`. If the orchestrator quotes the run, the host reserves the quote
 *    (or `maxBuzz`, if larger), gated by the token's per-call budget, and
 *    stamps no timeout; if it does
 *    not, `maxBuzz` is both the reservation and the timeout — see `maxBuzz`
 *    below. Whether a given training input is quoted, and at what price, is
 *    the orchestrator's answer, not this package's: read it from `estimate`.
 *    A host that supports it reports the trained epochs on
 *    {@link BlockWorkflowSnapshot.trainedEpochs} without exposing the
 *    checkpoint itself.
 *  - `$type` is bounded to **1…64 characters** and `input` to **262144 bytes**
 *    (256 KB) serialized. Both REJECT; neither truncates.
 *  - **`repeat` is refused on this arm**, outright: a `repeat` may only
 *    iterate an array in a body's own `arguments`, and this arm has none. Use
 *    a `kind: 'workflow'` body ({@link WorkflowBodyWorkflow}) to repeat a step.
 *  - `maxBuzz` is NOT a spend ceiling: it is the least the host reserves,
 *    and the host's quote can raise the reservation, and the charge, above it.
 *    The limit is the token's per-call budget (`page.buzzBudgetPerGen`), which
 *    an estimate's `overBudget` reports — see `maxBuzz`'s own note below.
 *
 * @example A pass-through body for an orchestrator step the registry does not
 * carry. Note there is no `step` key.
 * ```ts
 * const body: WorkflowBody = {
 *   kind: 'step',
 *   $type: 'imageBackgroundRemoval',
 *   input: { image: 'https://image.civitai.com/…/00001.jpeg' },
 *   maxBuzz: 10,
 * };
 * ```
 */
export type WorkflowBodyPassThroughStep = {
  kind: 'step';
  /**
   * 🔴 THE ARM DISCRIMINATOR — **omit this key**. It exists in the type only so
   * that a body which sets it cannot be mistaken for a pass-through body: the
   * only assignable value is `undefined`, and the wire payload carries no `step`
   * key at all (JSON cannot express `undefined`).
   *
   * To name a REGISTERED step id instead, you want {@link WorkflowBodyStep}.
   */
  step?: undefined;
  /**
   * The ORCHESTRATOR step type to run, verbatim — e.g. `'imageBackgroundRemoval'`.
   * Required, 1…64 characters.
   *
   * This is the orchestrator's own `$type` discriminator, NOT a Civitai step-
   * registry id, and it is not resolved against any allowlist. It is refused
   * only if it names a platform-internal type (the denylist above; the match is
   * case-insensitive). The host records the submitted value as the subtype of
   * the generation it stamps, so a `$type` longer than the cap is rejected
   * rather than silently degraded.
   */
  $type: string;
  /**
   * The orchestrator step's own input object, **forwarded unmodified**. The host
   * does not read, rewrite, merge or default any field in here — that is the
   * whole point of this arm, and the step the orchestrator receives carries an
   * `input` byte-identical to this value.
   *
   * Consequently the orchestrator's per-`$type` schema is the ONLY authority for
   * what a given `$type` accepts; nothing in this package or on the host mirrors
   * it. Its shape is not checked; its size is: at most **262144 bytes** (256 KB)
   * serialized, which is a payload-DoS bound and not a shape gate.
   *
   * 🔴 **No inline media.** The host refuses a `data:image|video|audio` URI or a
   * long raw base64 string anywhere in here: upload the image, video or audio
   * with `useMediaUpload()` (an image also works with
   * `useImageUpload({ purpose: 'generationSource' })` or `useImagePicker()`)
   * and pass the returned `url`.
   */
  input: Record<string, unknown>;
  /**
   * The app's declared per-job Buzz amount: the least the host reserves, and —
   * only when unquoted — the step timeout in seconds. NOT a spend ceiling (see
   * below). Required, an integer in **1…250**.
   *
   * 🔴 **WHAT IT BOUNDS DEPENDS ON WHETHER THE HOST GOT A QUOTE** — this is NOT
   * the mechanism of {@link WorkflowBodyCustomComfyInline.maxBuzz}, which is
   * always the timeout. On both `estimate` and `submit` the host first asks the
   * orchestrator for a `whatif` quote of this exact step, then:
   *  - **Quoted** — the host reserves `max(maxBuzz, quote)` and stamps NO step
   *    timeout. That reservation can exceed 250: it is gated against the token's
   *    per-call budget (`token.buzzBudget` — the app's per-generation budget,
   *    i.e. `page.buzzBudgetPerGen` for a page app: a platform default when
   *    nothing declares one, and clamped to a platform cap on every mint), and
   *    a submit whose reservation exceeds that budget comes back `failed` with
   *    an `insufficient buzz budget` error before any Buzz is reserved. The
   *    current default and cap are in the pinned limits table,
   *    https://developer.civitai.com/apps/guide/text-to-image.md#limits-table.
   *  - **Unquoted** (the orchestrator returned no price, or the quote could not
   *    be had) — the host reserves `maxBuzz` and stamps it as the step timeout,
   *    in seconds. `maxBuzz: 10` then buys a job that is KILLED after 10
   *    seconds and comes back `expired`, so size it to the wall-clock time the
   *    step actually needs. The same per-call budget gate applies. The timeout
   *    bounds wall-clock time; it bounds spend only for a step billed by
   *    compute time. A step priced per unit can bill ABOVE `maxBuzz`.
   *
   * `estimate` on a pass-through body returns, as `cost.total`, the number the
   * submit would reserve: `max(maxBuzz, quote)`, or `maxBuzz` when unquoted —
   * and, from a host that supports it, the quote itself as `cost.quoted`
   * (`null` when unquoted). Show `cost.quoted` as the price: with `maxBuzz: 250`
   * and a quote of 125, `total` is 250 and `quoted` is 125.
   * `total` is a reservation, NOT a guaranteed ceiling: the terminal settle refunds
   * any unused remainder, but nothing on this arm stops a job billing above
   * the reservation (see the unquoted case above). Do not present it to the
   * viewer as a maximum.
   */
  maxBuzz: number;
  /**
   * The viewer-confirmable quote this job is charged against —
   * {@link BlockStepQuote.quoteId} from this body's own estimate
   * (`sq_` + 32 lowercase hex characters, {@link BLOCK_STEP_QUOTE_ID_REGEX}).
   *
   * OMIT it everywhere except a CONFIRMED run: an estimate never carries it,
   * and neither does an ordinary submit. It is REQUIRED on
   * `RUN_CONFIRMED_STEP` (`useRunConfirmedStep()` in `@civitai/blocks-react`),
   * the only message that can run a job priced above the token's per-call
   * budget — see {@link BlockWorkflowSnapshot.stepQuote} for the flow.
   *
   * 🔴 A body carrying it is NOT runnable through `SUBMIT_WORKFLOW`. The server
   * charges a confirmed job only against a quote the viewer confirmed in
   * Civitai's own dialog from a signed-in session, so the same body sent as a
   * plain submit is refused. Change nothing else in the body between the
   * estimate and the run: the server checks it against the quoted one
   * (`quoteId` itself is excluded from that comparison).
   */
  quoteId?: string;
  /**
   * Optional Buzz pool to try FIRST for this job. The host puts it at the front of
   * the pools this app may spend and keeps the others as fallback, so a job the
   * picked pool cannot cover alone still runs (an SFW app may spend `blue` and
   * `green`; a mature app `blue` and `yellow`). Omit it for the host's default
   * order, blue first.
   *
   * A pick outside the app's allowed pools is REFUSED, with an error naming the
   * pool, on the estimate and the submit alike, before anything is priced or
   * reserved. Estimate with the same pick you submit with: the estimate prices
   * that order.
   *
   * 🔴 It does NOT guarantee an unrestricted output. When the picked pool runs
   * out the fallback pays, and a fallback to `blue` can still leave a mature
   * output restricted.
   *
   * Never forwarded into {@link input}. On a CONFIRMED run it is part of the
   * body the quote is bound to: submit with the pool you estimated with, or the
   * run is refused as a changed body. A host predating this field refuses it as
   * an unknown key.
   */
  accountType?: BuzzAccountType;
};

// ============================================================
// Confirmed steps (a pass-through job above the per-call budget)
// ============================================================

/**
 * Ceiling on what ONE viewer-confirmed pass-through job may cost, in Buzz. Host
 * constant `BLOCK_CONFIRMED_STEP_MAX_BUZZ_PER_JOB`. A fixed price above it gets
 * no {@link BlockWorkflowSnapshot.stepQuote} and cannot be run from an app.
 */
export const BLOCK_CONFIRMED_STEP_MAX_BUZZ_PER_JOB = 5000;

/**
 * The shape of a confirmed-step quote id ({@link BlockStepQuote.quoteId}): `sq_`
 * followed by 32 lowercase hex characters. Host constant
 * `BLOCK_STEP_QUOTE_ID_REGEX`. Disjoint from the training quote's `tq_` shape,
 * so neither kind's id can name the other's quote.
 */
export const BLOCK_STEP_QUOTE_ID_REGEX = /^sq_[a-f0-9]{32}$/;

// ============================================================
// App Blocks MULTI-STEP kind (`kind: 'workflow'`)
// ============================================================

/**
 * The most steps one `kind: 'workflow'` body may carry. The host refuses a
 * longer list with `errorCode: 'workflow_too_many_steps'`; an empty list is
 * refused too.
 */
export const BLOCK_WORKFLOW_MAX_STEPS = 8;

/**
 * The most times one top-level `repeat` step of a `kind: 'workflow'` body may
 * run its template, NESTED REPEATS MULTIPLIED (a 4-item repeat inside a 4-item
 * repeat is 16). The host refuses more with
 * `errorCode: 'workflow_repeat_unbounded'`.
 */
export const BLOCK_WORKFLOW_REPEAT_MAX_ITERATIONS = 16;

/**
 * A REFERENCE inside a `kind: 'workflow'` step's `input` — the orchestrator's
 * own mechanism for feeding one step's result into a later step. Put it
 * anywhere a value would go, at any depth.
 *
 * `$ref` names where the value comes from:
 *  - `'$arguments'` — the body's own {@link WorkflowBodyWorkflow.arguments};
 *  - the `name` of an EARLIER step in the same body;
 *  - `'$<index>'` — an EARLIER step you did NOT name, by its zero-based
 *    position (`'$0'` is the first step). A step that has a `name` is
 *    referenced by that name only.
 *
 * An object counts as a reference only when it has BOTH `$ref` and `path` and
 * no key other than `default` / `format`; anything else is ordinary input.
 *
 * `path` selects the value inside that source, e.g. `'output.images[0].url'`
 * for a step, or `'prompt'` for `$arguments`. The orchestrator resolves it; the
 * path is not checked by this package or by the host.
 *
 * 🔴 A reference may only point BACKWARDS. A step that names itself, a later
 * step, or a step that does not exist is refused by the host with
 * `errorCode: 'workflow_ref_invalid'` before anything is priced or reserved.
 * A body may hold at most 64 references, in inputs nested at most 32 levels.
 *
 * `default` is the value used when the path resolves to nothing; `format` is a
 * template applied to the resolved value. Both are passed to the orchestrator
 * unmodified.
 */
export type WorkflowStepRef = {
  $ref: '$arguments' | `$${number}` | (string & {});
  path: string;
  default?: unknown;
  format?: string;
};

/**
 * `T` with a {@link WorkflowStepRef} allowed in place of any value, at any
 * depth. Use it to keep a step input typed while still wiring references in:
 *
 * ```ts
 * type CutoutInput = { image: string; format?: 'png' | 'webp' };
 * const input: WithWorkflowStepRefs<CutoutInput> = {
 *   image: { $ref: 'draw', path: 'output.images[0].url' },
 *   format: 'png',
 * };
 * ```
 */
export type WithWorkflowStepRefs<T> =
  | WorkflowStepRef
  | (T extends ReadonlyArray<infer U>
      ? Array<WithWorkflowStepRefs<U>>
      : T extends object
        ? { [K in keyof T]: WithWorkflowStepRefs<T[K]> }
        : T);

/** One step of a {@link WorkflowBodyWorkflow}. */
export type WorkflowBodyWorkflowStep = {
  /**
   * What later steps call this one in a {@link WorkflowStepRef}, and the `name`
   * it reports under on {@link BlockWorkflowSnapshot.steps}. Optional: an
   * unnamed step is named by its position (`'$0'`, `'$1'`, …).
   *
   * A lowercase letter followed by up to 31 of `a-z`, `0-9`, `_` or `-`
   * (`/^[a-z][a-z0-9_-]{0,31}$/`), unique within the body, and not
   * `'block-step'`, which is reserved. A name that breaks a rule is refused
   * with `errorCode: 'workflow_ref_invalid'`.
   */
  name?: string;
  /**
   * The ORCHESTRATOR step type to run, verbatim — e.g. `'imageGen'`. Not
   * resolved against any allowlist: it is refused only when it names a
   * platform-internal type (scanners, moderation classifiers, hashing, web
   * scrape/search, and the retired `textToImage` step type), with
   * `errorCode: 'workflow_step_denied'`. 1…64 characters.
   *
   * Two step types are read by shape, because they name their sources outside
   * a {@link WorkflowStepRef}:
   *  - **`repeat` — over `arguments` only, at most
   *    {@link BLOCK_WORKFLOW_REPEAT_MAX_ITERATIONS} iterations.** Its input must
   *    be exactly `{ for: { $ref, path, as }, template: { $type, name?, input? } }`
   *    with `for.$ref === '$arguments'` and `path` naming an ARRAY in the body's
   *    `arguments`; its length is the iteration count, nested repeats
   *    multiplied. A repeat over another step's output, a missing or non-array
   *    path, or too many iterations is refused with
   *    `errorCode: 'workflow_repeat_unbounded'`; a wrong shape, or repeats nested
   *    more than 4 deep, with `workflow_ref_invalid`. Inside the template the
   *    `as` name is a source a reference may name; it may not equal a step name.
   *    The template's `$type` is held to the denylist too.
   *  - **`merge`** — every entry of `input.fields` needs a string `$ref` and a
   *    `reduce`, and each `$ref` must name `$arguments` or an EARLIER step,
   *    never a repeat variable. Each counts toward the 64-reference cap.
   *    Otherwise `workflow_ref_invalid`.
   */
  $type: string;
  /**
   * The step's own input object. Any value in it, at any depth, may be a
   * {@link WorkflowStepRef}. The orchestrator's per-`$type` schema is the only
   * authority for what a given `$type` accepts. Every step's `input` plus the
   * body's `arguments` may total at most 262144 bytes (256 KB) serialized.
   */
  input: Record<string, unknown>;
  /**
   * `true` marks an INTERMEDIATE step: its blobs are not surfaced, neither on
   * its own {@link BlockWorkflowStepSnapshot.imageUrls} nor in the top-level
   * {@link BlockWorkflowSnapshot.imageUrls}. The step still runs and is still
   * charged.
   */
  suppressOutput?: boolean;
};

/**
 * The `workflow` member of {@link WorkflowBody} — SEVERAL orchestrator steps
 * submitted as ONE workflow, where a later step can consume an earlier step's
 * result through a {@link WorkflowStepRef}. It travels through the same
 * messages and hooks as every other kind (`estimate`, `submit`, `watch`,
 * `cancel`, a batch-estimate cell, `useWorkflowBatch`).
 *
 * Between 1 and {@link BLOCK_WORKFLOW_MAX_STEPS} steps. There is no `maxBuzz`:
 * the spend ceiling is the app's per-generation budget × the number of steps,
 * enforced by the host. The host's schema is strict: an unknown key on the
 * body or on a step is rejected, not dropped.
 *
 * 🔴 THREE THINGS ABOUT THE PRICE, all of them different from a single-step
 * body:
 *  1. **The estimate is NOT a maximum.** When a step's input references an
 *     earlier step, the orchestrator re-prices that step once the referenced
 *     values are known and charges the difference. Show the estimate as an
 *     estimate; never as "you will pay at most".
 *  2. **A workflow the host cannot price has no estimate, but its submit still
 *     proceeds.** `estimate()` (and that body's cell in a batch estimate) FAILS
 *     with no `cost` and `errorCode` `'workflow_quote_rejected'`,
 *     `'workflow_quote_unavailable'` or `'workflow_quote_unpriced'` — see
 *     {@link BlockWorkflowSnapshot.errorCode} for which of them a retry can
 *     clear. `submit()` of the same body is NOT refused: it is reserved at the
 *     ceiling above instead of at a quote. So a failed estimate does not predict
 *     a refused submit. Two exceptions are refused on BOTH, before any
 *     reservation: a workflow containing a training step, exactly as on the
 *     single-step arm (a `training-quote-*` `errorCode`), and one with a
 *     `repeat` step at any depth (`errorCode: 'workflow_repeat_unbounded'`).
 *     Their `error` states the cause; only "none could be obtained; try again"
 *     is one a retry of the same body can clear.
 *     (An OLDER host returns the ceiling as the estimate's `cost.total` instead
 *     of failing, so there a total equal to the ceiling may be unpriced.)
 *  3. **One author fee per workflow**, not one per step, computed on the
 *     QUOTED base. The estimate's `cost.authorFee` is that single fee, already
 *     inside `cost.total`. If the workflow bills more than the quote, the fee
 *     charged is held to the fee shown. A workflow that does not succeed has
 *     its WHOLE fee reversed, even when earlier steps delivered output.
 *
 * The app's velocity limit counts one unit per step, and a `repeat` step one
 * per iteration (nested repeats multiplied) instead of one.
 *
 * 🔴 A FAILED WORKFLOW CAN STILL HAVE COST AND IMAGES. Steps that succeeded
 * before the failing one stay charged, so a `failed` snapshot can carry
 * `cost.total > 0` and usable `imageUrls`. See {@link BlockWorkflowSnapshot.steps}.
 *
 * 🔴 REQUIRES A HOST THAT KNOWS THIS KIND. An older host refuses the body.
 *
 * @example An image step whose output a second step consumes.
 * ```ts
 * const body: WorkflowBody = {
 *   kind: 'workflow',
 *   arguments: { prompt: 'a lighthouse at dusk' },
 *   steps: [
 *     {
 *       name: 'draw',
 *       $type: 'imageGen',
 *       input: {
 *         engine: 'google',
 *         model: 'nano-banana-2',
 *         prompt: { $ref: '$arguments', path: 'prompt' },
 *       },
 *       suppressOutput: true,
 *     },
 *     {
 *       name: 'cutout',
 *       $type: 'imageBackgroundRemoval',
 *       input: { image: { $ref: 'draw', path: 'output.images[0].url' } },
 *     },
 *   ],
 * };
 * ```
 */
export type WorkflowBodyWorkflow = {
  kind: 'workflow';
  /** The steps, in order. 1…{@link BLOCK_WORKFLOW_MAX_STEPS}. */
  steps: WorkflowBodyWorkflowStep[];
  /**
   * Values the steps can read through `{ $ref: '$arguments', path }` — one
   * place to put a prompt or a seed that several steps share.
   */
  arguments?: Record<string, unknown>;
  /**
   * Optional Buzz pool to try FIRST for this job. The host puts it at the front of
   * the pools this app may spend and keeps the others as fallback, so a job the
   * picked pool cannot cover alone still runs (an SFW app may spend `blue` and
   * `green`; a mature app `blue` and `yellow`). Omit it for the host's default
   * order, blue first.
   *
   * A pick outside the app's allowed pools is REFUSED, with an error naming the
   * pool, on the estimate and the submit alike, before anything is priced or
   * reserved. Estimate with the same pick you submit with: the estimate prices
   * that order.
   *
   * 🔴 It does NOT guarantee an unrestricted output. When the picked pool runs
   * out the fallback pays, and a fallback to `blue` can still leave a mature
   * output restricted.
   *
   * ONE pick for the whole workflow, not per step: the orchestrator takes a
   * single list of pools per workflow, so a step cannot name its own (a step
   * carrying `accountType` is refused). A host predating this field refuses it
   * as an unknown key.
   */
  accountType?: BuzzAccountType;
};

// ============================================================
// App Blocks TRAINING kind (`kind: 'training'`)
// ============================================================
//
// 🔴 MIRRORED FROM THE HOST, NOT DESIGNED HERE. Every type in this section copies
// civitai/civitai's zod as of civitai/civitai#6461 (head `05f1d1fa8f`):
// `blockTrainingBodySchema` in `src/server/schema/blocks/workflow.schema.ts`,
// `blockTrainingDatasetItemsSchema` in
// `src/server/schema/blocks/training-dataset.schema.ts` for `items`, and
// `aiToolkitTrainingParamsSchema` in `src/server/schema/orchestrator/training.schema.ts`
// for `params`. The host's zod is the definition; this is the copy. A field the
// host adds is invisible here until this file is updated, and the host rejects a
// body that does not parse — so a mismatch shows up as a refused estimate, never
// as a silently different run.

/** Ceiling on what ONE confirmed `kind: 'training'` run may cost, in Buzz. Host constant `BLOCK_TRAINING_MAX_BUZZ_PER_RUN`. */
export const BLOCK_TRAINING_MAX_BUZZ_PER_RUN = 5000;
/**
 * Max images in one training dataset ({@link WorkflowBodyTraining.items}), and in
 * one `trainingData` upload. Host constant `BLOCK_TRAINING_DATASET_MAX_ITEMS`.
 */
export const BLOCK_TRAINING_DATASET_MAX_ITEMS = 50;
/** Max characters of one dataset caption. Host constant `BLOCK_TRAINING_CAPTION_MAX_CHARS`. */
export const BLOCK_TRAINING_CAPTION_MAX_CHARS = 8192;
/** Max sample prompts on a training body. Host constant `BLOCK_TRAINING_SAMPLE_PROMPTS_MAX`. */
export const BLOCK_TRAINING_SAMPLE_PROMPTS_MAX = 6;
/** Max characters of one sample prompt. Host constant `BLOCK_TRAINING_SAMPLE_PROMPT_MAX_CHARS`. */
export const BLOCK_TRAINING_SAMPLE_PROMPT_MAX_CHARS = 1000;
/** Max characters of the trigger word. Host constant `BLOCK_TRAINING_TRIGGER_WORD_MAX_CHARS`. */
export const BLOCK_TRAINING_TRIGGER_WORD_MAX_CHARS = 64;
/** Max characters of the base-model key. Host constant `BLOCK_TRAINING_MODEL_KEY_MAX_CHARS`. */
export const BLOCK_TRAINING_MODEL_KEY_MAX_CHARS = 64;

/** `lrScheduler` values the host's ai-toolkit schema accepts. */
export type AiToolkitLrScheduler =
  | 'constant'
  | 'constant_with_warmup'
  | 'cosine'
  | 'linear'
  | 'step';

/** `optimizerType` values the host's ai-toolkit schema accepts. */
export type AiToolkitOptimizerType =
  | 'adamw'
  | 'adamw8bit'
  | 'adam8bit'
  | 'lion'
  | 'lion8bit'
  | 'adafactor'
  | 'adagrad'
  | 'prodigy'
  | 'prodigy8bit'
  | 'automagic';

/** The fields every ai-toolkit ecosystem shares (`aiToolkitBaseParams` on the host). */
export interface AiToolkitTrainingParamsBase {
  engine: 'ai-toolkit';
  /** Saved checkpoint count, integer 1…50. With `steps` absent it is also the length knob. */
  epochs?: number;
  /** Total training steps, integer ≥ 1 — the primary length (and price) knob. */
  steps?: number;
  /** Integer ≥ 1. Exactly `1` on the `qwen21` / `ming` / `yue2` ecosystems. */
  batchSize?: number;
  sampleCfgScale?: number;
  sampleStrength?: number;
  continueFrom?: string;
  resolution: number | null;
  /**
   * Learning rate. 🔴 Must be BELOW `0.1` unless `optimizerType` is `prodigy` or
   * `prodigy8bit` — a host refinement this type cannot express; a body that
   * breaks it is refused at estimate.
   */
  lr: number;
  textEncoderLr: number | null;
  trainTextEncoder: boolean;
  lrScheduler: AiToolkitLrScheduler;
  optimizerType: AiToolkitOptimizerType;
  networkDim: number | null;
  networkAlpha: number | null;
  noiseOffset: number | null;
  minSnrGamma: number | null;
  flipAugmentation: boolean;
  shuffleTokens: boolean;
  keepTokens: number;
  numRepeats?: number;
}

/**
 * The ai-toolkit ecosystems that take NO `modelVariant` — send the key absent.
 * (`qwen21` / `ming` / `yue2` also take none; they live on their own arm of
 * {@link AiToolkitTrainingParams} because they pin `batchSize` to `1`.)
 */
export type AiToolkitPlainEcosystem =
  | 'sd1'
  | 'sdxl'
  | 'chroma'
  | 'qwen'
  | 'zimageturbo'
  | 'zimagebase'
  | 'ltx2'
  | 'ltx23'
  | 'ltx25'
  | 'minimaxh3'
  | 'ernie'
  | 'anima'
  | 'boogu'
  | 'krea2'
  | 'mageflow'
  | 'ideogram4'
  | 'ace_step_15';

/**
 * `params` of a {@link WorkflowBodyTraining} — the host's
 * `aiToolkitTrainingParamsSchema`, the same schema Civitai's own training form
 * validates against, discriminated on `ecosystem`.
 *
 * ⚠️ THE ECOSYSTEM LIST IS CLOSED HERE AND OPEN ON THE HOST. The host adds
 * ecosystems over time; until this package mirrors one, a body naming it does not
 * type-check. That is the cost of a typed copy, paid deliberately: a free
 * `string` would let a typo through to a refused estimate.
 */
export type AiToolkitTrainingParams = AiToolkitTrainingParamsBase &
  (
    | { ecosystem: AiToolkitPlainEcosystem; modelVariant?: undefined }
    | { ecosystem: 'sd3'; modelVariant: 'large' | 'medium' }
    | { ecosystem: 'flux1'; modelVariant: 'dev' | 'schnell' }
    | { ecosystem: 'wan'; modelVariant: '2.1' | '2.2' }
    | { ecosystem: 'flux2klein'; modelVariant: '4b' | '9b' }
    | { ecosystem: 'qwen21' | 'ming' | 'yue2'; modelVariant?: undefined; batchSize?: 1 }
    | { ecosystem: 'ace_step_15_xl'; modelVariant: 'base' | 'sft' }
  );

/**
 * Train a LoRA with the ai-toolkit engine on images the VIEWER uploaded through
 * the host — the App Blocks `kind: 'training'` workflow body.
 *
 * ## Availability — read before building on it
 *
 *  - 🔴 Behind the host flag **`app-blocks-training-kind`**, which ships OFF and is
 *    evaluated per viewer. Where it is off, every training call is refused
 *    (`training from apps is not enabled`).
 *  - **Page apps only** (`/apps/run/<slug>`). The model slot answers
 *    `RUN_TRAINING` with an error, and the server refuses a non-page token.
 *  - The manifest must declare **`ai:write:budgeted`** and the viewer must have
 *    granted it; the viewer must be signed in.
 *  - **Not from a development or review session**: dev tokens (`dev:live`, dev
 *    tunnel) and review-sandbox tokens are refused, run-for-real included. Use the
 *    mock host (`createMockHost` / `Harness`) to build the flow.
 *
 * ## The flow
 *
 *  1. **Upload** — `useImageUpload({ purpose: 'trainingData' }).open()`
 *     (`OPEN_IMAGE_UPLOAD { purpose: 'trainingData' }`). The viewer picks up to
 *     {@link BLOCK_TRAINING_DATASET_MAX_ITEMS} images in a host modal; you get
 *     `[{ air }]` ({@link BlockTrainingDataImage}), or `null` on cancel.
 *     Pair each `air` with your caption to build {@link WorkflowBodyTraining.items}.
 *  2. **Quote** — `useBuzzWorkflow().estimate(body)` with this body, `quoteId`
 *     ABSENT. The reply's {@link BlockWorkflowSnapshot.trainingQuote} is the
 *     orchestrator's own price for exactly this run, stored server-side.
 *  3. **Run** — `useRunTraining().runTraining({ ...body, quoteId })`
 *     (`RUN_TRAINING`). Civitai shows the viewer a consent dialog in ITS chrome —
 *     price, base model, length, dataset size, all read back from the server,
 *     never from your body, with the host's own copies of the uploads as
 *     thumbnails — and submits only on their click. A quote naming an image this
 *     host did not upload for the block is refused with no dialog
 *     (`training data not uploaded here`) — upload in the same page session as the
 *     run; a reload forgets the uploads.
 *  4. **Follow** — `useBuzzWorkflow().watch(snapshot.workflowId)`.
 *
 * 🔴 `useBuzzWorkflow().submit()` REFUSES THIS BODY before sending it. The server
 * charges a training run only against a quote the viewer confirmed from a
 * signed-in session, which only `RUN_TRAINING`'s dialog can record.
 *
 * ## Money
 *
 * There is no `maxBuzz` and no timeout knob, on purpose: the price is the quote.
 * A run may cost more than the token's per-call `buzzBudget` (the viewer confirms
 * the exact price), up to {@link BLOCK_TRAINING_MAX_BUZZ_PER_RUN} (5,000 Buzz);
 * an estimate above that is refused.
 */
export interface WorkflowBodyTraining {
  kind: 'training';
  /**
   * The dataset: 1…{@link BLOCK_TRAINING_DATASET_MAX_ITEMS} images this host
   * uploaded for the viewer, each with its caption — see
   * {@link BlockTrainingDatasetItem}. One blob may appear once.
   */
  items: BlockTrainingDatasetItem[];
  /** The only engine accepted. */
  engine: 'ai-toolkit';
  /**
   * A base-model key from Civitai's training catalog (1…64 characters), resolved
   * and gated server-side. Custom AIRs are not accepted.
   */
  model: string;
  params: AiToolkitTrainingParams;
  /**
   * At most {@link BLOCK_TRAINING_TRIGGER_WORD_MAX_CHARS} characters. The host runs
   * it through the same trigger-word check Civitai's trainer and Training Studio
   * use, at the estimate and again at the submit, before anything is reserved; a
   * refused trigger word fails the estimate.
   */
  triggerWord: string;
  /**
   * At most {@link BLOCK_TRAINING_SAMPLE_PROMPTS_MAX} prompts of at most
   * {@link BLOCK_TRAINING_SAMPLE_PROMPT_MAX_CHARS} characters each. Checked for
   * those bounds only, as in the Training Studio.
   */
  samplePrompts: string[];
  /**
   * The quote this run is charged against — {@link BlockTrainingQuote.quoteId}
   * from the estimate (`tq_` + 32 hex characters). OMIT it on the estimate;
   * REQUIRED on `RUN_TRAINING`. The server checks the rest of the body against
   * the body that was quoted, so change nothing else between the two.
   */
  quoteId?: string;
}

/**
 * Body the block sends to `useBuzzWorkflow().{submit,estimate}`. A real
 * discriminated union keyed by `kind`:
 *  - {@link WorkflowBodyTextToImage} (`kind: 'textToImage'`) — the original
 *    checkpoint/LoRA/img2img generation body (unchanged, back-compatible).
 *  - {@link WorkflowBodyCustomComfy} (`kind: 'customComfy'`) — post-paid ComfyUI,
 *    itself a union on `mode`: a bounded, server-registered
 *    {@link WorkflowBodyCustomComfyRecipe} (the default), or a
 *    {@link WorkflowBodyCustomComfyInline} graph the block ships itself
 *    (`mode: 'inline'`; page-tokens-only, and NOT developer-only — that claim
 *    used to be here and is false).
 *  - {@link WorkflowBodyStep} (`kind: 'step'`, `step` PRESENT) — a bounded,
 *    server-registered orchestrator step (the host's step registry; billing mode
 *    and moderation posture are declared per entry).
 *  - {@link WorkflowBodyPassThroughStep} (`kind: 'step'`, `step` ABSENT) — names
 *    an orchestrator `$type` directly and has the host forward `input`
 *    unmodified. Bounded by a platform-internal denylist and by `maxBuzz`, not
 *    by a registry.
 *  - {@link WorkflowBodyTraining} (`kind: 'training'`) — an ai-toolkit LoRA run
 *    on images the viewer uploaded through the host. ESTIMATE ONLY
 *    through `useBuzzWorkflow`; it runs through `useRunTraining()`, whose
 *    host-chrome consent dialog is the only way to confirm its quote.
 *  - {@link WorkflowBodyWorkflow} (`kind: 'workflow'`) — up to
 *    {@link BLOCK_WORKFLOW_MAX_STEPS} orchestrator steps submitted as one
 *    workflow, a later step consuming an earlier one's result through a
 *    {@link WorkflowStepRef}. Its estimate is not a maximum — read its doc.
 *
 * `kind: 'step'` is therefore itself a union, discriminated on the PRESENCE of
 * `step` — the same nesting {@link WorkflowBodyCustomComfy} has on `mode`.
 * Narrowing on `kind === 'step'` alone leaves both arms in play; narrow further
 * with `'$type' in body` (or `body.step === undefined`) before touching
 * arm-specific fields.
 *
 * New kinds extend this union as the host gains support for them. Narrow on
 * `body.kind` before touching member-specific fields (e.g. `modelId`/`params`
 * live only on the `textToImage` member).
 *
 * ⚠️ Adding a member is additive for PRODUCERS (every existing body still
 * satisfies the union) but narrowing for CONSUMERS that `switch` exhaustively
 * over `kind`. Host code that must handle every member gets a compile error
 * pointing at the new one, which is the intended behaviour.
 */
export type WorkflowBody =
  | WorkflowBodyTextToImage
  | WorkflowBodyCustomComfy
  | WorkflowBodyStep
  | WorkflowBodyPassThroughStep
  | WorkflowBodyTraining
  | WorkflowBodyWorkflow;

/**
 * The host-mediated view of an orchestrator workflow that an iframe block
 * receives over `postMessage`.
 *
 * This is intentionally a flattened **subset** of `WorkflowSnapshot` from
 * `../orchestrator/` — the host (civitai.com) maps the full orchestrator
 * payload down to this shape before forwarding. Notable differences:
 * - `workflowId` here = orchestrator's `id`
 * - `imageUrls` here = flattened from `steps[].output.images[].url`
 * - `cost.total` is the host-attested total (not the raw orchestrator field)
 * - the status union omits orchestrator-internal states like `unassigned`
 *
 * If the orchestrator gains a status the host doesn't recognize, the host
 * is responsible for mapping it to one of the values here (typically
 * `processing` or `failed`).
 */
export interface BlockWorkflowSnapshot {
  workflowId: string;
  status: 'pending' | 'processing' | 'succeeded' | 'failed' | 'expired' | 'canceled';
  cost?: {
    /** Whole Buzz. Includes {@link authorFee} whenever that field is present. */
    total: number;
    /**
     * The part of `total` that is the app author's per-generation fee, in whole
     * Buzz — so `total - authorFee` is the generation's own price. Display only:
     * it is the amount the host added into `total` for this reply.
     *
     * - **A number** wherever `total` was built from a fee quote: the
     *   `estimate()` result for a `textToImage` or registered-`step` body, and
     *   the refusal `submit()` resolves for those kinds when a budget, spend cap
     *   or rate limit refuses the quoted price. **`0` means a fee was looked up
     *   and none applies** to this request.
     * - **Absent** when the total is not itemised: a host that predates the
     *   field; every snapshot of a submitted workflow (`submit` success, `poll`,
     *   `cancel` — its total is the realized generation cost and the fee is a
     *   separate charge); the registered-`step` `submit()` refusal for a missing
     *   orchestrator price quote, which refuses before any fee is looked up; and
     *   the kinds that price no fee (`customComfy`, pass-through `step`,
     *   `training`). **Do not read absent as `0`** — show `total` on its own.
     *
     * A `kind: 'workflow'` estimate itemises it too, and it is ONE fee for the
     * whole workflow however many steps it has.
     */
    authorFee?: number;
    /**
     * The orchestrator's price quote for the generation, in whole Buzz — beside
     * {@link total}, which is what the host RESERVES. The two differ when a
     * declared amount floors the reservation above the quote: a pass-through
     * `step` reserves `max(maxBuzz, quote)`, and a registered `step` reserves
     * `max(its billing floor, quote)` plus the fee. To show the PRICE, show
     * `quoted` (plus {@link authorFee} when that is a number); `total` is the
     * most the submit will hold.
     *
     * It never includes the author fee, so on the kinds that itemise one,
     * `quoted + authorFee` is the quoted price and `total - authorFee` is the
     * reserved generation amount.
     *
     * - **A number** on the `estimate()` result of a pass-through `step`, a
     *   registered `step` and a `kind: 'workflow'` body (and those cells of
     *   `estimateBatch`). On a `workflow` it always equals `total - authorFee`.
     * - **`null`** on a pass-through `step` estimate the host could not quote
     *   (the orchestrator returned no price, or none could be had). `total` is
     *   then `maxBuzz`, a reservation and not a price.
     * - **Absent** everywhere else: a host that predates the field, the other
     *   kinds, and every snapshot of a submit, poll or cancel, refusals
     *   included. **Do not read absent as `null` or as `total`** — fall back to
     *   showing `total` as before, as a reservation (not a maximum).
     */
    quoted?: number | null;
  };
  /**
   * The urls of the outputs you may load, in production order. A RESTRICTED
   * output is NOT here (see {@link outputs}), so with a host that emits
   * `outputs` this list can be shorter than `outputs`.
   *
   * 🔴 NOT FOR INDEXING. `imageIndexes` / `imageIndex` are positions in
   * {@link outputs}; a position here can point at a different output.
   */
  imageUrls?: string[];
  /**
   * Every available output, in production order, with RESTRICTED, PENDING and
   * BLOCKED outputs kept IN POSITION — the list to render a result grid from. Each
   * entry is exactly one of:
   *
   * - `{ url, nsfwLevel? }` — load and show it. `nsfwLevel` is the rating
   *   (`'pg'`, `'pg13'`, `'r'`, `'x'`, `'xxx'`); it is absent when there is no
   *   rating to report and none could restrict the output.
   * - `{ restricted: true, reason }` — **show a locked state, and do not try to
   *   fetch it**: the entry carries no url, and the host withholds it. `reason`:
   *   - `'pool'` — the Buzz that paid for this generation does not include
   *     mature content for this viewer, and the output is above PG-13;
   *   - `'ceiling'` — the output is above the viewer's own browsing level, capped
   *     by your app's maturity ceiling (an SFW app on an SFW host caps every
   *     viewer at PG-13), above a cap the host put on the request, or blocked as
   *     mature content;
   *   - `'unrated'` — no rating will ever arrive for it (a training sample, a 3D
   *     model on a finished step with no rating source) and one could restrict it.
   *     Terminal: it never becomes available. (A video from an engine the
   *     orchestrator does not rate is DELIVERED with its url while unrated, as on
   *     Civitai — its provider moderates it.)
   * - `{ pending: true }` — not rated yet; no url and no `nsfwLevel`. See
   *   {@link ratingPending}.
   * - `{ blocked: true }` — blocked by moderation; no url, keeps its slot, never
   *   becomes available.
   *
   * See {@link BlockWorkflowOutput}. Not-yet-available outputs are not listed, as in
   * `imageUrls`.
   *
   * 🔴 INDEXES ARE POSITIONS IN THIS LIST. `imageIndexes`
   * (`publishGenerationOutputs`, `createPostFromApp`) and `imageIndex`
   * (`persistGenerationSource`) name an output by its position here. A restricted
   * output keeps its slot, so an index never moves when a rating lands late.
   * Naming a restricted position is refused with `output N is restricted` — the
   * host never picks another output. `imageUrls` / {@link AppWorkflow.images} drop
   * restricted outputs and are NOT index spaces.
   *
   * 🔴 REQUIRES A HOST VERSION THAT EMITS IT. Absent on older hosts, and when
   * the workflow has no available output. In `@civitai/blocks-react`, the inbound
   * validator REPLACES a malformed entry in place with
   * `{ restricted: true, reason: 'ceiling' }`, so the reply is kept and no position
   * moves (`@civitai/sdk` does not validate replies).
   */
  outputs?: BlockWorkflowOutput[];
  /**
   * `true` while any entry of {@link outputs} is `{ pending: true }`. The workflow
   * can be in a final status and still gain a rating, so read it again until this is
   * absent. `watch` in `@civitai/blocks-react` and `@civitai/sdk` keeps polling for up
   * to two minutes after the final status while it is set, then resolves with the last
   * snapshot, outputs still pending. 🔴 REQUIRES A HOST VERSION THAT EMITS IT.
   */
  ratingPending?: true;
  error?: string;
  /**
   * A stable, machine-readable companion to {@link error}, for a block to
   * branch on instead of matching the prose. OPTIONAL: set only on the refusals
   * that define a code, absent everywhere else (and on every reply from a host
   * that predates the field).
   *
   * WHERE IT APPEARS today: the refusal for a pass-through `step` body
   * ({@link WorkflowBodyPassThroughStep}) whose `$type` is a training type
   * (`'training'` or `'imageResourceTraining'`, in any casing — the host
   * compares `$type` case-insensitively) when the host could not get a
   * price quote for it. That refusal is `{ workflowId: 'failed', status:
   * 'failed', error, errorCode }` with no `cost`, and it is the reply to
   * `estimate()` (which rejects with `WorkflowEstimateError`), to `submit()`
   * (which rejects with `WorkflowSubmitError`, before anything is reserved or
   * charged), and to that body's cell in a batch estimate. Read it from the
   * error's `.snapshot.errorCode`. A `kind: 'training'` ESTIMATE does not set
   * it. The confirmed SUBMIT of a training run or a confirmed step can — see
   * `'daily-limit-exceeded'` below.
   * A refused `kind: 'workflow'` body ({@link WorkflowBodyWorkflow}) sets it in
   * the same shape, on the same three replies — except the three
   * `workflow_quote_*` codes, which are ESTIMATE-ONLY (`estimate()` and a
   * batch-estimate cell): `submit()` of the same body defines no such refusal
   * and proceeds, reserved at the ceiling.
   * A REGISTERED `step` body ({@link WorkflowBodyStep}) the host has no price
   * quote for gets one of the three `step_quote_*` codes, also ESTIMATE-ONLY
   * (`estimate()` and a batch-estimate cell); its `submit()` is unchanged. The
   * pass-through `step` arm does not set them.
   *
   * The values the host sends today ({@link KnownBlockWorkflowErrorCode}):
   *  - `'training-quote-rejected'` — the orchestrator refused the request
   *    itself; resending the same body will not help. `error` then reads
   *    `Training could not be priced: <reason>` when the reason is safe to show.
   *  - `'training-quote-unavailable'` — no usable answer (an outage, a timeout,
   *    a rate limit, insufficient funds, …). Retrying later may succeed.
   *  - `'training-quote-unpriced'` — the orchestrator answered without a price.
   *  - `'daily-limit-exceeded'` — a viewer-confirmed job (a `kind: 'training'`
   *    run or a confirmed step) would exceed what remains today of the daily
   *    Buzz limit THE VIEWER set for this app. Nothing was charged and no job
   *    was started; the confirm cannot override it, and only the viewer can
   *    raise the limit. This one arrives on the failed snapshot a confirmed
   *    SUBMIT resolves (`{ workflowId: 'failed', status: 'failed', cost, error,
   *    errorCode }`), not on an estimate. On a confirmed step the host also
   *    reports it as the `error` code of `CONFIRMED_STEP_RESULT` — see
   *    {@link BlockRunConfirmedStepHostError}.
   *  - `'workflow_step_denied'` — a step of a `kind: 'workflow'` body names a
   *    platform-internal `$type`. Remove or replace that step.
   *  - `'workflow_ref_invalid'` — a {@link WorkflowStepRef} in a step's `input`
   *    points at the step itself, a later step, or nothing; or a step `name`
   *    breaks the naming rules (see {@link WorkflowBodyWorkflowStep.name}).
   *    `error` names the step by its position.
   *  - `'workflow_too_many_steps'` — more than
   *    {@link BLOCK_WORKFLOW_MAX_STEPS} steps.
   *  - `'workflow_repeat_unbounded'` — a `repeat` step iterates something other
   *    than an array in the body's `arguments`, or more than
   *    {@link BLOCK_WORKFLOW_REPEAT_MAX_ITERATIONS} times, nested repeats
   *    multiplied; or the workflow has a `repeat` and the host has no price
   *    quote for it. `error` then reads `workflow step N: a workflow with a
   *    repeat needs a price quote and <cause>`, where `<cause>` is one of the
   *    three in the `workflow_quote_*` messages below. A retry of the same body
   *    can succeed only when the cause is `none could be obtained; try again`;
   *    otherwise the body is what has to change.
   *  - `'workflow_quote_rejected'` — ESTIMATE only. The orchestrator refused
   *    the body, so there is no price to show; resending the same body will not
   *    help. `error` reads `No price quote for this workflow: the orchestrator
   *    rejected the request: <reason>` when the reason is safe to show, else
   *    `No price quote for this workflow: the orchestrator rejected the request;
   *    check the step inputs and references (retrying the same body will not
   *    help)`.
   *  - `'workflow_quote_unavailable'` — ESTIMATE only. No usable answer (an
   *    outage, a timeout, a rate limit, …). The one `workflow_quote_*` code a
   *    retry of the same body can clear. `error` reads `No price quote for this
   *    workflow: none could be obtained; try again`.
   *  - `'workflow_quote_unpriced'` — ESTIMATE only. The orchestrator answered
   *    without a price. `error` reads `No price quote for this workflow: the
   *    orchestrator answered without one`.
   *
   * Each `workflow_quote_*` reply is `{ workflowId: 'failed', status: 'failed',
   * error, errorCode }` with NO `cost`. A host that predates these codes
   * resolves the estimate instead, with the spend ceiling as `cost.total`.
   *  - `'step_quote_rejected'` — ESTIMATE only, registered `step` body. The
   *    orchestrator refused the request; resending the same body will not help.
   *    `error` reads `No price quote for this step: the orchestrator rejected
   *    the request: <reason>` when the reason is safe to show, else `No price
   *    quote for this step: the orchestrator rejected the request; check the
   *    step inputs and references (retrying the same body will not help)`.
   *  - `'step_quote_unavailable'` — ESTIMATE only, registered `step` body. No
   *    usable answer (an outage, a timeout, a rate limit, …). The one
   *    `step_quote_*` code a retry of the same body can clear. `error` reads
   *    `No price quote for this step: none could be obtained; try again`.
   *  - `'step_quote_unpriced'` — ESTIMATE only, registered `step` body. The
   *    orchestrator answered without a price. `error` reads `No price quote for
   *    this step: the orchestrator answered without one`.
   *
   * Each `step_quote_*` reply is `{ workflowId: 'failed', status: 'failed',
   * error, errorCode }` with NO `cost`. A host that predates these codes
   * resolves the estimate instead, priced at the step's declared estimate, so
   * there a registered-step estimate may not be a quote.
   *  - `'source-scan-pending'` — a `kind: 'textToImage'` source image, a
   *    `kind: 'step'` or `kind: 'workflow'` input, or an inline `customComfy`
   *    graph, names an image the viewer uploaded (or a source kept with
   *    `PERSIST_GENERATION_SOURCE`) whose scan has not finished. `error` reads `that image is still being
   *    scanned — wait for it to finish before using it`. Estimate and submit
   *    alike, before anything is reserved. Retry the same body once the
   *    upload's scan verdict is `'scanned'`.
   *  - `'prompt-policy-refused'` — the site's prompt check refused the prompt,
   *    on any generation kind. SUBMIT, before anything is reserved: nothing is
   *    charged. `error` is the refusal reasons (`Your prompt was flagged: …`);
   *    show it to the viewer and stop. Do not resubmit the same prompt or retry
   *    it on another model — it is refused again.
   *  - `'prompt-check-unavailable'` — the prompt check could not run. SUBMIT,
   *    before anything is reserved: nothing is submitted or charged. Retry no
   *    sooner than 30 seconds later, at most 3 times.
   *  - `'inline-node-refused'` — an inline `customComfy` graph uses a node the
   *    host does not run inline: one that reads or writes a file path, or a
   *    loader whose input comes from another node, is an object, is a URL the
   *    host does not fetch, or names a local file. `error` lists each node.
   *    Estimate and submit alike, before anything is reserved. Change the
   *    graph; `checkComfyGraph` does not detect this one.
   *  - `'not-api-format'` / `'model-filenames'` — an inline `customComfy` graph
   *    that is not ComfyUI API format, or whose loader names a model by
   *    filename instead of an AIR. These are `checkComfyGraph`'s own codes, so
   *    an app can catch them before sending. Estimate and submit alike, before
   *    anything is reserved.
   *
   * 🔴 AN UNKNOWN VALUE IS POSSIBLE: the host may add codes, and the SDK's
   * inbound validator accepts any string here. Handle an unrecognised code as a
   * generic failure and show `error`.
   */
  errorCode?: KnownBlockWorkflowErrorCode | (string & {});
  /**
   * The Buzz pool that was the PRIMARY FUNDER of this generation — i.e. the
   * account with the LARGEST debit, which the host stamps onto the workflow
   * snapshot server-side. This is NOT necessarily "the paid account": a
   * generation covered mostly by free/earned Buzz reports `spentAccountType:
   * 'blue'`. Populated by the host from the Phase-1 backend `spentAccountType`
   * field; absent when the host predates it or no spend occurred. Informational
   * only — surface it (e.g. "funded from your yellow balance") but don't gate on it.
   */
  spentAccountType?: BuzzAccountType;
  /**
   * Set when the host opportunistically claimed a Buzz reward on the user's
   * behalf during submit. Currently the host only fires this for the daily
   * boost (25 blue Buzz, one per UTC day) when the user's balance would
   * otherwise have been short by less than the boost amount.
   *
   * Informational only — the block has no obligation to reconcile state
   * (the claim already settled in the orchestrator). A typical block UX
   * surfaces a small "+25 daily boost claimed" notice next to the
   * succeeded result.
   */
  autoClaim?: {
    type: 'dailyBoost';
    amount: number;
    accountType: 'yellow' | 'blue' | 'red' | 'green';
  };
  /**
   * Checkpoint versions the host SILENTLY replaced before running the
   * generation. `requested` is the version id the block asked for, `applied` is
   * the one that actually ran (and was billed).
   *
   * On an ecosystem whose model is locked to a workflow, the host swaps a
   * version id that is not offered for the current workflow for that workflow's
   * default and still succeeds — graceful degradation that keeps an app pinned
   * to a since-retired version working. This field only REPORTS the swap; the
   * behaviour is unchanged.
   *
   * WHERE IT APPEARS: on the `kind: 'textToImage'` path only — the submit reply,
   * the estimate reply, every submit reply that quotes a cost without
   * submitting, and every later poll/cancel of that workflow (the record is
   * persisted with it, so it sits next to the `imageUrls` it describes). An
   * estimate creates no persisted workflow, so there it exists only on that
   * reply. It does NOT appear for `customComfy` or `step` bodies: neither
   * resolves a checkpoint, so there is nothing to substitute.
   *
   * OMITTED entirely when nothing was substituted. Absent on hosts that predate
   * it.
   */
  modelSubstitutions?: BlockModelSubstitution[];
  /**
   * Generated FREE TEXT produced by a registered text-output step (e.g.
   * `chat-completion`) — every string here has PASSED the host's output
   * moderation scan.
   *
   * WHERE IT APPEARS: the poll and cancel replies (`poll()` / `cancel()` /
   * `watch()` on `useBuzzWorkflow`). NOT on the submit reply — a submit returns
   * a freshly-queued workflow with no output yet, so poll for the text. Also
   * never on {@link AppWorkflow}, which has no text field.
   *
   * OMITTED entirely when there is no text. Independent of
   * {@link BlockWorkflowSnapshot.textOutputWithheld}: a workflow with two text
   * steps can release one and withhold the other, and both fields then appear.
   */
  textOutputs?: string[];
  /**
   * Set when a text-output step produced nothing the block can be given, with a
   * user-facing sentence saying why. TWO distinct causes land here:
   *
   *   1. WITHHELD — text WAS produced and is being kept back: a content-policy
   *      hit, or any other fail-CLOSED scan outcome (scanner error or timeout,
   *      no verdict at all, an over-cap payload, or requested labels that came
   *      back missing or errored). Every one of those paths returns the SAME
   *      message, so this cause is one string with several origins.
   *   2. UNPUBLISHABLE — the step SUCCEEDED and the scan RELEASED, but none of
   *      what came back could be published (e.g. a provider tool-call `id`
   *      outside the published charset). Nothing was moderated in this case,
   *      and the message says so explicitly.
   *
   * `reason` is deliberately generic: it does not name the labels that
   * triggered.
   *
   * 🔴 THE TWO CAUSES ARE NOT MACHINE-SEPARABLE without matching on the string,
   * which is NOT a contract. Do not branch on the text of `reason`.
   *
   * 🔴 ONLY CAUSE 2 IS STATUS-GATED, and that gate reads the STEP's own
   * `succeeded` status — never the workflow's. Cause 1 is not gated at all, so a
   * CANCELLED generation CAN still set this field: the orchestrator returns
   * whatever text it had already produced, that text is still scanned, and a
   * hit still withholds it. A block that skips rendering `reason` on cancel
   * would suppress a real content-policy explanation.
   *
   * A block polling a healthy in-flight generation sees the field absent — not
   * because of its status, but because a step that has produced no text yet can
   * reach neither cause.
   *
   * Independent of {@link BlockWorkflowSnapshot.textOutputs} rather than
   * mutually exclusive, so `reason` is scoped to "a step in this response",
   * never to the response as a whole. Same appearance rules as `textOutputs`.
   */
  textOutputWithheld?: { reason: string };
  /**
   * Structured tool calls the model requested on a registered text-output step
   * (e.g. `chat-completion` with tools), which have PASSED the same output
   * moderation scan as {@link BlockWorkflowSnapshot.textOutputs}: every
   * `arguments` string here was part of the text the scan released. The tool
   * `name` is restricted to `[A-Za-z0-9_-]`, so it cannot carry prose.
   *
   * Each entry is fully populated — the host drops a call it cannot fill
   * completely rather than publishing a partial one.
   *
   * Same appearance rules as `textOutputs` (poll and cancel replies only).
   * OMITTED entirely when there are none.
   */
  toolCalls?: BlockStepToolCall[];
  /**
   * The raw orchestrator output of each PASS-THROUGH step
   * ({@link WorkflowBodyPassThroughStep}: `kind: 'step'` with a `$type`), as
   * `{ $type, output }`, forwarded as-is — minus its blobs.
   *
   * Blob-SHAPED values are removed from `output`; their available urls go to
   * {@link BlockWorkflowSnapshot.imageUrls} (and to {@link AppWorkflow.images})
   * instead, so a pass-through step does not open a second image channel.
   * "Blob-shaped" is the exact scope of that: a url held in a plain string
   * field of the output is not a blob and can still appear here.
   *
   * 🔴 UNSCANNED. Unlike `textOutputs`, no moderation scan runs over this
   * field; moderation for the pass-through arm happens at the publish boundary.
   * Treat any text in it accordingly.
   *
   * 🔴 A `$type` that is ALSO a registered step's orchestrator type (e.g.
   * `chatCompletion`, which `chat-completion` uses) is handled by that
   * registered step instead — its text arrives on `textOutputs`, scanned, and
   * it does not appear here. Which channel a pass-through `$type` lands on can
   * therefore change the day the host registers a step for it.
   *
   * `output` is `unknown`: its shape is whatever the orchestrator returns for
   * that `$type`. OMITTED entirely when the workflow has no pass-through step
   * with an unregistered `$type`.
   */
  stepOutputs?: Array<{ $type: string; output: unknown }>;
  /**
   * The epochs of a pass-through `training` / `imageResourceTraining` step
   * (see {@link WorkflowBodyPassThroughStep}) that PRODUCED A CHECKPOINT — one
   * entry per epoch, each naming the step's `$type` and its `epochNumber`.
   * Only runs whose training moderation status is approved are listed; an
   * unmoderated or refused run reports no epochs.
   *
   * 🔴 THE CHECKPOINT ITSELF IS DELIBERATELY NOT EXPOSED — this field carries
   * no download url. (An older host may still surface checkpoint urls in
   * `imageUrls` or `stepOutputs` for a training step; that is a host defect,
   * not a contract — never treat an `imageUrls` entry as a checkpoint.) To
   * publish a trained epoch, navigate the viewer to Civitai's own model wizard:
   *
   * ```ts
   * const { navigate } = useCivitaiNavigate();
   * navigate(
   *   `models/train/from-orchestrator?workflowId=${snapshot.workflowId}&epoch=${epoch.epochNumber}`,
   *   { scope: 'site' },
   * );
   * ```
   *
   * The viewer completes (or abandons) the publish there, on Civitai's surface;
   * {@link BlockWorkflowSnapshot.publishedModel} then reports the result.
   *
   * 🔴 REQUIRES A HOST VERSION THAT EMITS IT. Absent on older hosts — treat
   * absence as "unknown", not as "no checkpoint". The run's spend and timeout
   * follow the pass-through arm's rules — see
   * {@link WorkflowBodyPassThroughStep.maxBuzz}.
   */
  trainedEpochs?: BlockTrainedEpoch[];
  /**
   * The Civitai model this run has been published as — present once the viewer
   * has STARTED or FINISHED publishing it through the model wizard reached from
   * {@link BlockWorkflowSnapshot.trainedEpochs}. `published` is `false` while the
   * model is still a draft and `true` once it is published.
   *
   * 🔴 REQUIRES A HOST VERSION THAT EMITS IT. Absent on older hosts, and absent
   * on any run nobody has started publishing.
   */
  publishedModel?: BlockPublishedModel;
  /**
   * The quote a {@link WorkflowBodyTraining} ESTIMATE produced — the orchestrator's
   * own price for exactly that run, stored server-side. Pass
   * `trainingQuote.quoteId` back as the body's `quoteId` on
   * `useRunTraining().runTraining()`; the consent dialog then shows the viewer
   * this price, read back from the server.
   *
   * `cost.total` on the same snapshot equals `trainingQuote.total`.
   * `expiresAt` is an ISO-8601 timestamp: after it the run is refused and you
   * estimate again. `imageCount` is the size of the dataset the server quoted
   * (`items.length`).
   *
   * Present ONLY on the reply to a `kind: 'training'` estimate. Absent on hosts
   * that predate civitai/civitai#5434.
   */
  trainingQuote?: BlockTrainingQuote;
  /**
   * The viewer-confirmable quote a pass-through `step` ESTIMATE
   * ({@link WorkflowBodyPassThroughStep}) produced, when the job costs more than
   * the app may spend without asking. Its presence means: this job cannot run
   * through `submit()`, and CAN run through `useRunConfirmedStep()` once the
   * viewer confirms `stepQuote.total` in Civitai's own dialog.
   *
   * THE FLOW, mirroring a training run's:
   *  1. `useBuzzWorkflow().estimate(body)` — the reply carries `stepQuote`.
   *  2. `useRunConfirmedStep().runConfirmedStep({ ...body, quoteId:
   *     stepQuote.quoteId })` — Civitai shows the viewer the price (read back
   *     from the server, never from the body) and submits on their confirm.
   *  3. `useBuzzWorkflow().watch(snapshot.workflowId)`.
   *
   * WHEN THE HOST SENDS IT — all of these, decided server-side:
   *  - the orchestrator quoted a **FIXED** price for exactly this step:
   *    positive, and not a variable or metered one. The viewer confirms what
   *    they are charged, so a price that may move is never confirmable;
   *  - that price is ABOVE the token's per-call budget and at most
   *    {@link BLOCK_CONFIRMED_STEP_MAX_BUZZ_PER_JOB} (5,000 Buzz);
   *  - the block runs in a page app for a signed-in viewer on an ordinary
   *    token. Development, dev-tunnel and review sessions never get one, and
   *    neither does the model slot.
   * Everywhere else the field is ABSENT and the estimate is exactly what it was.
   * Absent is therefore not an error — it is also what every host that
   * predates civitai/civitai#5786 sends.
   *
   * 🔴 ONLY A SINGLE ESTIMATE CARRIES IT. A batch estimate
   * (`ESTIMATE_WORKFLOW_BATCH`, `useBatchEstimate()`) stores nothing, so its
   * cells never have a `stepQuote`, whatever they cost. Price a grid in a batch,
   * then estimate the one body you want to run on its own.
   *
   * 🔴 TWO BODIES MAKE THAT ESTIMATE FAIL INSTEAD OF RETURNING A PRICE — only
   * where a quote would otherwise have been granted (so not below the budget,
   * and not in a batch). The reply is the failure snapshot `{ workflowId:
   * 'failed', status: 'failed', error }`, which `estimate()` rejects with; the
   * same text arrives as `CONFIRMED_STEP_RESULT`'s `error` if such a body is
   * run. Neither has an {@link BlockWorkflowSnapshot.errorCode}; they are
   * server messages, so match on the text and keep a generic branch:
   *  - `a training step type cannot run as a confirmed step — use
   *    kind:'training'` — `$type` is `training` or `imageResourceTraining`, in
   *    any casing.
   *    Training has its own kind ({@link WorkflowBodyTraining}).
   *  - `a confirmed step needs plain JSON input (objects, arrays, strings,
   *    finite numbers, booleans, null) — <path> is <what>` — `input` holds a
   *    `Date`, `Map`, `Set`, class instance, `BigInt`, `NaN`/`Infinity`, an
   *    `undefined` array element or an empty slot in a sparse array
   *    (`… — body.input.list[1] is an empty array slot`). The quote is bound to the exact body, so the
   *    body must be exactly representable. The part after the dash names the
   *    offending path (`body.input.when is a Date`) and varies: match on the
   *    text BEFORE the dash.
   *
   * `total` is the price the viewer confirms and is charged. 🔴 It can differ
   * from `cost.total` on the same snapshot, which stays what an UNCONFIRMED
   * submit would reserve (`max(maxBuzz, quote)`); show `stepQuote.total` on a
   * confirm button. `expiresAt` is an ISO-8601 timestamp 15 minutes out; after
   * it the run is refused and you estimate again. A quote is single-use.
   */
  stepQuote?: BlockStepQuote;
  /**
   * `true` on an ESTIMATE whose submit is certain to be refused for budget:
   * `cost.total` is above {@link BlockWorkflowSnapshot.budget}, the limit the
   * submit compares it with (or the token has no budget at all), and no
   * {@link BlockWorkflowSnapshot.stepQuote} applies. The estimate is still a
   * priced snapshot that resolves; show this beside the price and do not offer
   * to spend — the submit would refuse the job with `insufficient buzz budget`.
   *
   * Set by the pass-through `step` estimate ({@link WorkflowBodyPassThroughStep})
   * and the `kind: 'workflow'` estimate ({@link WorkflowBodyWorkflow}). OMITTED
   * when the job fits, on every other kind, and on hosts that predate
   * civitai/civitai#10971 — so absent means "not known to be over", never a
   * guarantee the submit passes.
   *
   * A batch-estimate cell never carries a `stepQuote`, so a cell can say
   * `overBudget` for a fixed-price job that a single estimate would return as a
   * viewer-confirmable `stepQuote` instead.
   *
   * A page app's per-call budget comes from its manifest's
   * `page.buzzBudgetPerGen`, clamped to the platform cap (5,000): declare it
   * well above the largest single job the app submits. A step above that cap,
   * or a `kind: 'workflow'` above its per-call limit, cannot run from an app
   * whatever the manifest declares.
   */
  overBudget?: true;
  /**
   * The limit {@link BlockWorkflowSnapshot.overBudget} was judged against, as
   * the submit's gate computes it: the token's per-call budget for a
   * pass-through `step`, and the whole-workflow ceiling (per-call budget ×
   * steps, bounded) for `kind: 'workflow'`. `0` when the token has no budget.
   * Present only with `overBudget`.
   */
  budget?: number;
  /**
   * What each 3D model in {@link BlockWorkflowSnapshot.imageUrls} IS — one label
   * per model a pass-through step produced (e.g. `polyGen`).
   *
   * Every model url is still listed in `imageUrls`, unchanged and in the same
   * order as before the field existed; this only says which entry is which.
   * Match on `url`:
   *
   * ```ts
   * const glb = snapshot.model3dOutputs?.find(
   *   (m) => m.format === 'glb' && m.variant === 'model',
   * );
   * if (glb) viewer.load(glb.url);
   * ```
   *
   * OMITTED when the workflow produced no 3D model, and on hosts that predate
   * civitai/civitai#5786 — in which case `imageUrls` is all there is.
   */
  model3dOutputs?: BlockModel3dOutput[];
  /**
   * The steps of a `kind: 'workflow'` run ({@link WorkflowBodyWorkflow}), in
   * the orchestrator's order, each with its own status and results. The steps a
   * `repeat` step generates follow it, named `<repeat name>.<n>`, so the list
   * can be longer than the body's.
   *
   * The top-level fields keep their meaning: `status` is the workflow's,
   * `imageUrls` is the union of every step that did NOT set `suppressOutput`,
   * and `cost` is the whole workflow's.
   *
   * 🔴 A `failed` WORKFLOW IS NOT AN EMPTY ONE. Steps that succeeded before the
   * failing step stay charged and keep their results, so a snapshot with
   * `status: 'failed'` can carry `cost.total > 0` and usable `imageUrls`. Read
   * `steps` to see which step failed (`status: 'failed'`, with its `error`)
   * and which finished.
   *
   * Read it from the poll and cancel replies of a `kind: 'workflow'` run; do
   * not rely on it being on the submit reply. ABSENT for every other kind, on
   * an estimate (which creates no workflow) and on a host that predates it.
   */
  steps?: BlockWorkflowStepSnapshot[];
  /**
   * Where the run is right now: a summary of the ONE step that is queued or
   * running, for a progress bar or an "N ahead, starts ~HH:MM" line. The host
   * reads it off ALL of the workflow's orchestrator steps, so a single-step kind
   * (`textToImage`, `step`, `customComfy`, `training`) has one too, not only a
   * `kind: 'workflow'` run. It picks the first step with a queue position, else
   * the first `processing` step. See {@link BlockWorkflowEta} for each field.
   *
   * - **An object** while the workflow is not terminal and a step is queued or
   *   running.
   * - **ABSENT OR `null` — READ THEM THE SAME.** The host OMITS the field when
   *   it has nothing to report rather than sending `null`. That covers:
   *   - a terminal workflow (`succeeded`, `failed`, `expired`, `canceled`);
   *   - a workflow with no step queued or running;
   *   - a host that predates the field;
   *   - a rate-limited poll the host could not serve. That reply carries
   *     {@link BlockWorkflowSnapshot.throttled}, and `watch` drops it rather
   *     than passing it to `onUpdate`, so an app on `watch` never sees its
   *     missing `eta`.
   *
   * 🔴 THE QUEUE POSITION DOES NOT MOVE ON ITS OWN BETWEEN STATUS CHANGES. A held
   * poll (`watch`) returns early when the workflow's status, a step's progress or
   * a job event changes, NOT when the queue ahead of a waiting step drains. So
   * while a step is queued, `queuedAhead` and its estimates refresh at most once
   * per held poll (about every 15 s). Once the step runs, `progress` moves
   * promptly.
   *
   * Every value in it is an ESTIMATE from the orchestrator's scheduler. Do not
   * gate on it; `status` is still the only thing that says the run is done.
   *
   * ```tsx
   * await watch(workflowId, {
   *   onUpdate: (s) => {
   *     const eta = s.eta;
   *     if (!eta) return; // absent: keep the last line (watch resolves when terminal)
   *     if (eta.progress !== null) return setBar(eta.progress); // running
   *     const at = eta.startsAt ? new Date(eta.startsAt) : null;
   *     setLine(
   *       `${eta.queuedAhead ?? '?'} ahead` +
   *         (at ? `, starts ~${at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''),
   *     );
   *   },
   * });
   * ```
   *
   * 🔴 A MALFORMED VALUE IS DROPPED, NOT FATAL. `@civitai/blocks-react` removes
   * an `eta` that does not have this shape (and likewise a malformed `queue`,
   * `progress`, `startedAt` or `completedAt` on a step) and delivers the rest of
   * the snapshot, so a bad estimate never costs an app its status or outputs.
   */
  eta?: BlockWorkflowEta | null;
  /**
   * A poll the host could not serve; NOT A REAL UPDATE. The host answers a poll
   * it refused (rate-limited) with `{ workflowId, status: 'processing',
   * throttled: true }` without reading the workflow, so its `status` is a
   * placeholder and everything else is missing. A real snapshot never carries
   * the field.
   *
   * `useBuzzWorkflow().watch` already handles it: it does not pass such a reply
   * to `onUpdate`, keeps the previous real snapshot as its result, and polls
   * again. `poll()` returns it as is (so check the flag) but does not replace
   * the hook's `result` with it. On a cancel it means the cancel was NOT
   * issued: `cancel()` rejects with `WorkflowCancelNotIssuedError`, and the
   * caller retries. Absent on a host that predates the marker,
   * whose throttled reply is `{ workflowId, status: 'processing' }`.
   */
  throttled?: true;
  /**
   * The retry metadata of the rate limit that refused this request: which limit,
   * when to try again and, for a limit that publishes them, its counts. The same
   * `rateLimit` the host attaches to every other bridge error reply.
   *
   * Set on a `failed` snapshot the host built from a rate-limited refusal (an
   * estimate, submit or cancel the limit turned away), and on a
   * {@link BlockWorkflowSnapshot.throttled} reply when a rate limit shed the poll
   * or cancel. Absent on every other snapshot, and on a host that predates the
   * field — so its absence never means "not rate-limited" on an older host.
   *
   * `@civitai/blocks-react` drops a malformed value and copies it onto the error
   * the workflow hook rejects with (`err.rateLimit`).
   */
  rateLimit?: RateLimitMeta;
}

/**
 * Retry metadata the host attaches to a rate-limit refusal (Civitai's standard
 * `rateLimit`), so an app renders the wait instead of parsing it out of a
 * message. The same shape as `BridgeError.rateLimit` in `@civitai/sdk`.
 */
export interface RateLimitMeta {
  /** Whole seconds until the call may be tried again; at least 1. */
  retryAfterSeconds: number;
  /** ISO-8601 instant at which the call may be tried again. */
  retryAt: string;
  /** Stable id of the refusing limit, e.g. `apps.submit`. */
  id?: string;
  /**
   * `product`: an allowance the viewer may see and buy more of. `abuse`: an
   * anti-flood or money/safety bound. Informational: an abuse limit can carry
   * counts too.
   */
  kind?: 'product' | 'abuse';
  /** The counts below are sent only for a limit that publishes them. */
  limit?: number;
  /** Attempts in the window; can exceed `limit`. */
  used?: number;
  remaining?: number;
  windowSeconds?: number;
  /** ISO-8601 instant at which the whole window is clear. */
  resetAt?: string;
}

/** One entry of {@link BlockWorkflowSnapshot.steps}. */
export interface BlockWorkflowStepSnapshot {
  /** The step's `name` from the body, or the name the host gave an unnamed step. */
  name: string;
  /** The orchestrator step type that ran. */
  $type: string;
  status: 'pending' | 'processing' | 'succeeded' | 'failed' | 'expired' | 'canceled';
  /**
   * This step's own image urls, restricted outputs excluded — not for indexing.
   * Omitted when it has none, and always omitted for a step submitted with
   * `suppressOutput: true`.
   */
  imageUrls?: string[];
  /**
   * This step's own outputs, restricted ones in position — the same rules as
   * {@link BlockWorkflowSnapshot.outputs}. Omitted with `imageUrls`'s rule, and
   * present when every output of the step is restricted.
   */
  outputs?: BlockWorkflowOutput[];
  /** `true` while any of this step's `outputs` is pending — see {@link BlockWorkflowSnapshot.ratingPending}. */
  ratingPending?: true;
  /**
   * The step's raw orchestrator output, minus its blobs — the same treatment
   * and the same caveats as {@link BlockWorkflowSnapshot.stepOutputs}: its shape
   * is whatever the orchestrator returns for that `$type`, and it is UNSCANNED.
   */
  output?: unknown;
  /** Why this step failed. Diagnostic text; do not render it verbatim. */
  error?: string;
  /**
   * The step's place in the orchestrator's queue. PRESENT ONLY WHILE THE STEP
   * IS QUEUED (waiting for a worker). Absent (read it as `null`) once the step
   * has started, once it or the workflow is terminal, and on a host that
   * predates the field. Its position refreshes at most once per held poll —
   * see {@link BlockWorkflowSnapshot.eta}. See {@link BlockWorkflowStepQueue}.
   */
  queue?: BlockWorkflowStepQueue | null;
  /**
   * How much of this step is done, as a FRACTION from `0` to `1` (not a
   * percentage). Absent or `null` (the same thing) when the orchestrator
   * reports none, once the step or the workflow is terminal, on a host that
   * predates the field, and for every step type whose orchestrator value is not
   * a fraction of the whole step. The host reports it only for image and video
   * generation (`textToImage`, `imageGen`, `videoGen`); multi-phase types such
   * as training restart at 0 in each phase, so they get none.
   */
  progress?: number | null;
  /**
   * When the step started running, as an ISO-8601 string. Absent or `null`
   * (the same thing) until it has started, and on a host that predates the
   * field.
   */
  startedAt?: string | null;
  /**
   * When the step finished, as an ISO-8601 string. Absent or `null` (the same
   * thing) until it is terminal, and on a host that predates the field.
   */
  completedAt?: string | null;
}

/**
 * The values the host sends today in {@link BlockWorkflowStepQueue.support}
 * and {@link BlockWorkflowEta.support}: whether the orchestrator can estimate
 * this step's queue at all.
 *
 *  - `'available'` — there is capacity for the step and the estimates are the
 *    scheduler's own.
 *  - `'unavailable'` — NO CAPACITY RIGHT NOW: no worker that can run the step
 *    is available, so the step waits until one is. The estimates, when given,
 *    are least reliable here.
 *  - `'unsupported'` — the orchestrator does not estimate queues for this kind
 *    of step; the position and times are `null`.
 *
 * 🔴 AN UNKNOWN VALUE IS POSSIBLE: the field is typed as these plus any string,
 * and the SDK's inbound validator accepts any string. Treat an unrecognised
 * value like `'unsupported'`.
 */
export type KnownBlockWorkflowQueueSupport = 'unsupported' | 'unavailable' | 'available';

/**
 * One step's place in the orchestrator's queue — {@link
 * BlockWorkflowStepSnapshot.queue}, present only while the step is queued.
 *
 * Every time is an ISO-8601 string and an ESTIMATE, and any of them may be
 * `null` when the orchestrator has none.
 */
export interface BlockWorkflowStepQueue {
  /** How many jobs are ahead of this step in the queue (a whole number ≥ 0), or `null` when unknown. */
  precedingJobs: number | null;
  /** When the step is expected to start running. An estimate. */
  estimatedStartAt: string | null;
  /** When the step is expected to finish. An estimate. */
  estimatedCompleteAt: string | null;
  /** Whether these estimates exist at all — see {@link KnownBlockWorkflowQueueSupport}. */
  support: KnownBlockWorkflowQueueSupport | (string & {});
}

/**
 * {@link BlockWorkflowSnapshot.eta}: a summary of the step that is queued or
 * running now (the first queued step, else the first running step).
 *
 * WHILE QUEUED, `queuedAhead`, `startsAt`, `completesAt` and `support` come
 * from the step's queue and `progress` is `null`. WHILE RUNNING, those four
 * are `null` and `progress` moves. Every time is an ISO-8601 string and an
 * ESTIMATE. All six keys are always present when the object is.
 */
export interface BlockWorkflowEta {
  /** The {@link BlockWorkflowStepSnapshot.name} of the step this summarises. */
  stepName: string;
  /** How many jobs are ahead of that step in the queue (a whole number ≥ 0), or `null` when unknown. */
  queuedAhead: number | null;
  /** When the step is expected to start. An estimate; `null` once it is running or when unknown. */
  startsAt: string | null;
  /** When the step is expected to finish. An estimate; `null` once it is running or when unknown. */
  completesAt: string | null;
  /**
   * How much of the step is done, as a FRACTION from `0` to `1`. `null` while
   * it is queued, when the orchestrator reports none, and for step types other
   * than image and video generation (see
   * {@link BlockWorkflowStepSnapshot.progress}).
   */
  progress: number | null;
  /**
   * The step's {@link BlockWorkflowStepQueue.support}, or `null` when the host
   * has none. `'unavailable'` means no capacity right now.
   */
  support: KnownBlockWorkflowQueueSupport | (string & {}) | null;
}

/**
 * The run total a BATCH estimate reports beside its per-cell snapshots
 * (`ESTIMATE_BATCH_RESULT`, sent in reply to `ESTIMATE_WORKFLOW_BATCH`).
 *
 * `total` is the sum of `cost.total` over the cells that PRICED: a snapshot that
 * is not `'failed'` and carries a numeric `cost.total`, the same rule one
 * estimate is held to. It is the total for the whole list only when
 * `pricedCells === cellCount`. Otherwise it is a partial sum; show it as one.
 *
 * 🔴 IT IS A QUOTE, NOT A LOCK, exactly as each cell is. Nothing reserves it. The
 * host creates no workflow and no batch for the list, and each cell is priced
 * again when the app submits it.
 */
export interface BlockEstimateBatchAggregate {
  /** Sum of `cost.total` over the priced cells, in Buzz. `0` when none priced. */
  total: number;
  /** How many cells priced and are therefore in `total`. */
  pricedCells: number;
  /** How many cells the host answered — the length of the list it was sent. */
  cellCount: number;
}

/** {@link BlockWorkflowSnapshot.trainingQuote}. */
export interface BlockTrainingQuote {
  /** `tq_` + 32 hex characters. Opaque — pass it back verbatim. */
  quoteId: string;
  /** The quoted price, in Buzz. */
  total: number;
  /** How many images the quoted dataset holds. */
  imageCount: number;
  /** ISO-8601. The quote cannot be run after this. */
  expiresAt: string;
}

/** {@link BlockWorkflowSnapshot.stepQuote}. */
export interface BlockStepQuote {
  /**
   * `sq_` + 32 lowercase hex characters ({@link BLOCK_STEP_QUOTE_ID_REGEX}).
   * Opaque — pass it back verbatim as the body's `quoteId`.
   */
  quoteId: string;
  /** The exact price the viewer confirms and is charged, in Buzz. */
  total: number;
  /** The orchestrator `$type` that was priced — the body's own `$type`. */
  stepType: string;
  /** ISO-8601. The quote cannot be run after this. */
  expiresAt: string;
}

/**
 * The rating of an output you may load ({@link BlockWorkflowOutput}). An unknown
 * value is possible (the field is typed as these plus any string, and the SDK's
 * inbound validator accepts any string); treat one as the most mature rating.
 */
export type KnownBlockWorkflowOutputRating = 'pg' | 'pg13' | 'r' | 'x' | 'xxx';

/**
 * Why an output is restricted ({@link BlockWorkflowRestrictedOutput}). An unknown
 * value is possible; treat it like `'ceiling'`.
 *
 * - `'pool'` — the Buzz that paid does not include mature content for this
 *   viewer, and the output is above PG-13.
 * - `'ceiling'` — the output is above the viewer's own browsing level, capped by
 *   the app's maturity ceiling, above a cap the host put on the request, or
 *   blocked as mature content.
 * - `'unrated'` — no rating will ever arrive for the output and one could restrict
 *   it, so the host fails closed. Terminal; does not set `ratingPending`.
 */
export type KnownBlockWorkflowRestrictionReason = 'pool' | 'ceiling' | 'unrated';

/** An output you may load: an entry of {@link BlockWorkflowSnapshot.outputs}. */
export interface BlockWorkflowAvailableOutput {
  url: string;
  /**
   * Absent when the output has no rating to report: the host HOLDS an unrated output
   * whose rating could still restrict it ({@link BlockWorkflowPendingOutput}), so an
   * entry with a url and no rating is one nothing could restrict.
   */
  nsfwLevel?: KnownBlockWorkflowOutputRating | (string & {});
  restricted?: never;
  reason?: never;
  pending?: never;
  blocked?: never;
}

/**
 * An output NOT RATED YET whose rating could still restrict it (the viewer's level,
 * capped by your app's maturity ceiling, is below the top rating, the workflow refused
 * mature content, or the host capped it).
 * There is no url until the rating lands. The orchestrator can mark a workflow
 * succeeded seconds before it rates the last output, so the snapshot carries
 * {@link BlockWorkflowSnapshot.ratingPending}: poll again — `@civitai/blocks-react`'s
 * and `@civitai/sdk`'s `watch` do, for up to two minutes after the final status.
 * Show a "still processing" tile; publishing, posting or persisting this position is
 * refused with `output N is still being rated, try again shortly`.
 */
export interface BlockWorkflowPendingOutput {
  pending: true;
  url?: never;
  nsfwLevel?: never;
  restricted?: never;
  reason?: never;
  blocked?: never;
}

/**
 * An output BLOCKED by moderation. It keeps its position (so no index moves when a
 * block lands late) and carries no url and no rating; it never becomes available.
 * Publishing, posting or persisting it is refused. A maturity block reads as a
 * {@link BlockWorkflowRestrictedOutput} with `reason: 'ceiling'` instead.
 */
export interface BlockWorkflowBlockedOutput {
  blocked: true;
  url?: never;
  nsfwLevel?: never;
  restricted?: never;
  reason?: never;
  pending?: never;
}

/**
 * A RESTRICTED output: an entry of {@link BlockWorkflowSnapshot.outputs} that
 * carries NO url. Show a locked state in its place and do not try to fetch it.
 */
export interface BlockWorkflowRestrictedOutput {
  restricted: true;
  reason: KnownBlockWorkflowRestrictionReason | (string & {});
  url?: never;
  nsfwLevel?: never;
  pending?: never;
  blocked?: never;
}

/**
 * One entry of {@link BlockWorkflowSnapshot.outputs} /
 * {@link BlockWorkflowStepSnapshot.outputs} / {@link AppWorkflow.outputs}.
 * Narrow on `restricted === true`:
 *
 * ```ts
 * for (const out of snapshot.outputs ?? []) {
 *   if (out.restricted === true) renderLocked(out.reason);
 *   else if (out.pending === true) renderProcessing();
 *   else if (out.blocked === true) renderUnavailable();
 *   else renderImage(out.url);
 * }
 * ```
 */
export type BlockWorkflowOutput =
  | BlockWorkflowAvailableOutput
  | BlockWorkflowRestrictedOutput
  | BlockWorkflowPendingOutput
  | BlockWorkflowBlockedOutput;

/**
 * How an output unlock ended ({@link BlockOutputUnlockResult}). An unknown value is
 * possible; treat it like `'unavailable'`.
 *
 * - `'unlocked'` — the output now carries a url: read it from `snapshot.outputs` at
 *   the position you asked about. The viewer paid for it in the host's own dialog.
 * - `'not-restricted'` — it already had a url (a retry after an unlock lands here).
 *   Nothing was shown or charged; poll the workflow to read it.
 * - `'not-released'` — the unlock ran but the output is still above the viewer's
 *   browsing level; `snapshot` shows it still restricted, `message` says why.
 * - `'refused'` — the viewer does not have enough yellow Buzz for the unlock;
 *   nothing was charged. `message` says so.
 * - `'linked-out'` — the site your app runs on cannot show it, and the viewer opened
 *   your app on civitai.red, at the same page, to see it there. Never charged.
 * - `'dismissed'` — the viewer closed the dialog without a completed unlock. If an
 *   unlock attempt failed before they closed it, its charge state is unknown: poll
 *   the workflow to see the output's current entry.
 * - `'unavailable'` — it cannot be unlocked here; `message` says why (for example,
 *   the viewer's own mature content settings hide it).
 */
export type KnownBlockOutputUnlockOutcome =
  | 'unlocked'
  | 'not-restricted'
  | 'not-released'
  | 'refused'
  | 'linked-out'
  | 'dismissed'
  | 'unavailable';

/**
 * The outcome of asking the host to unlock ONE restricted output
 * (`REQUEST_OUTPUT_UNLOCK`, `@civitai/blocks-react`'s `useOutputUnlock`).
 *
 * The host decides what to offer from the live workflow, never from your app: an
 * output restricted for the paying Buzz pool (`reason: 'pool'`) can be unlocked with
 * yellow Buzz (the viewer confirms the price in the host's dialog). An unlock adds no
 * author share and counts against no spend limit: the original generation's spend
 * already did. One restricted for `'ceiling'` or `'unrated'` is never charged (the host
 * links to your app on civitai.red when that site could show it).
 */
export interface BlockOutputUnlockResult {
  outcome: KnownBlockOutputUnlockOutcome | (string & {});
  /** The re-read workflow, on `'unlocked'`, `'not-released'` and `'refused'`. */
  snapshot?: BlockWorkflowSnapshot;
  /** Why, on `'refused'`, `'not-released'` and `'unavailable'`. For display. */
  message?: string;
}

/**
 * One entry of {@link BlockWorkflowSnapshot.model3dOutputs} /
 * {@link AppWorkflow.model3dOutputs} — the label for one 3D model url.
 */
export interface BlockModel3dOutput {
  /** The model's url. Also present in the snapshot's `imageUrls` (an `AppWorkflow`'s `images`). */
  url: string;
  /**
   * The model's own file format as the orchestrator reports it — `'glb'`,
   * `'fbx'`, …. An open set: compare against the formats your viewer loads and
   * ignore the rest.
   */
  format: string;
  /**
   * Which output of the step this model is: the output field it came from,
   * dot-joined when nested — `'model'`, `'riggedFbxModel'`,
   * `'basicAnimations.walkingModel'`, …. An array index is a segment
   * (`'models.0'`), and it is `''` when the step's whole output is the model.
   * The names are the orchestrator's, per `$type`; nothing here lists them.
   */
  variant: string;
}

/**
 * Why the host substituted a checkpoint version — see
 * {@link BlockWorkflowSnapshot.modelSubstitutions}.
 *
 *  - `'wrong-workflow'` — the id IS one of this ecosystem's workflow-scoped
 *    versions, but for a DIFFERENT workflow (e.g. an edit-only version sent to
 *    text-to-image).
 *  - `'unrecognized'` — the id is in no scoped list for this ecosystem: a
 *    community checkpoint, or a version retired since the app shipped.
 *  - `'gated'` — the id IS offered for this workflow, but a gate rule hid it
 *    from THIS viewer. The app is not wrong; the viewer may not use it.
 *
 * The host may add a reason in a later version, and the SDK's inbound
 * validator does not reject an unrecognised one — handle an unknown value as a
 * generic substitution rather than assuming the list is closed.
 */
export type ModelSubstitutionReason = 'wrong-workflow' | 'unrecognized' | 'gated';

/**
 * The {@link BlockWorkflowSnapshot.errorCode} values the host sends today — see
 * that field for what each means and which replies carry it.
 *
 * NOT a closed list: the field itself is typed `KnownBlockWorkflowErrorCode |
 * (string & {})` (the union is an autocomplete nudge), the host may add codes,
 * and the SDK's inbound validator accepts any string. Handle an unrecognised
 * code as a generic failure.
 */
export type KnownBlockWorkflowErrorCode =
  | 'training-quote-rejected'
  | 'training-quote-unavailable'
  | 'training-quote-unpriced'
  | 'daily-limit-exceeded'
  | 'workflow_step_denied'
  | 'workflow_ref_invalid'
  | 'workflow_too_many_steps'
  | 'workflow_repeat_unbounded'
  | 'workflow_quote_rejected'
  | 'workflow_quote_unavailable'
  | 'workflow_quote_unpriced'
  | 'step_quote_rejected'
  | 'step_quote_unavailable'
  | 'step_quote_unpriced'
  /**
   * A generation input names an image the viewer uploaded whose scan has not
   * finished. Retry once the upload's scan verdict is `scanned` (with
   * `asyncScan`, wait for it before submitting).
   */
  | 'source-scan-pending'
  /**
   * The site's prompt check refused the prompt. Show `error` and stop; the same
   * prompt is refused again on any model. Nothing was charged.
   */
  | 'prompt-policy-refused'
  /**
   * The prompt check could not run; nothing was submitted or charged. Retry no
   * sooner than 30 seconds later, at most 3 times.
   */
  | 'prompt-check-unavailable'
  /**
   * An inline `customComfy` graph uses a node the host does not run inline: one
   * that reads or writes a file path, or a loader whose input is not a literal
   * value the host can check. `checkComfyGraph` does not detect this; change
   * the graph.
   */
  | 'inline-node-refused'
  /**
   * An inline `customComfy` graph is not ComfyUI API format. The same code
   * `checkComfyGraph` reports; re-export the graph in API format.
   */
  | 'not-api-format'
  /**
   * An inline `customComfy` graph's loader names a model by filename instead of
   * an AIR. The same code `checkComfyGraph` reports; use AIRs declared in
   * `resources`.
   */
  | 'model-filenames';

/** One entry of {@link BlockWorkflowSnapshot.modelSubstitutions}. */
export interface BlockModelSubstitution {
  /** The checkpoint version id the block asked for. */
  requested: number;
  /** The checkpoint version id that actually ran. */
  applied: number;
  reason: ModelSubstitutionReason;
}

/** One entry of {@link BlockWorkflowSnapshot.toolCalls}. */
export interface BlockStepToolCall {
  id: string;
  /**
   * The SDK's inbound validator checks only that it is a string, so a value
   * the host adds later can arrive — do not assume `'function'` exhaustively.
   */
  type: 'function';
  function: {
    /** Restricted to `[A-Za-z0-9_-]`. */
    name: string;
    /** The model's arguments, as the JSON string it produced. Scanned. */
    arguments: string;
  };
}

/** One entry of {@link BlockWorkflowSnapshot.trainedEpochs} / {@link AppWorkflow.trainedEpochs}. */
export interface BlockTrainedEpoch {
  /**
   * Which pass-through training `$type` produced this epoch. The SDK's inbound
   * validator checks only that it is a string, so a value the host adds later
   * can arrive — give an exhaustive `switch` a default branch.
   */
  $type: 'training' | 'imageResourceTraining';
  /** Pass as `epoch` to the `/models/train/from-orchestrator` wizard route. */
  epochNumber: number;
}

/**
 * The model a training run was published as —
 * {@link BlockWorkflowSnapshot.publishedModel} / {@link AppWorkflow.publishedModel}.
 */
export interface BlockPublishedModel {
  modelId: number;
  modelVersionId: number;
  /** `false` while the model is still a draft in the wizard; `true` once published. */
  published: boolean;
}

// ============================================================
// Manifest
// ============================================================

/**
 * Which side of the settings split a field lives on.
 * - `publisher`: stored on `model_block_installs.settings` (or a publisher
 *   subscription row). The model owner / app installer controls it.
 * - `viewer`: stored on `block_user_settings.settings` (or a viewer
 *   subscription row). Each signed-in user controls their own value.
 */
export type SettingScope = 'publisher' | 'viewer';

/**
 * Widget hints the platform's generic SettingsForm renderer consumes.
 * `resource_picker` is the v0 escape hatch for the checkpoint case —
 * delegates to `useCheckpointPicker` (or a future generic picker hook)
 * via the host bridge.
 */
export type SettingWidget =
  | 'number'
  | 'slider'
  | 'resource_picker'
  | 'text'
  | 'textarea'
  | 'select'
  | 'toggle';

interface ManifestSettingFieldBase {
  scope: SettingScope;
  label: string;
  description: string;
  /**
   * Hide the field when this scope isn't in the app's declared scopes.
   * Lets a manifest carry a "Max Buzz per generation" field that only
   * renders for apps that requested `ai:write:budgeted`.
   */
  requires_scope?: string;
}

export interface ManifestNumberField extends ManifestSettingFieldBase {
  type: 'number';
  widget?: 'number' | 'slider' | 'resource_picker';
  default?: number | null;
  min?: number;
  max?: number;
  step?: number;
  /**
   * Widget-specific config. For `resource_picker`:
   *   `{ resource_type: 'Checkpoint' | 'LORA' | ..., filter_by_ecosystem?: boolean }`.
   */
  widget_options?: Record<string, unknown>;
}

export interface ManifestStringField extends ManifestSettingFieldBase {
  type: 'string';
  widget?: 'text' | 'textarea' | 'select';
  default?: string | null;
  max_length?: number;
  /** RegExp source. Compiled at validate-time. */
  pattern?: string;
  /** Required when `widget === 'select'`. */
  enum?: string[];
}

export interface ManifestBooleanField extends ManifestSettingFieldBase {
  type: 'boolean';
  widget?: 'toggle';
  default?: boolean;
}

export type ManifestSettingField =
  | ManifestNumberField
  | ManifestStringField
  | ManifestBooleanField;

/**
 * W3 v0 manifest settings declaration. Keyed by snake_case field name.
 * Mirrors `manifestSettingsSchema` in civitai/civitai's
 * `src/server/schema/blocks/manifest-settings.meta.schema.ts`. Keep in
 * lockstep — adding a field type or widget on one side without the other
 * will silently degrade the form renderer or the platform validator.
 */
export type ManifestSettings = Record<string, ManifestSettingField>;

export type ContentRating = 'g' | 'pg' | 'pg13' | 'r' | 'x';

export interface ManifestTarget {
  slotId: string;
  /**
   * Slot ordering hint. NOT a property of the canonical schema (whose target
   * items require only `slotId`), so it is optional and shape-checked only.
   */
  priority?: number;
  requiredContext?: string[];
}

/**
 * iframe envelope. Every field is optional — the canonical schema declares no
 * `required` list here, and the platform supplies its own defaults.
 */
export interface ManifestIframe {
  /**
   * SERVER-OWNED — the platform stamps the canonical bundle URL at
   * build/approve time. Typed `never` so setting it is a compile error;
   * `defineBlock` rejects it at runtime too. Until #330 the SDK REQUIRED this
   * field, which made every valid manifest fail local validation and every
   * locally-valid manifest fail `civitai app submit`.
   */
  src?: never;
  /** Canonical bounds: integer, 40–4000 px. */
  minHeight?: number;
  /** Optional. Omit or set to `null` for no cap. Canonical bounds: 40–4000 px. */
  maxHeight?: number | null;
  resizable?: boolean;
  sandbox?: string;
}

/** Full-page surface descriptor (W10). Page apps mount at `/apps/run/<slug>`. */
export interface ManifestPage {
  /** Sub-path the page mounts at; must start with `/`. */
  path: string;
  /** Title shown in host chrome. */
  title: string;
  icon?: string;
  /**
   * Per-generation Buzz SAFETY CEILING for `ai:write:budgeted` tokens — a
   * ceiling against a drained wallet, NOT a cost forecast. Size it well above
   * your worst-case generation; a budget set to your estimate becomes a hard
   * outage the moment real cost drifts up.
   */
  buzzBudgetPerGen?: number;
}

export interface ManifestPreview {
  thumbnail: string;
  description: string;
  screenshots?: string[];
}

/**
 * One declared property of a custom event — see {@link BlockManifestV1.analytics}.
 *
 * Exactly three types, and deliberately NO free-text string:
 *
 * - `enum` — a string drawn from `values`: 1 to 50 distinct, non-empty strings of
 *   at most 64 characters (Unicode code points) each. A string that is not one of
 *   the declared values will never be recorded.
 * - `number` — not range-limited, so do not use one to carry an identifier.
 * - `boolean`.
 *
 * No other key is allowed on a declaration (`values` only on an `enum`).
 * Mirrors the canonical schema's `analytics.events.*.properties.*`.
 */
export type BlockAnalyticsPropertyDeclaration =
  | { type: 'enum'; values: string[] }
  | { type: 'number' }
  | { type: 'boolean' };

/**
 * One declared custom event — see {@link BlockManifestV1.analytics}. Mirrors the
 * canonical schema's `analytics.events.*`.
 */
export interface BlockAnalyticsEventDeclaration {
  /**
   * Optional human-readable meaning of the event, shown to reviewers and in
   * your analytics. At most 200 characters (Unicode code points).
   */
  description?: string;
  /**
   * Property name → declaration. At most 10 properties per event. A property
   * name follows the same rule as an event name: lowercase snake_case, a letter
   * then up to 63 of `a-z`, `0-9` or `_` (`^[a-z][a-z0-9_]{0,63}$`).
   */
  properties?: Record<string, BlockAnalyticsPropertyDeclaration>;
}

/**
 * The manifest's `analytics` object — see {@link BlockManifestV1.analytics}.
 * Mirrors the canonical schema's `analytics`; no other key is allowed.
 */
export interface BlockAnalyticsDeclaration {
  /**
   * Event name → declaration. At most 50 events. An event name is lowercase
   * snake_case: a letter, then up to 63 of `a-z`, `0-9` or `_`
   * (`^[a-z][a-z0-9_]{0,63}$`).
   */
  events?: Record<string, BlockAnalyticsEventDeclaration>;
}

/**
 * The type of one storage index — see {@link BlockStorageIndexes}. A `string`
 * index holds values of at most 128 bytes. Mirrors the canonical schema's
 * `storage.collections.*.indexes.*` enum.
 */
export type BlockStorageIndexType = 'string' | 'number' | 'boolean' | 'time';

/**
 * A collection's `indexes`: fields of a document's `data` the app can filter and
 * sort by, as a map of field PATH → {@link BlockStorageIndexType}. At most 4.
 * A path is 1 to 3 segments joined by `.` (`status`, `datasetId`,
 * `meta.round`), each a letter followed by up to 31 letters, digits or `_`; a
 * field whose own name contains `.` cannot be indexed. Changing an index's
 * type is not supported: remove it and add one under a new name.
 *
 * `key`, `createdAt` and `updatedAt` are built-in sort keys and cannot be index
 * names — the canonical declares each as `false`, and they are typed `never`
 * here so declaring one is a compile error. (That is also why the index
 * signature admits `undefined`: TypeScript requires an optional property to be
 * assignable to the signature.) Mirrors the canonical schema's
 * `storage.collections.*.indexes`.
 */
export interface BlockStorageIndexes {
  [path: string]: BlockStorageIndexType | undefined;
  key?: never;
  createdAt?: never;
  updatedAt?: never;
}

/** A JSON type name a {@link BlockStorageCollectionSchema} can require. */
export type BlockStorageSchemaType = 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';

/**
 * A collection's DOCUMENT SCHEMA (civitai/civitai#7491): a JSON Schema SUBSET that every
 * document's `data` in the collection must match. Opt-in: without one, documents are not
 * checked. The server checks every create and put, and refuses a document that does not match
 * with 400 `schema_violation`. The refusal's message and `details.pointer` name the FIRST
 * failing JSON pointer into `data` (for example `/title`), and `details.keyword` names the
 * keyword it failed. Changing a schema does not re-check
 * stored documents; each is checked the next time it is written.
 *
 * Only these keywords exist; any other is refused at submit by name. Semantics: a keyword for
 * another type is ignored (`minLength` on a number), `integer` is a number with no fraction,
 * lengths count code points, `pattern` is an UNANCHORED JavaScript regular expression with the
 * `u` flag, and `enum`/`const` compare JSON values. "First" is: `type`, `const`, `enum`, the
 * string, number and array keywords (`maxLength` before `pattern`), `items` element by element,
 * then `required` in declared order, then the object's own keys in ascending order.
 *
 * Bounds (the server's, refused at submit): at most 16 schemas nested in one another, 16384
 * bytes of JSON and 16 patterns per collection schema, and 32 patterns across all of the
 * manifest's collection schemas together; a `pattern` is at most 256 characters,
 * must compile, needs a `maxLength` of at most 1000 on the same schema, and must not backtrack
 * catastrophically; no `min*` above its `max*`. Not allowed on a `write: 'none'` collection
 * (REMOVED: read-only, no document bodies are written there). Mirrors the canonical schema's
 * `$defs.storageCollectionSchema`.
 */
export interface BlockStorageCollectionSchema {
  /** One type, or a non-empty list of them without repeats. */
  type?: BlockStorageSchemaType | BlockStorageSchemaType[];
  /** Property name → the schema its value must match. */
  properties?: Record<string, BlockStorageCollectionSchema>;
  /** Property names that must be present (own keys), checked in this order. */
  required?: string[];
  /** `false` refuses undeclared keys; a schema checks their values; `true` (the default) allows them. */
  additionalProperties?: boolean | BlockStorageCollectionSchema;
  /** One schema every array element must match. */
  items?: BlockStorageCollectionSchema;
  /** The allowed JSON values (at least one). */
  enum?: unknown[];
  /** The one allowed JSON value. */
  const?: unknown;
  /** In code points. */
  minLength?: number;
  /** In code points. Required, at most 1000, on any schema that declares `pattern`. */
  maxLength?: number;
  /** A JavaScript regular expression (`u` flag), unanchored, at most 256 characters. */
  pattern?: string;
  /** Inclusive. */
  minimum?: number;
  /** Inclusive. */
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  description?: string;
}

/**
 * The schema keyword of the one breaking change an `acknowledge`
 * {@link BlockStorageMigrationOp} accepts. `'required'` is not one: a newly required field can
 * only be covered by a `default`.
 */
export type BlockStorageMigrationKeyword =
  | 'type'
  | 'const'
  | 'enum'
  | 'minimum'
  | 'maximum'
  | 'minLength'
  | 'maxLength'
  | 'minItems'
  | 'maxItems'
  | 'pattern'
  | 'additionalProperties'
  | 'properties';

/**
 * One declarative MIGRATION op on a collection's stored documents (civitai/civitai#7661),
 * discriminated on `op`. Mirrors the canonical schema's `$defs.storageMigrationOp`.
 *
 * At submit, civitai.com compares the collection's `schema` with the previous approved
 * version's (statically; stored documents are never read) and refuses every BREAKING change
 * (a newly required property, a narrowed type / enum / const / bound / pattern,
 * `additionalProperties` closed, a declared property removed under
 * `additionalProperties: false`, or a schema added where there was none) that no op covers:
 *
 * - `default` covers a newly required property at `path`, setting `value` where the field is
 *   missing (its parent object exists). `value` must match the new schema there; at most 4096
 *   bytes of JSON. It is the only op that can cover a newly required property.
 * - `rename` covers a declared property removed under `additionalProperties: false`, at `from`.
 * - `remove` covers any breaking change at or under a field the new schema does not require.
 * - `erase` (civitai/civitai#10932) is a `remove` whose stored values are also deleted: it covers
 *   what `remove` covers and runs as `remove` does, and 30 days after the version is approved the
 *   platform deletes the field from the production documents still stored as they were written
 *   before that approval (a document it cannot place exactly is left as it was and reported).
 *   For a field whose values must not be kept. In a limited rollout: civitai.com refuses ANY
 *   `erase` at submit and approve unless the platform has enabled erase for the app (always on
 *   an app's first version); `remove` covers the same changes and keeps the values unserved.
 * - `acknowledge` covers exactly the one breaking change whose pointer EQUALS `path` (never a
 *   prefix) with that `keyword`, and changes nothing: documents that violate it are refused on
 *   their next write until reshaped. Its `path` may be `""` (the document root) and may use the
 *   segment `*` for a change inside `items` or an `additionalProperties` schema (`"/tags/*"`).
 *
 * The `path` / `from` / `to` of `default`, `rename`, `remove` and `erase` are JSON Pointers to
 * one field of a document's `data` (`"/meta/title"`): 1 to 15 non-empty segments, `~` written
 * `~0` and `/` written `~1`, no `*` segment. Every op is idempotent, and the fields `default`,
 * `rename`, `remove` and `erase` touch must be disjoint. Only the ops that cover a breaking
 * change of THIS version run, once, when it is approved; an op that covers nothing is reported
 * at submit and never runs.
 */
export type BlockStorageMigrationOp =
  | { op: 'default'; path: string; value: unknown }
  | { op: 'rename'; from: string; to: string }
  | { op: 'remove'; path: string }
  | { op: 'erase'; path: string }
  | { op: 'acknowledge'; path: string; keyword: BlockStorageMigrationKeyword };

/**
 * Optional, in a limited rollout: a new or changed hook is refused at submit, on
 * the git-push path and at approve unless the platform has enabled hooks for the
 * account that submitted the version; a hook kept exactly as approved is
 * accepted. A collection's permission hook: one ES module of the
 * bundle whose default export decides, for every write to the collection,
 * whether the write is allowed. It runs after the collection `schema` check,
 * never instead of it. Mirrors the canonical schema's
 * `$defs.storageCollectionHook`; this package adds no hook behaviour.
 *
 * Checked by the server, not by the schema: whether `file` is inside
 * `outputDir`, whether it exists in the bundle with this `sha256`, its size (one
 * self-contained module with no imports, at most 65536 bytes of UTF-8 text),
 * and two collections pinning one file with different digests.
 */
export interface BlockStorageCollectionHook {
  /**
   * The hook's relative path in the submitted bundle, shipped verbatim (a
   * committed source file, not a build output): `/`-separated segments, each
   * starting with a letter, digit, `_` or `-` and then letters, digits, `_`, `.`
   * or `-` (so no `.` or `..` segment, no hidden file, no leading `/`), ending
   * `.js` or `.mjs`, at most 200 characters, with no `node_modules` segment.
   * Pattern `^([A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.m?js$`.
   */
  file: string;
  /**
   * The SHA-256 of the file's bytes as 64 lowercase hex characters
   * (`^[0-9a-f]{64}$`). Submit, the git-push path and approve each refuse a
   * version whose file is missing or does not match it. One file used by several
   * collections must be pinned with the same digest in each.
   */
  sha256: string;
  /** The most milliseconds one call may take: an integer from 1 to 500. Omitted means 50. */
  timeoutMs?: number;
}

/**
 * Optional, in a limited rollout: a new or changed read hook is refused at
 * submit, on the git-push path and at approve unless the platform has enabled
 * read hooks for the account that submitted the version; a read hook kept
 * exactly as approved is accepted. A collection's read hook: one ES module of the bundle
 * whose default export `read(input)` shapes what a viewer is served when they
 * read the collection. A separate key from the write `hook`
 * ({@link BlockStorageCollectionHook}), with the same shape and the same file
 * rules. Mirrors the canonical schema's `$defs.storageCollectionReadHook`; this
 * package adds no read-hook behaviour.
 *
 * Not allowed beside `registry` (the registry export is read with no viewer);
 * the canonical refuses the pair. Allowed with `indexes`, but a read whose
 * filter or sort uses an index is refused with 400 `not_supported_here`.
 * Allowed on a viewer-keyed (`keyedBy`) collection.
 *
 * Checked by the server, not by the schema: whether `file` is inside
 * `outputDir`, whether it exists in the bundle with this `sha256`, its size (one
 * self-contained module with no imports, at most 65536 bytes of UTF-8 text),
 * and two hooks (write or read) pinning one file with different digests.
 */
export interface BlockStorageCollectionReadHook {
  /**
   * The read hook's relative path in the submitted bundle, shipped verbatim (a
   * committed source file, not a build output): `/`-separated segments, each
   * starting with a letter, digit, `_` or `-` and then letters, digits, `_`, `.`
   * or `-` (so no `.` or `..` segment, no hidden file, no leading `/`), ending
   * `.js` or `.mjs`, at most 200 characters, with no `node_modules` segment.
   * Pattern `^([A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*\.m?js$`.
   * Its default export is `read(input)`.
   */
  file: string;
  /**
   * The SHA-256 of the file's bytes as 64 lowercase hex characters
   * (`^[0-9a-f]{64}$`). Submit, the git-push path and approve each refuse a
   * version whose file is missing or does not match it. One file used by several
   * hooks (write or read) must be pinned with the same digest in each.
   */
  sha256: string;
  /**
   * The most milliseconds the read hook may take for the WHOLE PAGE of one
   * read: an integer from 1 to 500. Omitted means 50.
   */
  timeoutMs?: number;
}

/**
 * Optional, in a limited rollout: a new `extends` is refused at submit, on the
 * git-push path and at approve unless the platform has enabled extensions for
 * the account that submitted the version. The source of an EXTENSION collection: this private
 * collection's document under key `k` extends the viewer's document under the
 * same key `k` in `from`'s collection `collection`, and a reader merges the two
 * on read (the source's value wins a property both hold;
 * `@civitai/sdk`'s `app.storage.extended()`). The source is never written.
 *
 * Checked by the server, not by the schema: `storage.imports` must import
 * `collection` from `from` with access `'read'` (never `'readwrite'`); the
 * source must have an approved version declaring the collection, not
 * `exportable: false`, and not itself an extension; this collection's
 * `schema` may not declare a top-level property the source's also declares; at
 * most 4 collections may declare `extends`; and it cannot be added, removed or
 * changed on a collection any approved version declared. See
 * `KNOWN_GAPS['storage-extends-server-only-rules']`.
 */
export interface BlockStorageCollectionExtends {
  /** The source app's blockId (its slug): `^[a-z][a-z0-9-]{1,38}[a-z0-9]$`. */
  from: string;
  /** The source app's collection name: `^[a-z][a-z0-9_]{0,31}$`. */
  collection: string;
}

/**
 * A PRIVATE collection — a separate key space per viewer, read and written
 * only by that viewer. Carries none of the shared-only fields (`write`,
 * the removed `counters` and `marks`, `showAuthor`, `dailyWritesPerAuthor`,
 * `ownedModelVersions`, `registry`, `keyedBy`); the canonical
 * forbids them here. See {@link BlockStorageSharedCollectionDeclaration} for
 * the fields both kinds share.
 */
export interface BlockStoragePrivateCollectionDeclaration {
  /** See {@link BlockStorageSharedCollectionDeclaration.kind}. */
  kind?: 'docs' | 'log';
  /** Cannot be changed later: declare a new collection instead. */
  visibility: 'private';
  /** See {@link BlockStorageIndexes}. */
  indexes?: BlockStorageIndexes;
  /** RESERVED — see {@link BlockStorageSharedCollectionDeclaration.ttlSeconds}. */
  ttlSeconds?: number;
  /** RESERVED — see {@link BlockStorageSharedCollectionDeclaration.maxEntries}. */
  maxEntries?: number;
  /** See {@link BlockStorageSharedCollectionDeclaration.exportable}. */
  exportable?: boolean;
  /** See {@link BlockStorageCollectionSchema}. */
  schema?: BlockStorageCollectionSchema;
  /** See {@link BlockStorageSharedCollectionDeclaration.migrations}. */
  migrations?: BlockStorageMigrationOp[];
  /** Limited rollout — see {@link BlockStorageSharedCollectionDeclaration.hook}. */
  hook?: BlockStorageCollectionHook;
  /** Limited rollout — see {@link BlockStorageSharedCollectionDeclaration.readHook}. */
  readHook?: BlockStorageCollectionReadHook;
  /**
   * Optional, in a limited rollout: a new `extends` is refused at submit, on
   * the git-push path and at approve unless the platform has enabled extensions
   * for the account that submitted the version. Makes this collection an
   * EXTENSION of another app's collection; see
   * {@link BlockStorageCollectionExtends}. Private collections of kind
   * `'docs'` only (the canonical refuses it with `kind` `'log'`, and it does
   * not exist on a shared collection).
   */
  extends?: BlockStorageCollectionExtends;
}

/**
 * A SHARED collection — one key space for the whole app, read by every viewer
 * of the app, signed-out viewers included. `write` is REQUIRED on it.
 */
export interface BlockStorageSharedCollectionDeclaration {
  /**
   * `'docs'` (the default): documents with app-chosen or server-assigned keys
   * that can be updated in place. `'log'`: append-only entries, trimmed to
   * `maxEntries` per key space. RESERVED: civitai.com refuses `'log'` until log
   * collections are enabled, so declare `'docs'` or omit it.
   */
  kind?: 'docs' | 'log';
  /** Cannot be changed later: declare a new collection instead. */
  visibility: 'shared';
  /**
   * Who may create, update and delete documents.
   *
   * - `'own'` — eligible signed-in viewers create documents; only a document's
   *   author updates or deletes it. A vote, like or per-viewer entry is a
   *   viewer-keyed `'own'` collection (`keyedBy`).
   * - `'none'` — REMOVED (it existed for counters, which were removed):
   *   civitai.com refuses it on a collection that the app's previous approved
   *   version did not already declare with `'none'`, and serves a collection
   *   that keeps it READ-ONLY (nobody creates, updates or deletes its
   *   documents). Use `'own'` with `keyedBy` (a viewer-keyed collection)
   *   instead. Still typed so a manifest that already declares it compiles.
   * - `'anyone'` — RESERVED (refused at submit until enabled): eligible
   *   signed-in viewers update or delete any document.
   * - `'owner'` — RESERVED (refused at submit until enabled): only the app
   *   owner writes documents.
   *
   * `'own'` and `'anyone'` require the `apps:storage:publish` scope. Available
   * today: `'own'` (and `'none'` only where already declared, as above).
   */
  write: 'own' | 'anyone' | 'owner' | 'none';
  /**
   * Still typed so a manifest that already declares counters compiles; a declared one does
   * nothing. At most 8 distinct lowercase snake_case names (`^[a-z][a-z0-9_]{0,31}$`), never
   * `report`, and never a name also used by a mark.
   *
   * @deprecated REMOVED — use a viewer-keyed collection (`keyedBy`) instead. civitai.com serves
   * no counters: a declared one does nothing, and documents carry no counts. civitai.com refuses
   * a counter that the collection did not already declare in the app's previous approved
   * version; a collection may keep the counters it already declares (inert) or drop them.
   */
  counters?: string[];
  /**
   * Still typed so a manifest that already declares marks compiles; a declared one does
   * nothing. At most 8 distinct lowercase snake_case names. `report` is reserved and must NOT
   * be declared.
   *
   * @deprecated REMOVED — use a viewer-keyed collection (`keyedBy`) instead: each viewer's own
   * document is their vote or entry. To report a document, use the moderation report API.
   * civitai.com serves no marks: a declared one does nothing. civitai.com refuses a mark that
   * the collection did not already declare in the app's previous approved version; a
   * collection may keep the marks it already declares (inert) or drop them.
   */
  marks?: string[];
  /** See {@link BlockStorageIndexes}. */
  indexes?: BlockStorageIndexes;
  /**
   * When true, readers see each viewer-authored document's author USERNAME.
   * Default false. The numeric user id is never exposed either way.
   */
  showAuthor?: boolean;
  /**
   * RESERVED — refused at submit until expiring documents are enabled. The
   * default document lifetime in seconds, 60 to 31536000 (provisional bounds).
   */
  ttlSeconds?: number;
  /**
   * RESERVED — log collections are refused at submit. For `kind: 'log'` only:
   * the most entries kept per key space, 1 to 10000 (omitted means 10000).
   */
  maxEntries?: number;
  /**
   * RESERVED — refused at submit until per-collection write budgets are
   * enabled. The per-viewer daily create/update budget, 1 to 1000, for a
   * collection viewers write (`write` `'own'` or `'anyone'` only).
   */
  dailyWritesPerAuthor?: number;
  /**
   * `write` `'own'` collections only — the canonical refuses it under
   * `'anyone'`, `'owner'` and `'none'`, and on private collections. Fields of a
   * document's `data` that, when present, must hold the id of a Civitai model
   * version owned by the viewer writing the document — for example
   * `['/workflow/modelVersionId']` for a collection where viewers publish their
   * own workflows.
   *
   * 1 to 4 distinct pointers, each 1 to 4 segments of `/` then a letter or `_`
   * followed by up to 63 letters, digits or `_` (pattern
   * `^(/[A-Za-z_][A-Za-z0-9_]{0,63}){1,4}$`). A pointer names one field of
   * nested objects: it never indexes into an array, and a step through an
   * array or any other non-object finds nothing.
   *
   * On every create and update the server resolves each pointer in the new
   * `data`. An absent field is allowed. A present one must be a positive
   * integer naming a model version whose model the writer owns; anything else
   * — someone else's version, a missing or deleted one, a value that is not a
   * positive integer — is refused 403 `resource_not_owned`, with
   * `details.pointer` naming the field, before moderation and before any
   * write budget is spent. If the ownership lookup itself fails, the write is
   * refused 503 `service_unavailable` (retryable). Ownership is checked only
   * when a document is written: documents already stored keep the id if the
   * model later changes hands or is deleted.
   */
  ownedModelVersions?: string[];
  /**
   * Whether OTHER apps may reach this collection through their `storage.imports`,
   * with the viewer's consent (see {@link BlockStorageImport}). Default `true`;
   * `false` refuses every import of it with 403 `not_exportable`.
   */
  exportable?: boolean;
  /**
   * RESERVED — civitai.com refuses this field until publishing to registries
   * is enabled, so do not declare it yet. Shared collections only.
   * `'public'` publishes the collection's visible shared documents, read-only,
   * to every registry that follows Civitai's apps, as entities of the
   * collection's schema; hidden documents and every private document never
   * leave. Absent (the default): the collection is not published. A moderator
   * sees the change at review.
   */
  registry?: 'public';
  /**
   * Viewer-keyed documents — what replaces the removed `counters` and `marks`: each viewer's
   * own document is their vote or entry, counted by listing. `write` `'own'` collections only,
   * never with `kind` `'log'`, and never beside the removed `counters` or `marks` — the canonical
   * refuses it under `'anyone'`, `'owner'` and `'none'`, on log and private
   * collections, and with either of those fields.
   *
   * The server derives each document's key from the signed-in viewer, so each
   * viewer has at most one document (`'viewer'`) or at most one per parent key
   * the app names (`'parent+viewer'`), and no viewer can write another's. The
   * app reads and writes it at `/:collection/@me` or `/:collection/@me/:parent`,
   * where a parent is 1 to 96 characters of `A-Z`, `a-z`, `0-9`, `.`, `_` or
   * `-` (not only dots); a `'parent+viewer'` key is `<parent>:<digest>`, so
   * listing with `keyPrefix=<parent>:` returns one parent's documents. Writing
   * such a collection by key, creating in it and publishing into it are
   * refused.
   *
   * Cannot be added, removed or changed on a collection any approved version
   * declared: declare a new collection instead. That is checked at submit, not
   * by `defineBlock` — see `KNOWN_GAPS['storage-keyedBy-immutable']`.
   */
  keyedBy?: 'viewer' | 'parent+viewer';
  /**
   * The schema every document's `data` must match — see {@link BlockStorageCollectionSchema}.
   * Not allowed with the removed `write` `'none'` (no document bodies are written there).
   */
  schema?: BlockStorageCollectionSchema;
  /**
   * 1 to 32 ops applied to the documents ALREADY STORED when this version is approved, for a
   * `schema` change that would otherwise leave them unwritable — see
   * {@link BlockStorageMigrationOp}. Not allowed with the removed `write` `'none'`.
   */
  migrations?: BlockStorageMigrationOp[];
  /**
   * Optional, in a limited rollout: a new or changed hook is refused at submit,
   * on the git-push path and at approve unless the platform has enabled hooks
   * for the account that submitted the version; a hook kept exactly as approved
   * is accepted. A permission hook that decides, for every
   * write to this collection, whether it is allowed — see
   * {@link BlockStorageCollectionHook}. Allowed on every collection kind,
   * private and shared alike.
   */
  hook?: BlockStorageCollectionHook;
  /**
   * Optional, in a limited rollout: a new or changed read hook is refused at
   * submit, on the git-push path and at approve unless the platform has enabled
   * read hooks for the account that submitted the version; a read hook kept
   * exactly as approved is accepted. A read hook that shapes what a viewer is served when
   * they read this collection — see {@link BlockStorageCollectionReadHook}.
   * Allowed on every collection kind, but never beside `registry` (the
   * canonical refuses the pair).
   */
  readHook?: BlockStorageCollectionReadHook;
}

/**
 * One collection declaration — see {@link BlockManifestV1.storage}.
 * Discriminated on `visibility`, mirroring the canonical's `if visibility is
 * "shared" then write is required, else no shared-only field` rule. Mirrors the
 * canonical schema's `storage.collections.*`.
 */
export type BlockStorageCollectionDeclaration =
  | BlockStoragePrivateCollectionDeclaration
  | BlockStorageSharedCollectionDeclaration;

/**
 * One entry of the manifest's `storage.imports` (civitai/civitai#7494): collections of
 * ANOTHER app this app reaches as the viewer — for example a fork reading and writing its
 * parent's data. The SDK reaches one with `app.storage.collection(name, { from })`.
 *
 * Through an import the app acts AS THE VIEWER IN THE SOURCE APP: a private collection
 * gives that viewer's own documents, a shared one reads as the source shows it to them,
 * writes follow the source collection's write policy and schema, and usage counts against
 * the source app's ceilings. Nothing is reached until the viewer grants it: declaring any
 * import requires the sensitive, consent-gated `apps:storage:import` scope with a
 * `scopeJustifications` entry (and `apps:storage`), and the viewer's consent is recorded
 * per (viewer, this app, source app). A source collection declared `exportable: false`
 * refuses every import.
 *
 * Limits (the canonical's): at most 8 imports, one per source, never this app itself.
 */
export interface BlockStorageImport {
  /** The source app's blockId (`^[a-z][a-z0-9-]{1,38}[a-z0-9]$`, 3 to 40 characters). */
  from: string;
  /** 1 to 16 distinct names of collections the source declares. */
  collections: string[];
  /**
   * `'read'`: reads only; every write and report is refused (`write_policy`).
   * `'readwrite'`: also writes, under the source collection's own write policy. A write
   * or report in one of the source's SHARED collections also needs the viewer's own
   * `apps:storage:publish` grant IN THE SOURCE APP; a private collection needs only the
   * import grant.
   */
  access: 'read' | 'readwrite';
}

/**
 * The manifest's `storage` object — see {@link BlockManifestV1.storage}.
 * Mirrors the canonical schema's `storage`; no other key is allowed.
 *
 * It declares `collections` (this app's own), `imports` (other apps'), or both.
 * AT LEAST ONE is required, which this type does not express: each is optional
 * here, and the canonical schema (so `defineBlock`) refuses a `storage` with
 * neither.
 */
export interface BlockStorageDeclaration {
  /**
   * Collection name → declaration. At least 1 and at most 16 collections. A
   * collection name is lowercase snake_case: a letter, then up to 31 of `a-z`,
   * `0-9` or `_` (`^[a-z][a-z0-9_]{0,31}$`). Renaming a collection, or changing
   * its visibility, is a NEW collection: the old one's documents are not
   * carried over.
   */
  collections?: Record<string, BlockStorageCollectionDeclaration>;
  /** Other apps' collections this app reaches as the viewer, 1 to 8 entries. See {@link BlockStorageImport}. */
  imports?: BlockStorageImport[];
}

/**
 * One entry of a manifest's `goods[]`. Mirrors the canonical schema exactly;
 * `id`, `title` and `priceBuzz` are required there and so are they here.
 *
 * 🔴 DECLARED BEFORE `BlockManifestV1`'S DOCBLOCK ON PURPOSE. Inserting an
 * interface BETWEEN a docblock and the declaration it documents does not just
 * look untidy — `tsc` emits both comments onto THIS interface in
 * `dist/blocks/types.d.ts` and leaves `BlockManifestV1` undocumented, so the
 * published types told a reader that "only `blockId`, `version`, `name`,
 * `contentRating` and `scopes` are required" about a type with three fields and
 * different requirements. Keep any new sibling above this comment or below
 * `BlockManifestV1`.
 */
export interface BlockManifestGood {
  /** Lowercase alphanumeric with `-`/`_`, at most 64 chars. Colon-free, because it is composed into a redis key and a ledger external id. */
  id: string;
  /** At most 80 chars. */
  title: string;
  /** At most 500 chars. */
  description?: string;
  /**
   * Whole Buzz, minimum 2 — at a price of 1 the owner's floored 70% share is
   * ZERO, so the app would sell an item and earn nothing from it, permanently.
   */
  priceBuzz: number;
  /**
   * What the entitlement grants. `app_unlock` marks a one-time unlock of the app
   * itself; it is RECORDED identically today and the platform does not yet act
   * on it, so declaring it buys nothing unless you intend that later behaviour.
   *
   * 🔴 `app_unlock` carries THREE extra rules the platform validator enforces and
   * this schema does not express: `priceBuzz` at most 5000 (not the 50000 the
   * `priceBuzz` bound allows), at most ONE `app_unlock` good per manifest, and a
   * mandatory `justification`. Local validation passing is necessary, not
   * sufficient — see the canonical schema's `kind` description.
   */
  kind?: 'good' | 'app_unlock';
  /**
   * Why this good exists, shown to the moderator at review and never to the
   * viewer. REQUIRED when `kind` is `'app_unlock'`: adding an unlock turns a free
   * app into a paid one, and because an unlock does not require the sensitive
   * `goods:purchase:self` scope, this is what makes that a reviewed decision
   * rather than a diff nobody was pointed at. Optional for an ordinary good.
   * Review metadata only — unlike `payload` it is never copied onto an
   * entitlement, and the platform does not verify the claim. At most 500 chars.
   */
  justification?: string;
  /** Opaque app payload, carried verbatim onto the entitlement. Never interpreted by the platform. */
  payload?: Record<string, unknown>;
}

/**
 * v1 manifest shape. Mirrors `schemas/app-block/v1.json` — keep them in sync.
 *
 * REQUIRED HERE = REQUIRED THERE. Only `blockId`, `version`, `name`,
 * `contentRating` and `scopes` are required, because those are exactly the five
 * entries in the canonical schema's `required` array. Before #330 this
 * interface required eleven (including `appId`, which the canonical does not
 * declare at all, and `iframe.src`, which the platform REFUSES), so the type
 * itself rejected every manifest the starters ship.
 */
export interface BlockManifestV1 {
  /**
   * Optional JSON-Schema reference. The canonical types it as a plain string
   * and its own description says it is "ignored by the platform validator", so
   * `defineBlock` does NOT constrain the value — point it at a vendored copy or
   * a preview draft if that is what your editor needs. Until #330 a mismatch
   * was a hard throw, which (once the gate was wired into Vite) failed the
   * build on a field the server provably ignores.
   *
   * The union below is an AUTOCOMPLETE NUDGE, not a rule: `string & {}` keeps
   * the literal visible in editor suggestions while still admitting any string.
   */
  $schema?: 'https://civitai.com/schemas/app-block/v1.json' | (string & {});
  /**
   * NOT a canonical manifest property, and NOT validated. Nothing reads it: the
   * canonical does not forbid extra top-level keys, so the server ignores this
   * one, and the Go `civitai` CLI identifies an app by the manifest's
   * `blockId` (its `app submit` keys the submission on it). There is no
   * separate app-id file either — an earlier version of this comment pointed at
   * a `civitai.app.json`, which no current tool reads. Scaffolds that still
   * carry `"app_REPLACE_ME"` here are carrying an inert key.
   */
  appId?: string;
  blockId: string;
  version: string;
  /** Human-readable display name. Non-empty; the canonical imposes NO length cap. */
  name: string;
  /** Canonical enum — `block` is the only member. */
  type?: 'block';
  /** Optional (page-only apps declare none). Canonical cap: 16 entries. */
  targets?: ManifestTarget[];
  scopes: string[];
  /**
   * Optional per-scope justification: a map of scope-id → free-text rationale
   * (WHY the app needs that permission), shown to the moderator during review.
   * Backward-compatible — omit it and the manifest stays valid; `scopes` is
   * unchanged. Every key MUST be a scope also present in `scopes`; each value is
   * a non-empty string of at most 500 chars. Captures the developer's STATED
   * rationale only — the platform does not verify the claims. Kept in lockstep
   * with the canonical schema's `scopeJustifications` (civitai #3195).
   */
  scopeJustifications?: Record<string, string>;
  /**
   * Optional DIGITAL GOODS catalog — entitlements the platform sells to a viewer
   * for Buzz on this app's behalf. Manifest-governed and REVIEW-GATED: the
   * catalog a moderator approves is the catalog that can be sold, and changing a
   * price means shipping a new version and being re-reviewed.
   *
   * Declaring goods is not by itself permission to sell — the manifest must also
   * carry `goods:purchase:self` in `scopes`.
   *
   * 🔴 THE TYPE WAS ABSENT WHILE THE SCHEMA PROPERTY EXISTED, so `defineBlock`'s
   * documented inline-literal form rejected a `goods` declaration with TS2353
   * even though Ajv accepted the same manifest from a JSON file. Nothing could
   * catch that: there is a vendored-schema↔`BLOCK_SCOPES` cross-check but no
   * schema-properties↔interface-keys check, and the repo's manifest tests cast.
   * Kept in lockstep with the canonical schema's `goods`.
   */
  goods?: BlockManifestGood[];
  /**
   * Optional CUSTOM EVENTS declaration. `events` names every event the app may
   * send and the properties each event may carry. Manifest-governed and
   * REVIEW-GATED: the declaration a moderator approves is the only one the
   * platform accepts events against, so a reviewer can see what the app tracks.
   *
   * Properties are typed `enum` (a declared list of string values), `number` or
   * `boolean` ONLY — free-text strings are deliberately not supported, so a
   * string that is not one of an enum's declared values will never be recorded.
   * That is what keeps prompts, emails and usernames out of string properties.
   * Owners see aggregates only, never individual events.
   *
   * Limits (the canonical schema's, which this type cannot express): event and
   * property names match `^[a-z][a-z0-9_]{0,63}$`; at most 50 events and 10
   * properties per event; an enum declares 1 to 50 distinct non-empty values of
   * at most 64 code points; a `description` is at most 200 code points. The
   * platform's manifest validator is authoritative. Kept in lockstep with the
   * canonical schema's `analytics`.
   */
  analytics?: BlockAnalyticsDeclaration;
  /**
   * Optional APP STORAGE declaration — every collection of JSON documents the
   * app keeps, and who may read and write each one. Manifest-governed and
   * REVIEW-GATED: a collection not declared here does not exist at runtime.
   *
   * Declaring any collection requires the `apps:storage` scope; a shared
   * collection viewers write (`write` `'own'` or `'anyone'`) also requires the
   * sensitive, consent-gated `apps:storage:publish` scope with a
   * `scopeJustifications` entry; declaring any `imports` (another app's
   * collections, see {@link BlockStorageImport}) requires the sensitive,
   * consent-gated `apps:storage:import` scope with a `scopeJustifications`
   * entry; and requesting any of these scopes with nothing here for it to
   * reach is rejected. Those couplings, and the RESERVED features
   * (`kind: 'log'`, `ttlSeconds`, `dailyWritesPerAuthor`, `write` `'anyone'` /
   * `'owner'`), are enforced by the platform's manifest validator at submit,
   * not by `defineBlock` — see `KNOWN_GAPS['storage-server-only-rules']`.
   *
   * This TYPES the declaration only. Storage is not yet enabled on civitai.com
   * (its routes answer `503 storage_disabled`); the published schema and the Go
   * CLI already accept the field. Kept in lockstep with the canonical schema's
   * `storage`.
   */
  storage?: BlockStorageDeclaration;
  /** Optional; the canonical declares no required sub-field. */
  iframe?: ManifestIframe;
  /** Full-page surface descriptor (W10). */
  page?: ManifestPage;
  /**
   * The app's shipped `index.html` paints its own loading state inside `#root`,
   * so the full-page run host stands down its branded overlay. Only declare it
   * if the markup really exists — with the overlay gone, an empty `#root` is a
   * blank iframe for the whole load.
   */
  bootSkeleton?: boolean;
  /**
   * Per-field settings declaration the platform validates user input
   * against AND renders the publisher/viewer settings UI from. v0 shape;
   * see {@link ManifestSettings}.
   */
  settings?: ManifestSettings;
  contentRating: ContentRating;
  /**
   * Optional marketplace category for the app's `/apps` store listing. When
   * present it flows to the listing automatically on moderator-approve (only
   * when a mod has not already curated one). Omit to let a moderator
   * categorise. One of {@link BlockCategory} — kept in lockstep with the
   * canonical schema's `category` enum and MARKETPLACE_CATEGORIES on the server.
   */
  category?: BlockCategory;
  /**
   * Optional one-line pitch shown under the app's name on its `/apps` store card
   * + detail page. Manifest-governed: it flows to the store listing on
   * moderator-approve and is re-synced from the manifest on every subsequent
   * approved version — for an ON-SITE app the manifest is the ONLY surface that
   * sets it. Omit it and the store simply shows no tagline. Capped at
   * {@link BLOCK_TAGLINE_MAX_LENGTH} (140) characters, the same bound off-site
   * listings use, so both store kinds render the same slot. Kept in lockstep with
   * the canonical schema's `tagline` (civitai #3441). NOTE the canonical counts
   * the RAW string while the server measures the trimmed one, and `defineBlock`
   * takes the canonical's verdict — so trim before you count.
   */
  tagline?: string;
  /**
   * Optional PUBLIC source-repository link rendered as a `Source` row on the
   * app's store detail page. `https://` root URL on github.com, gitlab.com or
   * codeberg.org, at most 200 chars. `defineBlock` mirrors the canonical's
   * COARSE pattern; the server applies stricter per-segment rules, so passing
   * locally is necessary, not sufficient.
   */
  repository?: string;
  /**
   * Optional PUBLIC issue-tracker / support link, rendered as a `Support` row
   * on the app's store detail page. A URL string only (the npm-style
   * `{ url, email }` object is refused), `https://`, at most 200 chars, any
   * host. `defineBlock` mirrors the canonical's COARSE pattern; the server also
   * refuses embedded credentials and a port, so passing locally is necessary,
   * not sufficient.
   */
  bugs?: string;
  preview?: ManifestPreview;
  promotionEligible?: boolean;
  /** Optional; dot-separated integers (e.g. `"1"` or `"1.0"`). Informational. */
  minApiVersion?: string;
  /**
   * Author-declared mode preference. `hybrid` is a manifest-only hint that
   * the host resolves to a concrete `iframe` | `inline` value before sending
   * `BLOCK_INIT` — that's why `BlockInitPayload.renderMode` is narrower.
   */
  renderMode?: 'iframe' | 'inline' | 'hybrid';
  /**
   * Which credential the host hands the block. OPTIONAL, and the canonical does
   * NOT list it in `required`: omitting it means `"block-token"` — the
   * block-scoped JWT that `BLOCK_INIT` already carries. `"oauth"` opts the block
   * into a real OAuth access token for its own `OauthClient`, accepted unchanged
   * by `/api/v1`, the orchestrator and the MCP. Kept in lockstep with the
   * canonical schema's `auth` enum; `defineBlock` derives the runtime check from
   * the vendored schema, so the two cannot disagree on the accepted values.
   */
  auth?: 'block-token' | 'oauth';
  /**
   * Config-as-code: the command the platform runs to build the static bundle.
   * One of an allowlisted set (`npm|pnpm|yarn run <script>`, `vite build`,
   * `npx vite build`). When set, `outputDir` is REQUIRED.
   */
  buildCommand?: string;
  /** Directory `buildCommand` emits into. Safe relative path; required with `buildCommand`. */
  outputDir?: string;
  /** Allowlist of settings keys exposed to anonymous viewers. Max 32 keys, 64 chars each. */
  publicSettingsKeys?: string[];
  /** Optional v2 surface — a public `https://` URL to a hosted asset bundle. */
  assetBundleUrl?: string;
  assetBundle?: { url: string | null; sha256: string | null };
  /**
   * SERVER-OWNED — the platform assigns the trust tier during review. Typed
   * `never` so setting it is a compile error; `defineBlock` rejects it at
   * runtime too.
   */
  trustTier?: never;
}

export type BlockManifest = BlockManifestV1;

// ============================================================
// Buzz self-read + wildcard-pack bridge result types
// ============================================================

/**
 * One buzz-transaction row as the host projects it for a block, on the wire in
 * `BUZZ_TRANSACTIONS_RESULT`.
 *
 * Mirrors civitai/civitai's `projectBlockBuzzTransaction`
 * (`src/server/services/blocks/block-buzz-read.projection.ts`) — keep in
 * lockstep. The host deliberately STRIPS the sensitive fields the raw ledger
 * carries: `details` is allowlisted to the entity-attribution keys (the
 * passthrough — incl. `stripePaymentIntentId` — is dropped), and
 * `externalTransactionId` is nulled by the host on EVERY block-facing row
 * (default-deny; civitai/civitai #3192) — the field stays on the wire for
 * shape-compat but is always `null` for blocks.
 *
 * DATE WIRE CAVEAT: `date` is documented as ISO-8601 to match the SDK's
 * wire convention, BUT the host currently forwards the raw tRPC `result` over a
 * structured-clone `postMessage` (it does NOT `.toISOString()`-map it the way
 * the removed `SHARED_LIST` bridge did), so at runtime `date` arrives as a `Date`
 * INSTANCE. The block-side guard + `useBuzzTransactions` hook tolerate BOTH a
 * `Date` and an ISO string (rehydrating to `Date`), so either representation
 * round-trips correctly. See `civitai-blocks-react`'s `isValidBuzzTransactionsResult`.
 */
export interface BlockBuzzTransaction {
  /** ISO-8601 on the wire (a `Date` instance at runtime today — see the caveat above). */
  date: string;
  /** The `TransactionType` enum NAME (e.g. `'Tip'`, `'Purchase'`), never the numeric value. */
  type: string;
  amount: number;
  fromAccountId: number;
  toAccountId: number;
  /** Buzz pool name (e.g. `'yellow'`, `'blue'`, `'cashSettled'`). */
  fromAccountType: string;
  toAccountType: string;
  description?: string | null;
  /**
   * Entity-attribution fields ONLY — the host allowlists these five keys and
   * drops every passthrough key (incl. `stripePaymentIntentId`).
   */
  details?: {
    user?: string;
    entityId?: number;
    entityType?: string;
    url?: string;
    toAccountType?: string;
  } | null;
  /** Always `null` for blocks — the host nulls it on every row (default-deny; #3192). Present for wire-compat. */
  externalTransactionId: string | null;
  fromUser?: { id: number; username: string | null };
  toUser?: { id: number; username: string | null };
}

/**
 * One all-pool balance row on the wire in `BUZZ_ACCOUNTS_RESULT`. Mirrors
 * civitai/civitai's `blocks.getMyBuzzAccounts` projection (`{ accountType,
 * balance }` for each pool in `blockBuzzAccountTypes` — the three spendable pools
 * PLUS the creator payout pools) — keep in lockstep.
 */
export interface BlockBuzzAccount {
  /** Buzz pool name — a spendable pool or a creator payout pool. */
  accountType: string;
  balance: number;
}

/**
 * One model-version's generation-compensation row for the month containing the
 * requested `date`, on the wire in `DAILY_COMPENSATION_RESULT`. Mirrors
 * civitai/civitai's `getDailyCompensationRewardByUser`
 * (`src/server/services/buzz.service.ts`) — keep in lockstep. `data` totals are
 * Buzz; `cashData` totals are in pennies (`cashCents` is their sum). The
 * per-day `createdAt` is a `YYYY-MM-DD` day-string (NOT a full ISO timestamp),
 * so — unlike a transaction's `date` — it is NOT rehydrated to a `Date`.
 */
export interface BlockDailyCompensationResource {
  id: number;
  name: string;
  modelName: string;
  /** Per-day Buzz totals; `createdAt` is a `YYYY-MM-DD` day-string. */
  data: Array<{ createdAt: string; total: number }>;
  /** Per-day cash totals in pennies; `createdAt` is a `YYYY-MM-DD` day-string. */
  cashData: Array<{ createdAt: string; total: number }>;
  totalSum: number;
  cashCents: number;
}

/**
 * The signed-in viewer as the host projects it for a block on the wire in
 * `VIEWER_RESULT` (the host-mediated `GET_VIEWER` self-read).
 *
 * Mirrors civitai/civitai's `blocks.getMyViewer` projection
 * (`src/server/routers/blocks.router.ts`, PR #3152) — keep in lockstep. Distinct
 * from the BLOCK_INIT-embedded {@link ViewerInfo}: `status` is the narrow
 * spendable/mutable pair (`'active' | 'muted'` — a `banned` viewer can't read at
 * all, so the read fails rather than returning `status: 'banned'`). The read is
 * token-bound: only a signed-in viewer resolves; an anonymous / banned token
 * comes back as the `VIEWER_RESULT` free-text `error` instead.
 *
 * NULLABILITY: both `username` and `buzzBudget` are present-but-NULLABLE, not
 * omitted. The host returns `username: null` for a viewer with no handle and
 * `buzzBudget: null` when the block token lacks the budget claim — the fields are
 * always present on a success reply. Consumers (and the trust-boundary guard)
 * MUST accept `null` for both; the block handles the null case.
 */
export interface BlockViewer {
  id: number;
  username: string | null;
  status: 'active' | 'muted';
  /** The viewer's current Buzz budget, or `null` when the token lacks the claim. */
  buzzBudget: number | null;
  /** The viewer's avatar — see {@link ViewerImage}. Absent from a host that predates it. */
  image?: ViewerImage;
}

/**
 * The DISCRIMINATED error enum a `WILDCARD_PACK_RESULT` carries on failure —
 * mirror civitai/civitai's `WildcardPackErrorCode`
 * (`src/components/AppBlocks/wildcardPackParse.ts`) EXACTLY. Unlike the buzz
 * bridges' free-text `error`, the wildcard bridge's error is one of these five
 * codes: `not-found`/`forbidden` (the resolve proc's gates), `too-large` (the
 * pre-download or inflation cap), `parse-failed` (fetch/unzip/parse/abort), and
 * `busy` (host-side per-tab concurrency backpressure — the block should retry).
 */
export type BlockWildcardPackErrorCode =
  | 'not-found'
  | 'forbidden'
  | 'too-large'
  | 'parse-failed'
  | 'busy';

/**
 * A parsed wildcard pack the host resolves + fetches + unzips + parses AS THE
 * USER and returns on `WILDCARD_PACK_RESULT`. Mirrors civitai/civitai's
 * `ResolveWildcardPackResult` `meta` + `maturity` spread with the parsed prompt
 * lists (`src/server/services/wildcard-pack.service.ts` +
 * `src/components/AppBlocks/PageBlockHost.tsx`) — keep in lockstep. `lists` maps
 * each list name (`clothing/tops`) to its options; `truncated`/`truncatedLists`
 * flag caps that were hit (anti-zip-bomb / result caps); `maturity` is the
 * viewer's authoritative ceiling.
 */
export interface BlockWildcardPack {
  modelId: number;
  modelVersionId: number;
  modelName: string;
  versionName: string;
  creatorUsername: string | null;
  /** List name → its options (e.g. `{ 'clothing/tops': ['tee', 'hoodie'] }`). */
  lists: Record<string, string[]>;
  /** True when ANY cap (entries / bytes / options / chars / yaml traversal) was hit. */
  truncated: boolean;
  /** The names of the lists whose OWN options were capped/char-truncated. */
  truncatedLists: string[];
  maturity: {
    /** The viewer's authoritative browsing-level ceiling (flag bitmask). */
    browsingLevel: number;
    /** True when that ceiling permits no mature content. */
    sfwOnly: boolean;
  };
}

// ============================================================
// Resource-file bridge result types (GET_RESOURCE_FILE)
// ============================================================

/**
 * The CLOSED error set a `RESOURCE_FILE_RESULT` carries on failure
 * (civitai/civitai-app-starters#664). Like {@link BlockWildcardPackErrorCode} it
 * is a discriminated code, never free text. What each code covers is the host's
 * behaviour in civitai/civitai#6818 (`resource-file.service.ts`,
 * `resourceFileParse.ts`, `resourceFileHost.ts`):
 *
 * - `not-found` — every refusal of the resolve step except maturity: no such
 *   version; not a `Workflows`/`ComfyWorkflows` version; no such file, or (for a
 *   non-owner) the file is not `Public`; the site's download gate, evaluated
 *   WITHOUT moderator rights, refuses it; an unpublished draft (the owner's own
 *   included); an early-access or paid version for anyone but its owner (buyers
 *   included); downloads disabled for anyone but the owner; and, for anyone but
 *   the owner (moderators included), a POI model or a model or version whose
 *   availability is not open (`Public` or `Unsearchable`), e.g. `Private`.
 * - `forbidden` — the version passes every gate above but is above the viewer's
 *   maturity ceiling on this site (checked AFTER the download gate, so a version
 *   the viewer cannot download never reveals its rating); or the app is running
 *   in review preview, which refuses before resolving anything.
 * - `unauthorized` — the viewer is signed out.
 * - `too-large` — the file's advertised size, its `Content-Length` or the body
 *   as it streams is over 32 MB; or no entry could be returned and at least one
 *   was dropped by a size cap (4 MB per entry, 16 MB inflated in total) — so a
 *   single `.json` over 4 MB is `too-large`.
 * - `parse-failed` — not a `.json` or `.zip`, a corrupt zip, or no JSON entry
 *   that could be read and parsed. ALSO the host's catch-all: a network error, a
 *   non-OK fetch, no answer within the host's 110 s deadline, a transient storage
 *   failure in the resolve step, or any other server error. So it can be
 *   transient, and one retry is reasonable. It is also the `dev:live` reply,
 *   which cannot serve this bridge.
 * - `busy` — the tab already has 3 resource-file requests in flight; retry.
 * - `rate-limited` — the viewer's 30-a-minute budget is spent; retry later.
 */
export type BlockResourceFileErrorCode =
  | 'not-found'
  | 'forbidden'
  | 'unauthorized'
  | 'too-large'
  | 'parse-failed'
  | 'busy'
  | 'rate-limited';

/**
 * How the host classified one parsed JSON entry: `api` when every top-level
 * value has `class_type` and `inputs` (the ComfyUI API format), `ui` when it has
 * a `nodes` array (the ComfyUI UI/editor format), otherwise `unknown`.
 */
export type BlockResourceFileEntryFormat = 'ui' | 'api' | 'unknown';

/** Which file the host served, and what it belongs to. */
export interface BlockResourceFileMeta {
  modelId: number;
  modelVersionId: number;
  /** The file the host picked (or the `fileId` the request named). */
  fileId: number;
  fileName: string;
  modelName: string;
  versionName: string;
  creatorUsername: string | null;
}

/** One parsed JSON document out of the file. */
export interface BlockResourceFileEntry {
  /** The entry's path inside the archive, or the file name for a plain `.json`. */
  path: string;
  format: BlockResourceFileEntryFormat;
  /** The parsed JSON, as-is. Check `format` before reading it as a graph. */
  graph: unknown;
}

/**
 * A resource file the host resolved, fetched, unzipped and parsed AS THE VIEWER
 * and returned on `RESOURCE_FILE_RESULT`. A plain `.json` file gives one entry;
 * a `.zip` gives one per `.json` entry (other entries, `__MACOSX/` and dot-files
 * are skipped and do not count), at most 20. `truncated` is true when a JSON
 * entry was dropped: past the 20, over the 4 MB per-entry or 16 MB total inflate
 * cap, unreadable, or not valid JSON.
 */
export interface BlockResourceFile {
  meta: BlockResourceFileMeta;
  entries: BlockResourceFileEntry[];
  truncated: boolean;
}

// ============================================================
// App generator SUBQUEUE (QUERY_APP_WORKFLOWS / CANCEL_APP_WORKFLOW)
// ============================================================

/**
 * One result image on an {@link AppWorkflow}. Mirrors civitai/civitai's
 * `AppWorkflowImage` projection (`src/server/services/blocks/workflow.service.ts`,
 * PR #3164) — keep in lockstep. Only `available` blobs with a non-null url are
 * surfaced by the host (pending/blocked blobs are dropped rather than handing the
 * block dead links). `width`/`height` are `null` until the orchestrator populates
 * them; `nsfwLevel` is the numeric civitai browsing-level bitflag (1/2/4/8/16),
 * `null` for an unrated blob.
 */
export interface AppWorkflowImage {
  url: string;
  width: number | null;
  height: number | null;
  nsfwLevel: number | null;
}

/**
 * The clean, wire-stable projection of ONE orchestrator workflow in the calling
 * app's own generator SUBQUEUE — what `QUERY_APP_WORKFLOWS` / `CANCEL_APP_WORKFLOW`
 * return. Mirrors civitai/civitai's `AppWorkflow` / `projectAppWorkflow`
 * (`src/server/services/blocks/workflow.service.ts`, PR #3164) EXACTLY — KEEP IN
 * LOCKSTEP; a drift here silently strands the reply's transport validator.
 *
 * The host deliberately DROPS every internal/sensitive workflow field (steps,
 * params, prompts, resources, tokens, transactions, metadata, tags) so a block
 * can never read generation internals of a queue it only owns by tag.
 *
 *   status:    the block-contract status — the orchestrator's
 *              `unassigned`/`preparing`/`scheduled` all collapse to `pending`.
 *   images:    only `available` blobs with a non-null url (see {@link AppWorkflowImage}),
 *              RESTRICTED outputs excluded. A convenience view, NOT for indexing:
 *              `imageIndexes` / `imageIndex` are positions in `outputs`.
 *   cost:      the workflow's realized/estimated buzz total, or `null` when absent.
 *   createdAt: ISO-8601 string.
 */
export interface AppWorkflow {
  workflowId: string;
  status: 'pending' | 'processing' | 'succeeded' | 'failed' | 'expired' | 'canceled';
  images: AppWorkflowImage[];
  cost: number | null;
  /** ISO-8601. */
  createdAt: string;
  /**
   * The Civitai model a training run in this workflow was published as —
   * present once the viewer has started or finished publishing it through the
   * model wizard. Same shape and meaning as
   * {@link BlockWorkflowSnapshot.publishedModel}.
   *
   * 🔴 REQUIRES A HOST VERSION THAT EMITS IT. Absent on older hosts, and on
   * every workflow nobody has published.
   */
  publishedModel?: BlockPublishedModel;
  /**
   * The epochs of a pass-through `training` / `imageResourceTraining` step in
   * this workflow that produced a checkpoint. Same shape and rule as
   * {@link BlockWorkflowSnapshot.trainedEpochs}: only runs whose training
   * moderation status is approved are listed, the checkpoint itself is not
   * exposed, and the field is OMITTED when there are no epochs to list. Lets a
   * block offer "publish epoch n" from its queue without polling each run.
   *
   * 🔴 REQUIRES A HOST VERSION THAT EMITS IT. Absent on older hosts — treat
   * absence as "unknown", not as "no checkpoint".
   */
  trainedEpochs?: BlockTrainedEpoch[];
  /**
   * Labels for the 3D models among this workflow's {@link AppWorkflow.images} —
   * same shape and rule as {@link BlockWorkflowSnapshot.model3dOutputs}: every
   * labelled `url` is also an entry of `images`, and the field is OMITTED when
   * there are none (and on hosts that predate it).
   */
  model3dOutputs?: BlockModel3dOutput[];
  /**
   * Every available output, restricted ones IN POSITION — same value and rules
   * as {@link BlockWorkflowSnapshot.outputs}. THIS is the index space of
   * `imageIndexes` / `imageIndex`; a restricted output is not in
   * {@link AppWorkflow.images}, which is not.
   *
   * 🔴 REQUIRES A HOST VERSION THAT EMITS IT. Absent on older hosts.
   */
  outputs?: BlockWorkflowOutput[];
  /** Same value and rule as {@link BlockWorkflowSnapshot.ratingPending}. */
  ratingPending?: true;
}

// ============================================================
// Gated per-viewer image read (GET_IMAGES_BY_IDS / IMAGES_RESULT)
// ============================================================

/**
 * Per-viewer gated projection of ONE image returned by `GET_IMAGES_BY_IDS`
 * (`IMAGES_RESULT`). The host applies the REQUESTING VIEWER's browsing-level
 * clamp server-side, so the shape a viewer receives depends on THEIR ceiling:
 *
 *  - `status: 'visible'` — the viewer may see the pixels. TWO shapes live under
 *    this one status:
 *      · a RATED image — the full moderated projection
 *        (`nsfwLevel`/`contentRating`/`url`, plus `width`/`height` for layout);
 *      · an image NOTHING HAS RATED YET, returned ONLY to its own author, with
 *        `ratingPending: true` and NEITHER `nsfwLevel` NOR `contentRating`.
 *    A rated image can also carry `reason: 'above_app_rating'`. The host sends it
 *    ONLY to the image's author, on their own published image rated above the
 *    app's content rating. Every other viewer gets `hidden` for that image, so
 *    the author can be told why nobody else sees it.
 *  - `status: 'hidden'` — the image EXISTS but is withheld from THIS viewer
 *    (above their browsing ceiling, flagged, scan-refused, or — for everyone who
 *    is not its author — not yet rated). NO `url` is ever returned; the block
 *    renders a blurred/placeholder cell. This is the load-bearing cross-user
 *    moderation boundary: an unclamped edge URL never crosses to a viewer who
 *    can't see the image.
 *
 * 🔴 `nsfwLevel` AND `contentRating` ARE OPTIONAL, AND A MISSING ONE IS NOT "G".
 * They were required until 0.42.0, and a block that dereferenced them on a
 * `visible` entry now reads `undefined` for an author's own pending image. That
 * absence IS the fix. `hidden` used to mean both "a rating exists and it is not
 * for you" AND "nothing has rated this yet", so a block had ONE token to render
 * and guessed maturity: an image published seconds earlier came back `hidden`
 * and was displayed as *"Hidden — rated mature"* — a rating claim about an
 * unrated image, which a page reload contradicted the moment the scan landed.
 * Branch on `ratingPending` (or on `nsfwLevel === undefined`) and render a
 * "still processing" affordance; NEVER substitute a default rating.
 *
 * 🔴 THE HOST DELIBERATELY DOES NOT DISTINGUISH "UNRATED" FROM "ABOVE YOUR
 * CEILING" FOR SOMEONE ELSE'S IMAGE. Both are `hidden`. Reporting them apart
 * would let a SFW viewer of a shared grid enumerate which cells are
 * mature-or-flagged rather than merely unscanned, so there is no third status
 * and no way to ask.
 *
 * Image ids the host cannot resolve to a benchmark-eligible bare Image row are
 * OMITTED from the result entirely (neither visible nor hidden).
 *
 * Mirrors civitai/civitai's gated-read projection in
 * `src/server/services/blocks/block-gated-images.service.ts` — keep in lockstep.
 * That lockstep is now ENFORCED from the other side: civitai vendors this exact
 * declaration in `src/server/services/blocks/blockGatedImageSdkParity.ts` and
 * fails its typecheck when the two disagree. Change this type and that file has
 * to move in the same landing.
 */
export type BlockGatedImage =
  | {
      imageId: number;
      status: 'visible';
      /** Scanner-resolved NSFW-level bitmask value. ABSENT on a `ratingPending` entry. */
      nsfwLevel?: number;
      /** Off-site content rating (`'g'|'pg'|'pg13'|'r'|'x'`). ABSENT on a `ratingPending` entry. */
      contentRating?: ContentRating;
      /** Civitai-hosted image URL (only present for a viewer allowed to see it). */
      url: string;
      width: number | null;
      height: number | null;
      /** Present ONLY on the viewer's OWN image that nothing has rated yet. */
      ratingPending?: true;
      /**
       * Present ONLY on the viewer's OWN published image rated above the app's
       * content rating: every other viewer gets `hidden` for it. Never alongside
       * `ratingPending`.
       */
      reason?: 'above_app_rating';
    }
  | {
      imageId: number;
      status: 'hidden';
    };

// ============================================================
// Collection follow bridge (SET_COLLECTION_FOLLOW)
// ============================================================

/**
 * The CLOSED set of HOST-side refusal codes a `COLLECTION_FOLLOW_RESULT` carries
 * on `error`. Mirror civitai/civitai's `CollectionFollowRefusal`
 * (`src/components/AppBlocks/collectionFollowGate.ts`) EXACTLY — the host's gate
 * is the definition and this is the copy.
 *
 * 🔴 A SERVER failure is NOT in this set. The host forwards the thrown error's
 * own message verbatim (e.g. a `FORBIDDEN` from the collection service for a
 * private collection), so `error` is a union of these codes and arbitrary
 * free-text. Consumers must therefore test for a code by EQUALITY against a
 * member of this set and treat anything else as an opaque server message —
 * never assume the string is one of these.
 *
 * - `invalid-request` — the payload was malformed (non-integer / non-positive
 *   `collectionId`, non-boolean `follow`). A block bug, not a viewer outcome.
 * - `sign-in-required` — no session. The parity with the HTTP endpoint's 403 for
 *   an anonymous block token; route it into `useRequestSignIn()`.
 * - `review-mode` — a PENDING app under moderator review with "run for real" off.
 *   The op is session-authed, so it must not drive the reviewing mod's account.
 * - `not-ready` — the host has not finished the block handshake, so there has
 *   been no interaction this prompt could belong to. Retry after `ready`.
 * - `declined` — the viewer DISMISSED the host's consent confirm. 🔴 NOT an
 *   error: it means no write occurred, and the host takes a consent latch
 *   synchronously before the write so this can never be reported for a follow
 *   that did happen. Render nothing, or a quiet revert.
 * - `collection-unavailable` — the host could not resolve the collection's
 *   identity: it does not exist, the viewer may not see it, the lookup failed,
 *   OR the block exhausted its per-instance distinct-id lookup budget (20).
 *   🔴 ONE code for all four, DELIBERATELY — a distinct "not found" or "rate
 *   limited" would let a block enumerate private collection ids by asking the
 *   host to name them. Do not branch on it for anything but "we cannot act on
 *   this id".
 */
export type BlockCollectionFollowErrorCode =
  | 'invalid-request'
  | 'sign-in-required'
  | 'review-mode'
  | 'not-ready'
  | 'declined'
  | 'collection-unavailable';

/**
 * The success payload of a `COLLECTION_FOLLOW_RESULT` — the host's echo of what
 * it actually wrote.
 *
 * `followed` is the state AFTER the write, echoed from the request's `follow`,
 * so a block should adopt this value rather than assuming its own optimistic
 * one held: the two agree today, and reading the echo is what keeps the block
 * correct if a host ever settles differently.
 */
export interface BlockCollectionFollowResult {
  collectionId: number;
  /** `true` ⇒ the viewer now follows the collection; `false` ⇒ no longer does. */
  followed: boolean;
}

// ============================================================
// App Blocks → Post bridge (CREATE_POST_FROM_APP)
// ============================================================

/**
 * ONE image source for {@link BlockCreatePostRequest}.
 *
 * 🔴 NEITHER ARM CARRIES A URL, AND THAT IS THE POINT. A block is a sandboxed
 * iframe; if it could name the bytes, "post the app's own outputs" would mean
 * "post anything". So a source names either an INDEX into the host's own ordered
 * projection of a workflow it already proved the app owns, or an `Image` id the
 * server re-verifies (owner + this app's provenance marker + not already in a
 * post). Both resolve server-side; a block can only choose among bytes the
 * platform already attributed to it.
 *
 * Two kinds rather than one, by operator decision: an app that publishes to its
 * shared grid first and then lets the viewer post the one they like cannot be
 * built on fresh workflow outputs alone.
 *
 * ⚠️ POSTING A PUBLISHED IMAGE REMOVES IT FROM THE APP'S OWN GRID. The app-scoped
 * read of previously-published images is conjoined with `postId IS NULL`, so an
 * image that joins a post stops resolving through `useGatedImages()`. An app
 * cannot both keep an image in its shared grid and let the viewer post it; plan
 * the UI for that rather than being surprised by it.
 */
export type BlockPostSource =
  | {
      kind: 'workflow';
      /** A workflow from this app's OWN subqueue (see `useAppWorkflows()`). */
      workflowId: string;
      /**
       * Indexes into that workflow's `images`, as seen via `useAppWorkflows()`.
       * Omit to take every available output.
       */
      imageIndexes?: number[];
    }
  | {
      kind: 'published';
      /**
       * Ids returned by a previous `usePublishGenerationOutputs()` publish, or
       * by an in-tab `bytes` upload (`useUploadImageBytes()` in
       * `@civitai/blocks-react`; page apps only).
       */
      imageIds: number[];
    };

/**
 * The request a block makes of the host in `CREATE_POST_FROM_APP`, minus the
 * transport's own `requestId`.
 *
 * Every text field here is ADVISORY. The server bounds `title`/`detail`, screens
 * them against the blocked-content list, refuses a `detail` containing a link,
 * and resolves `tags` against EXISTING tags only — a name matching no tag is
 * dropped, never minted, and is reported back to the VIEWER on the consent
 * screen rather than silently discarded. The host's confirm renders the server's
 * resolution of this request, never these strings.
 */
export interface BlockCreatePostRequest {
  /** Image sources, in POST ORDER. At least one. */
  sources: BlockPostSource[];
  title?: string;
  detail?: string;
  /** Requested tag NAMES. Existing tags only; unmatched names are dropped. */
  tags?: string[];
  /**
   * Optional model-version gallery attach. Gated hard server-side (the version
   * must be published and public, and an app may not attach to its own
   * publisher's models). The viewer is told about the attach explicitly.
   */
  modelVersionId?: number;
}

/**
 * The success payload of a `CREATE_POST_RESULT` — the post the host actually
 * created.
 */
export interface BlockCreatePostResult {
  postId: number;
  /** The post's URL on civitai. */
  url: string;
  /**
   * The ids of the images the post is made of, in post order. A `published`
   * source contributes the id it named; a `workflow` source contributes the id
   * of the `Image` row this call created for it.
   */
  imageIds: number[];
}

/**
 * The HOST'S OWN refusal codes on a `CREATE_POST_RESULT`'s `error`.
 *
 * 🔴 THIS IS THE SET A BLOCK MAY RELY ON, NOT THE SET IT MAY RECEIVE. `error` is
 * a UNION of these codes and arbitrary free text: the host forwards any server
 * message verbatim (a rate limit, a blocked title, a refused gallery attach, a
 * write-trust refusal). Test for a code by EQUALITY against a member of this set
 * and treat anything else as an opaque server message. The SDK's inbound
 * validator shape-checks `error` and deliberately does NOT constrain it to this
 * set — doing so would drop every server failure at the transport and wedge the
 * block for the full ten-minute consent timeout.
 *
 * Mirrors civitai/civitai's `CREATE_POST_HOST_ERRORS`
 * (`src/components/AppBlocks/createPostFromAppGate.ts`) — the host's gate is the
 * definition and this is the copy.
 *
 * - `review-mode` — a mod-review sandbox with "run for real" off. A review token
 *   can never carry `posts:write:self`, so the post could not happen anyway.
 * - `block is not ready` — the host handshake has not completed. Retry after
 *   `ready`.
 * - `sign in to post` — anonymous viewer; there is no profile to post to. Route
 *   into `useRequestSignIn()`.
 * - `no images to post` — the payload named no sources, or the server resolved
 *   none of them.
 * - `no block token` — the host holds no block token yet.
 * - `declined` — the viewer dismissed the consent confirm. 🔴 GUARANTEED to mean
 *   NO POST WAS CREATED: the host takes a consent latch synchronously before the
 *   write, so a dismissal mid-write can never claim this code.
 */
export type BlockCreatePostHostError =
  | 'review-mode'
  | 'block is not ready'
  | 'sign in to post'
  | 'no images to post'
  | 'no block token'
  | 'declined';

// ============================================================
// App Blocks training bridge (RUN_TRAINING) and the dataset item
// ============================================================

/**
 * One image of a training dataset ({@link WorkflowBodyTraining.items}) — a blob
 * this host uploaded for the viewer, and the caption to train it with. The
 * Training Studio's own `{ air, caption }` shape.
 *
 * Host bounds (`blockTrainingDatasetItemsSchema`, civitai/civitai#6461): `air`
 * is the blob's key ({@link BlockTrainingDataImage.air}) or its Civitai-hosted
 * blob url — the server keeps only the key; `caption` at most
 * {@link BLOCK_TRAINING_CAPTION_MAX_CHARS} characters; no other keys;
 * 1…{@link BLOCK_TRAINING_DATASET_MAX_ITEMS} items per body, and one blob at
 * most once (keys compare case-insensitively). A body outside them is refused at
 * the estimate.
 */
export interface BlockTrainingDatasetItem {
  air: string;
  caption: string;
}

/**
 * The HOST'S OWN refusal codes on a `TRAINING_RESULT`'s `error`. Mirrors
 * civitai/civitai's `RUN_TRAINING_HOST_ERRORS`
 * (`src/components/AppBlocks/runTrainingGate.ts`).
 *
 * 🔴 THE SET A BLOCK MAY RELY ON, NOT THE SET IT MAY RECEIVE: server messages
 * (an expired or already-used quote, a body that differs from the quoted one)
 * arrive verbatim in the same field.
 *
 * - `review-mode` — a mod-review sandbox with "run for real" off.
 * - `block is not ready` — the host handshake has not completed.
 * - `sign in to train` — anonymous viewer; there is no account to charge.
 * - `invalid training request` — the body is not a `kind: 'training'` body
 *   naming a `quoteId`.
 * - `no block token` — the host holds no block token yet.
 * - `training data not uploaded here` — the quote names an image this host did
 *   not upload for this block (civitai/civitai#6461): the host remembers only the
 *   blobs its own `OPEN_IMAGE_UPLOAD { purpose: 'trainingData' }` uploaded, and
 *   forgets them on a reload. Refused BEFORE any dialog: NO RUN, nothing
 *   charged. Upload the images again, estimate again, run that quote.
 * - `declined` — the viewer dismissed the consent dialog. 🔴 GUARANTEED to mean
 *   NO RUN WAS SUBMITTED.
 * - `submission-unconfirmed` — the submit was SENT but its outcome is unknown
 *   (the connection dropped, or the server attempted the run and could not
 *   confirm it). 🔴 The run MAY BE RUNNING AND CHARGED. Check the viewer's
 *   trainings (`useAppWorkflows()`, or send them to their Training page) before
 *   offering a retry — a retry of the same body after the server did start the
 *   run is a SECOND, separately charged run.
 */
export type BlockRunTrainingHostError =
  | 'review-mode'
  | 'block is not ready'
  | 'sign in to train'
  | 'invalid training request'
  | 'no block token'
  | 'training data not uploaded here'
  | 'declined'
  | 'submission-unconfirmed';

/**
 * The HOST'S OWN refusal codes on a `CONFIRMED_STEP_RESULT`'s `error`. Mirrors
 * civitai/civitai's `RUN_CONFIRMED_STEP_HOST_ERRORS`
 * (`src/components/AppBlocks/runConfirmedStepGate.ts`, civitai/civitai#5786).
 *
 * 🔴 THE SET A BLOCK MAY RELY ON, NOT THE SET IT MAY RECEIVE: server messages
 * (an expired or already-used quote, a body that differs from the quoted one, a
 * price that changed, `confirmed steps from apps are not enabled`) arrive
 * verbatim in the same field.
 *
 * - `review-mode` — a mod-review sandbox with "run for real" off.
 * - `block is not ready` — the host handshake has not completed.
 * - `sign in to run` — anonymous viewer; there is no account to charge.
 * - `invalid confirmed step request` — the body is not a pass-through
 *   `kind: 'step'` body naming an `sq_`-shaped `quoteId`.
 * - `no block token` — the host holds no block token yet.
 * - `declined` — the viewer dismissed the confirm. 🔴 GUARANTEED to mean NO JOB
 *   WAS SUBMITTED. The quote is untouched and can still be run before it
 *   expires.
 * - `daily-limit-exceeded` — the job would exceed what remains today of the
 *   daily Buzz limit the VIEWER set for this app. NO job was submitted and
 *   nothing was charged. The host has already told the viewer, in its own
 *   chrome, and pointed them at where to raise the limit; there is no confirm
 *   to click and nothing the app can do about it. Do not retry.
 * - `submission-unconfirmed` — the submit was SENT but its outcome is unknown.
 *   🔴 The job MAY BE RUNNING AND CHARGED. Every confirmation is its own job,
 *   so a retry (which needs a new estimate and a new confirmation) starts a
 *   SECOND, separately charged job if the first one did start. Check the
 *   viewer's generations (`useAppWorkflows()`) before offering one, and never
 *   retry automatically.
 */
export type BlockRunConfirmedStepHostError =
  | 'review-mode'
  | 'block is not ready'
  | 'sign in to run'
  | 'invalid confirmed step request'
  | 'no block token'
  | 'declined'
  | 'daily-limit-exceeded'
  | 'submission-unconfirmed';
