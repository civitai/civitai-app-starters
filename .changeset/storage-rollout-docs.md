---
'@civitai/app-sdk': patch
---

Docs: the storage collection `hook`, `readHook` and `extends` types (and
`KNOWN_GAPS['storage-server-only-rules']`) no longer call `readHook` and
`extends` RESERVED. Like the canonical manifest schema, they now say each is
optional and in a limited rollout: a new (or, for a hook or read hook, changed)
one is refused at submit, on the git-push path and at approve unless the
platform has enabled that feature for the account that submitted the version.
No type or validation changes.
