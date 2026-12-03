---
'@civitai/sdk': minor
---

Requires `@civitai/orchestration-client` `^0.3.0`, which is generated from the orchestrator's flattened spec. `StepTemplate` and `Step` are now that client's own discriminated unions (`WorkflowStepTemplateWritable` and `WorkflowStep`), so a step input field fed by an earlier step accepts a `{ $ref, path }` reference without a cast. The step-union generator and `check:steps` are gone.

Nothing changes at runtime; the client is imported for types only. After upgrading, a typecheck can fail in three cases:

- **Reading a field back off a step you built.** Request inputs now accept `T | StepReference`, so narrow before using one as a plain value (`typeof input.prompt === 'string'`). Building steps, and reading the workflows the orchestrator returns, are unaffected.
- **A retired model's input.** Input types for models the orchestrator no longer runs (Mochi, Reve, Imagen 4, GPT Image 1, Gemini 2.5 Flash edit) are gone. Those requests already fail at the orchestrator; move to a current model.
- **Your app also depends on `@civitai/orchestration-client` 0.2.x directly.** Its types no longer match the SDK's. Bump it to `^0.3.0` as well.
