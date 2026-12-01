---
'@civitai/components-chat': minor
---

**`<civitai-chat>` says when a reply runs and what the latest one says: `replying` and `reply-change`.** Additive. `chat.replying` is `true` while a reply is running in the open chat. `reply-change` fires with `{ chatId, running, text }` (type `ReplyChangeDetail`, exported beside `ChatChangeDetail`; it bubbles and is composed) as a reply starts, as it ends (finished, stopped or failed), and when the open chat changes, once per change and not for each word: `text` is the words of the open chat's latest reply as written (`''` when it has none yet), so as a reply ends it carries its final words. A page can show one line of the latest reply, a "replying…" state, and an unread dot when a reply finishes (`running: false` after `running: true` for the same `chatId`) without reaching into the chat. Works the same with `runner="remote"`.
