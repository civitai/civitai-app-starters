/**
 * `@civitai/blocks-react` — React hooks + iframe transport for Civitai Apps.
 *
 * Pair with `@civitai/app-sdk/blocks` (framework-agnostic contract). Hooks
 * land in a follow-up commit; this commit ships the transport layer so the
 * platform side can integration-test against a real iframe receiver.
 */

// FIRST import, on purpose. Some block iframes (moderator review; an unverified block that
// declares an `apps:storage:shared:*` scope) have no `allow-same-origin`, so the
// document runs at an opaque origin where reading `localStorage` /
// `sessionStorage` THROWS — a failure mode that most often arrives via a
// third-party dependency, not the app's own code. Importing this installs an
// in-memory `Storage` over those globals when (and only when) they are broken,
// before the rest of the app's module graph runs. Inert everywhere else.
import '@civitai/app-sdk/safe-storage';

export { IframeTransport } from './transport/iframeTransport.js';
export type { IframeTransportOptions } from './transport/iframeTransport.js';

export { InlineTransport } from './transport/inlineTransport.js';

export { BlockTransportDetector, readAllowedOriginsFromEnv } from './transport/detector.js';
export type { DetectOptions } from './transport/detector.js';

export { getTransport } from './transport/singleton.js';

export { sendTypedRequest } from './transport/transport.js';
// Exported so a block can MINT a conforming key for a logical operation it has
// no natural id for, and hold it across retries. Previously internal, which is
// why `useTip`'s own `@example` reached for `React.useId()` instead — a value
// that fails the host's charset on most of the React versions this package's
// peer range admits. The documented alternative has to be reachable, or the doc
// recommends whatever happens to be in scope.
export { generateIdempotencyKey } from './transport/transport.js';
export type {
  AppDataService,
  BlockSnapshot,
  BlockTransport,
  OutboundRequest,
  SnapshotToken,
  SnapshotTokenKind,
} from './transport/transport.js';

// Hooks
export { useBlockContext } from './hooks/useBlockContext.js';
export type { UseBlockContext } from './hooks/useBlockContext.js';
export { useBlockTheme } from './hooks/useBlockTheme.js';
export type { UseBlockTheme } from './hooks/useBlockTheme.js';
export { useBlockSettings } from './hooks/useBlockSettings.js';
export type { UseBlockSettings } from './hooks/useBlockSettings.js';
export { useBlockToken } from './hooks/useBlockToken.js';
export type { UseBlockToken } from './hooks/useBlockToken.js';
export { useHostOrigin } from './hooks/useHostOrigin.js';
export type { UseHostOrigin } from './hooks/useHostOrigin.js';
export {
  DEFAULT_WATCH_WAIT_SECONDS,
  useBuzzWorkflow,
  WorkflowCancelNotIssuedError,
  WorkflowEstimateError,
  WorkflowSubmitError,
} from './hooks/useBuzzWorkflow.js';
export type {
  SubmitWorkflowOptions,
  UseBuzzWorkflow,
  WatchWorkflowOptions,
  WorkflowSubmitErrorCode,
} from './hooks/useBuzzWorkflow.js';
// The host's rate-limit retry metadata on the error any hook throws for a refused call.
export { rateLimitOf } from './transport/rateLimit.js';
export type { RateLimitMeta } from './transport/rateLimit.js';
export {
  BATCH_ESTIMATE_MAX_CELLS,
  BatchEstimateError,
  useBatchEstimate,
} from './hooks/useBatchEstimate.js';
export type {
  BatchEstimateCell,
  BatchEstimateErrorCode,
  BatchEstimateResult,
  BlockEstimateBatchAggregate,
  EstimateBatchOptions,
  UseBatchEstimate,
} from './hooks/useBatchEstimate.js';
export { WORKFLOW_BATCH_MAX_CELLS, useWorkflowBatch } from './hooks/useWorkflowBatch.js';
export type {
  UseWorkflowBatch,
  WorkflowBatchCancelResult,
  WorkflowBatchCancelState,
  WorkflowBatchCell,
  WorkflowBatchCellPhase,
  WorkflowBatchOptions,
  WorkflowBatchSummary,
} from './hooks/useWorkflowBatch.js';
export { useEntitlements } from './hooks/useEntitlements.js';
export type { UseEntitlements, Entitlement } from './hooks/useEntitlements.js';
export { useGoodPurchase, GoodPurchaseRefusal } from './hooks/useGoodPurchase.js';
export type {
  UseGoodPurchase,
  GoodPurchaseParams,
  GoodPurchaseOptions,
  GoodPurchaseResult,
} from './hooks/useGoodPurchase.js';
export { useTip } from './hooks/useTip.js';
export type { TipParams, TipOptions, TipResult, UseTip } from './hooks/useTip.js';
export { useTipAllowance } from './hooks/useTipAllowance.js';
export type { TipAllowance, UseTipAllowance } from './hooks/useTipAllowance.js';
export { useBlockResize } from './hooks/useBlockResize.js';
export type { UseBlockResize } from './hooks/useBlockResize.js';
export { useBlockBreakpoint, resolveBlockTier } from './hooks/useBlockBreakpoint.js';
export type {
  BlockBreakpoint,
  BlockSizeTier,
  UseBlockBreakpoint,
} from './hooks/useBlockBreakpoint.js';
export { useBuzzPurchase } from './hooks/useBuzzPurchase.js';
export type { UseBuzzPurchase } from './hooks/useBuzzPurchase.js';
export { useOutputUnlock } from './hooks/useOutputUnlock.js';
export type { UseOutputUnlock } from './hooks/useOutputUnlock.js';
export { useBuzzBalance } from './hooks/useBuzzBalance.js';
export type { BuzzBalance, UseBuzzBalance } from './hooks/useBuzzBalance.js';
export { useViewer } from './hooks/useViewer.js';
export type { UseViewer } from './hooks/useViewer.js';
export { useBuzzTransactions } from './hooks/useBuzzTransactions.js';
export type { BuzzTransaction, UseBuzzTransactions } from './hooks/useBuzzTransactions.js';
export { useBuzzAccounts } from './hooks/useBuzzAccounts.js';
export type { UseBuzzAccounts } from './hooks/useBuzzAccounts.js';
export { useDailyCompensation } from './hooks/useDailyCompensation.js';
export type { UseDailyCompensation } from './hooks/useDailyCompensation.js';
export { useWildcardPack, WildcardPackError } from './hooks/useWildcardPack.js';
export type { UseWildcardPack } from './hooks/useWildcardPack.js';
export { useResourceFile, ResourceFileError } from './hooks/useResourceFile.js';
export type { UseResourceFile } from './hooks/useResourceFile.js';
export { useAppWorkflows } from './hooks/useAppWorkflows.js';
export type { UseAppWorkflows } from './hooks/useAppWorkflows.js';
export { usePublishGenerationOutputs } from './hooks/usePublishGenerationOutputs.js';
export type { UsePublishGenerationOutputs } from './hooks/usePublishGenerationOutputs.js';
export { usePersistGenerationSource } from './hooks/usePersistGenerationSource.js';
export type { UsePersistGenerationSource } from './hooks/usePersistGenerationSource.js';
export { useGatedImages } from './hooks/useGatedImages.js';
export type { UseGatedImages } from './hooks/useGatedImages.js';
export { useSaveImage } from './hooks/useSaveImage.js';
export type { UseSaveImage, SaveImageInput } from './hooks/useSaveImage.js';
// Exported because `sendTypedRequest` (also exported) can throw it, and its own
// JSDoc says consumers need to distinguish "no reply" from "the host said no" —
// which they cannot do if they cannot name the type.
export { RequestTimeoutError } from './transport/transport.js';
// Exported because all three money hooks can throw it and its whole purpose is
// to be DISTINGUISHABLE from the money-ambiguous rejections beside it — a caller
// that cannot name the type cannot tell "nothing was spent" from "may have been
// spent", which is the one distinction the class exists to carry.
export { InvalidIdempotencyKeyError } from './transport/transport.js';
export {
  useCollectionFollow,
  CollectionFollowError,
  COLLECTION_FOLLOW_ERROR_CODES,
  isCollectionFollowErrorCode,
} from './hooks/useCollectionFollow.js';
export type { UseCollectionFollow } from './hooks/useCollectionFollow.js';
export {
  useReactions,
  ReactionError,
  REACTIONS,
  REACTION_ERROR_CODES,
  isReactionErrorCode,
} from './hooks/useReactions.js';
export type { UseReactions, UseReactionsOptions } from './hooks/useReactions.js';
export {
  useCreatePostFromApp,
  CreatePostError,
  CREATE_POST_ERROR_CODES,
  isCreatePostErrorCode,
} from './hooks/useCreatePostFromApp.js';
export type {
  UseCreatePostFromApp,
  BlockPostSource,
  BlockCreatePostRequest,
  BlockCreatePostResult,
  BlockCreatePostHostError,
} from './hooks/useCreatePostFromApp.js';
export {
  useRunTraining,
  RunTrainingError,
  RUN_TRAINING_ERROR_CODES,
  isRunTrainingErrorCode,
} from './hooks/useRunTraining.js';
export type {
  UseRunTraining,
  QuotedTrainingBody,
  RunTrainingErrorCode,
  BlockRunTrainingHostError,
  BlockTrainingQuote,
  BlockTrainingDatasetItem,
  WorkflowBodyTraining,
} from './hooks/useRunTraining.js';
export {
  useRunConfirmedStep,
  RunConfirmedStepError,
  RUN_CONFIRMED_STEP_ERROR_CODES,
  isRunConfirmedStepErrorCode,
  isStepQuoteId,
} from './hooks/useRunConfirmedStep.js';
export type {
  UseRunConfirmedStep,
  QuotedStepBody,
  RunConfirmedStepErrorCode,
  BlockRunConfirmedStepHostError,
  BlockStepQuote,
  WorkflowBodyPassThroughStep,
} from './hooks/useRunConfirmedStep.js';
export type {
  BlockBuzzTransaction,
  BlockBuzzAccount,
  BlockDailyCompensationResource,
  BlockWildcardPack,
  BlockWildcardPackErrorCode,
  BlockResourceFile,
  BlockResourceFileEntry,
  BlockResourceFileEntryFormat,
  BlockResourceFileErrorCode,
  BlockResourceFileMeta,
  BlockPersistGenerationSourceRequest,
  BlockPersistedGenerationSource,
  BlockShareLinkMethod,
  BlockShareLinkRequest,
  BlockShareLinkResult,
  BlockUploadedGenerationSource,
  AppWorkflow,
  AppWorkflowImage,
  AppWorkflowsParams,
  BlockGatedImage,
  BlockCollectionFollowErrorCode,
  BlockCollectionFollowResult,
  BlockAppReaction,
  BlockStoredReaction,
  BlockReactionEntityType,
  BlockEntityReactionErrorCode,
  BlockReactionCounts,
  BlockEntityReactionState,
  BlockEntityReactionResult,
  BlockEntityReactionsResult,
} from '@civitai/app-sdk/blocks';
export { useCheckpointPicker } from './hooks/useCheckpointPicker.js';
export type { UseCheckpointPicker } from './hooks/useCheckpointPicker.js';
export { useResourcePicker, RESOURCE_PICKER_MULTIPLE_MAX } from './hooks/useResourcePicker.js';
export type {
  UseResourcePicker,
  ResourcePickerOpenOptions,
  ResourcePickerMultiple,
} from './hooks/useResourcePicker.js';
export { useImageUpload } from './hooks/useImageUpload.js';
export type {
  UseImageUpload,
  UseImageUploadAsyncScan,
  UseImageUploadAsyncScanShared,
  UseImageUploadShared,
  UseImageUploadGenerationSource,
  UseImageUploadTrainingData,
  UseImageUploadOptions,
  BlockTrainingDataImage,
} from './hooks/useImageUpload.js';
export { useUploadImageBytes } from './hooks/useUploadImageBytes.js';
export type {
  UploadImageBytesOptions,
  UseUploadImageBytes,
} from './hooks/useUploadImageBytes.js';
export { useMediaUpload } from './hooks/useMediaUpload.js';
export type {
  UseMediaUpload,
  MediaUploadOpenOptions,
  MediaUploadBytesOptions,
  MediaUploadBatchItem,
  MediaUploadBatchOptions,
  MediaUploadBatchResult,
} from './hooks/useMediaUpload.js';
export { useImagePicker, IMAGE_PICKER_MULTIPLE_MAX } from './hooks/useImagePicker.js';
export type {
  UseImagePicker,
  ImagePickerOpenOptions,
  ImagePickerMultiple,
} from './hooks/useImagePicker.js';
export { useGenerationResources } from './hooks/useGenerationResources.js';
export type { UseGenerationResources } from './hooks/useGenerationResources.js';
export {
  GENERATION_RESOURCES_API_BASE,
  MAX_GENERATION_RESOURCE_IDS,
  buildGenerationResourcesUrl,
  responseToResources,
} from './api/generationResources.js';
export type {
  RawGenerationResource,
  RawGenerationResourcesResponse,
} from './api/generationResources.js';
export { useCivitaiNavigate } from './hooks/useCivitaiNavigate.js';
export type {
  UseCivitaiNavigate,
  UseCivitaiNavigateOptions,
} from './hooks/useCivitaiNavigate.js';
// The other half of the `NAVIGATE` round trip: `useCivitaiNavigate` asks the
// host to move, `useCivitaiRoute` is how the block learns where it now is.
export { useCivitaiRoute } from './hooks/useCivitaiRoute.js';
export type { UseCivitaiRoute } from './hooks/useCivitaiRoute.js';
// The same route plus its `search` and `hash` (deep links into app state), and the
// share link built from it (HQ app_blocks_sdk_j1gc).
export { useCivitaiLocation } from './hooks/useCivitaiLocation.js';
export type { UseCivitaiLocation } from './hooks/useCivitaiLocation.js';
export { useShareLink } from './hooks/useShareLink.js';
export type { UseShareLink } from './hooks/useShareLink.js';
export { useRequestSignIn } from './hooks/useRequestSignIn.js';
export type { UseRequestSignIn } from './hooks/useRequestSignIn.js';
export { useRequestConsent } from './hooks/useRequestConsent.js';
export type { UseRequestConsent } from './hooks/useRequestConsent.js';
export { useConsentUnavailable } from './hooks/useConsentUnavailable.js';
export type {
  UseConsentUnavailable,
  ConsentUnavailablePayload,
} from './hooks/useConsentUnavailable.js';
export type { ConsentRetryOptions } from './hooks/consentRetryOptions.js';
export { useBlockAnalytics } from './hooks/useBlockAnalytics.js';
export type { UseBlockAnalytics } from './hooks/useBlockAnalytics.js';
export { useDomainMaturity } from './hooks/useDomainMaturity.js';
export type { DomainMaturity, UseDomainMaturity } from './hooks/useDomainMaturity.js';
export { SfwGate } from './hooks/SfwGate.js';
export type { SfwGateProps } from './hooks/SfwGate.js';
export { useDirectLoad } from './hooks/useDirectLoad.js';
export type { UseDirectLoad, UseDirectLoadOptions } from './hooks/useDirectLoad.js';
export { hostToRunUrl, DIRECT_LOAD_TIMEOUT_MS } from './transport/directLoad.js';
// A block CANNOT frame its own bundled content by URL. This is the `srcdoc`
// fallback; prefer a single-document design. Why, measured, in one place:
// `@civitai/app-sdk`'s `src/blocks/nestedDocument.ts` header.
export { useNestedDocument } from './hooks/useNestedDocument.js';
export type {
  NestedDocumentStatus,
  UseNestedDocument,
  UseNestedDocumentOptions,
} from './hooks/useNestedDocument.js';
