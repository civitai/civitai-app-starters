---
'@civitai/components-chat': minor
---

**A page can send the chat's orchestrator requests through its own origin, and turn off file uploads.** Additive; nothing changes for a page that sets neither.

`configureChat({ orchestrationUrl })` (default `https://orchestration.civitai.com`; a path such as `/api/orchestration` is taken against the page's address) is where every orchestrator request of `<civitai-chat>` goes: chat completions and `/v1/models`, workflows (saving and listing chats, generations, live voice sessions, cancels), uploads and fresh file links, the chat balance and the free tier. `orchestrationMcpUrl` follows it as `${orchestrationUrl}/mcp/v2` unless the page sets its own. With `orchestrationUrl` set, the chat sends its workflow calls through its own client rather than the `app`'s `app.orchestration`, whose address is fixed by the page's `initialize()`. `createAssistantModel()` from `/core` defaults its `baseUrl` to the same setting.

`<civitai-chat no-files>` (also `noFiles`) takes no files from the viewer: no add-file button, no drop or paste, `addFiles()` does nothing, and examples that open the file picker are left out.
