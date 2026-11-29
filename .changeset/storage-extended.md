---
'@civitai/sdk': minor
---

`app.storage.extended<Base, Ext>(name)`: reads an EXTENSION collection (a private collection declaring `extends: { from, collection }`) merged with the other app's collection it extends, key for key, through the import that covers it. It has `get`, `list` (driven by the base, or by this app's collection with `drive: 'extension'`), `putExtension`, `deleteExtension` and `orphans` (extensions whose base is gone). The base wins a field both carry. The first call reads `info()` once and refuses `collection_not_declared`, `extensions_not_supported` (a new LOCAL 404 code: `info` lists the collection without `extends`) or `sign_in_required` with `details.reason: 'extension_sign_in_required'` for a signed-out viewer. `StorageCollectionInfo` gains `extends?`. `createFakeStorage` takes `extensions: true` to serve `extends`; without it, a manifest declaring one is refused, as the platform's switch is off.
