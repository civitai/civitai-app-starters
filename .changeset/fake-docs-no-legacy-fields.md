---
'@civitai/sdk': patch
---

`createFakeStorage` (`@civitai/sdk/testing`) and the local storage preview built on it answer a document without `counters`, `marks` or `viewer`, as civitai.com does since civitai/civitai#11001. The client never read those fields, so app code is unaffected; only a test that inspects the fake's raw replies (`fake.calls[].response`) sees the change. The vendored storage contract is re-vendored to match.
