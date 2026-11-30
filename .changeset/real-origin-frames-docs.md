---
'@civitai/app-sdk': patch
'@civitai/sdk': patch
'@civitai/blocks-react': patch
---

Docs: a published block is now framed at its own origin, `https://<blockId>.civit.ai`, where web storage works. The README storage sections and doc comments now name the frames that are still opaque: moderator review, and an unverified block that declares an `apps:storage:shared:*` scope. The safe-storage shim is still needed in those frames. The nested-document notes no longer assume an opaque origin. The `fetchNestedDocument` network-error message now says a URL cross-origin to the block's frame needs `Access-Control-Allow-Origin`.
