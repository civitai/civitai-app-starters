---
'@civitai/components-chat': minor
---

**A page can send the chat's orchestrator requests through its own origin, and turn off file uploads.** Additive; nothing changes for a page that sets neither.

`configureChat({ orchestrationUrl })` (default `https://orchestration.civitai.com`; a path such as `/api/orchestration` is taken against the page's address) is where every orchestrator request of `<civitai-chat>` goes: chat completions and `/v1/models`, workflows (saving and listing chats, generations, live voice sessions, cancels), uploads and fresh file links, the chat balance and the free tier. `orchestrationMcpUrl` follows it as `${orchestrationUrl}/mcp/v2` unless the page sets its own. With `orchestrationUrl` set, the chat sends its workflow calls through its own client rather than the `app`'s `app.orchestration`, whose address is fixed by the page's `initialize()`. `createAssistantModel()` from `/core` defaults its `baseUrl` to the same setting.

`<civitai-chat no-files>` (also `noFiles`) takes no files from the viewer: no add-file button, no drop or paste, `addFiles()` does nothing, and examples that open the file picker are left out.

`configureChat({ buzzAccounts })` (e.g. `['blue', 'green']`, the order the page's runs drain them; unset keeps today's display) names the accounts on every price before a run: the generation card's price, its confirmation ("Costs about 57 Buzz from Blue, then Green. Make it?") and not-enough-Buzz note, and a panel's Run button. A finished run whose workflow records debits (`transactions.list`) shows what paid ("Paid 150 · Blue", "Paid 150 · 100 Blue + 50 Green") in place of the quote. A run's and a panel's result for the assistant carry `buzzAccounts` beside `estimatedBuzz` when set. `<civitai-chat-generation-card>` takes a `buzzAccounts` property and exposes each account name as part `buzz-account buzz-account-<account>`; `BuzzAccount` is exported with `ChatConfig`.
