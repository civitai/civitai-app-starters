---
'@civitai/app-sdk': minor
'@civitai/sdk': minor
'@civitai/blocks-react': patch
---

**An estimate says when its submit would be refused for budget: `BlockWorkflowSnapshot.overBudget` and `.budget`.** Additive and optional. Mirrors civitai/civitai#10971.

civitai.com now adds `{ overBudget: true, budget }` to a pass-through `step` or `kind: 'workflow'` estimate whose submit is certain to be refused with `insufficient buzz budget`, and no viewer-confirmable `stepQuote` applies. `budget` is the limit `cost.total` was judged against: the token's per-call budget for a step, the whole-workflow ceiling for a workflow. The estimate still resolves with its price; show the flag beside it and do not offer to spend. A page app's per-call budget comes from its manifest's `page.buzzBudgetPerGen`, clamped to the platform cap (5,000), so declare it well above the largest single job the app submits; a step above that cap, or a `kind: 'workflow'` above its per-call limit, cannot run from an app whatever the manifest declares.

- `@civitai/app-sdk/blocks` adds `BlockWorkflowSnapshot.overBudget?: true` and `BlockWorkflowSnapshot.budget?: number`.
- `@civitai/sdk` picks up the same fields through its generated copy of the workflow types.
- `@civitai/blocks-react`: the README's confirmed-step section names the flag. No code change.

Both fields are absent when the job fits, on every other estimate kind, and on a host that predates civitai/civitai#10971, so nothing changes for code that does not read them.
