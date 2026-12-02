---
'@civitai/app-sdk': minor
---

Re-vendor the canonical App Block manifest schema from https://civitai.com/schemas/app-block/v1.json, and type the field it adds: a storage collection may declare `readHook` (a read hook, civitai/civitai#11246).

- `BlockStoragePrivateCollectionDeclaration` and `BlockStorageSharedCollectionDeclaration` gain `readHook?: BlockStorageCollectionReadHook` (`{ file, sha256, timeoutMs? }`, the canonical `$defs.storageCollectionReadHook`), exported from `@civitai/app-sdk/blocks` and `@civitai/app-sdk/manifest`. It is RESERVED: civitai.com refuses it until read hooks are enabled, so do not declare it yet. `timeoutMs` (1 to 500, omitted means 50) bounds the whole page of one read.
- The schema refuses `readHook` beside `registry`.
- What only the server checks (the file outside `outputDir`, present in the bundle with its `sha256`, its size, one digest per file across every hook) is listed in `KNOWN_GAPS['storage-server-only-rules']`.

Additive for authors: a manifest that validated before still validates. The collection object was already closed (`additionalProperties: false`), so `readHook` was refused as an unknown key before this, and `registry` beside it could not occur.
