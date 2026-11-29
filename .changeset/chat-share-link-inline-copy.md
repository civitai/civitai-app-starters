---
'@civitai/components-chat': patch
---

Share on a panel no longer falls back to `window.prompt` when the clipboard refuses the link. In a block frame without `allow-modals` the prompt returned at once and showed nothing, so the viewer never saw the link. The chat now shows it above the message box in a read-only field with Copy (which tries the clipboard again from that press, and otherwise selects the link to copy by hand) and Dismiss. `sharePanel()` still resolves `false` in that case.
