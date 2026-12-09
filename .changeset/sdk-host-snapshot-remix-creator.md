---
'@civitai/sdk': minor
---

The host reply ledger is refreshed from civitai/civitai f59c8c1271 (2026-12-09):

- `request('VALIDATE_REMIX_SPEC', …)`, `request('OPEN_REMIX_PREVIEW', …)` and `request('SUBMIT_REMIX_APP', …)` now settle, with `REMIX_SPEC_RESULT` (`on`, `validation`), `REMIX_PREVIEW_RESULT` (`opened`) and `REMIX_SUBMIT_RESULT` (`result`). Before this release `request()` refused them as unknown to the host. The host answers them only for the Remix App Creator app with its feature flag on; any other app gets an error reply.
- `OPEN_IMAGE_UPLOAD` lists `shared` on its success (beside `selected`) and on its cancelled reply, both optional: the host sends it only when the app asked to share.
