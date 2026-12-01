---
"@civitai/sdk": patch
"@civitai/app-sdk": patch
"@civitai/blocks-react": patch
---

Docs: a "Paid jobs: price, finishing, retries" note. `maxBuzz` on a `kind: 'step'` body is the least the host reserves, not a spend ceiling (the limit is `page.buzzBudgetPerGen`, reported by an estimate's `overBudget`); show "Finishing…" until the job's status is final (a finished job waiting for its rating reads `'processing'`) and never submit it again; mint one `idempotencyKey` per thing the viewer asked for and reuse it on every retry. The `WorkflowBodyPassThroughStep` JSDoc no longer calls `maxBuzz` the app's spend knob.
