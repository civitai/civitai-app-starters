---
'@civitai/app-sdk': minor
---

Re-vendor the canonical App Block manifest schema from https://civitai.com/schemas/app-block/v1.json, and type the field it adds: a private storage collection may declare `extends` (an EXTENSION of another app's collection, civitai/civitai#10805).

- `BlockStoragePrivateCollectionDeclaration` gains `extends?: BlockStorageCollectionExtends` (`{ from, collection }`), exported from `@civitai/app-sdk/blocks` and `@civitai/app-sdk/manifest`. It is RESERVED: civitai.com refuses it until extensions are enabled, so do not declare it yet. The schema allows it only on a private collection of kind `"docs"`.
- What only the server checks at submit (a covering `read` import, the source's approved manifest, at most 4, never changed once approved) is listed in `KNOWN_GAPS['storage-extends-server-only-rules']`.

Additive for authors: a manifest that validated before still validates. The collection object was already closed (`additionalProperties: false`), so `extends` was refused as an unknown key before this.
