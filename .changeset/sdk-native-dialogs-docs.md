---
'@civitai/sdk': patch
---

Docs: the "Multi-step workflows" example now defines `confirmSpend` as in-app UI (an inline Spend / Cancel row resolved by the viewer's press) instead of calling it undefined, and a note says native dialogs do nothing in a block frame: without `allow-modals`, which the unverified tier does not allow, `window.confirm`, `alert`, `prompt` and `print` return at once (`confirm` returns `false`), and a spend confirmed with `window.confirm` never runs. No code change.
