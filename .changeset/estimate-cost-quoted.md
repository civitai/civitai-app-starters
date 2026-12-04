---
'@civitai/app-sdk': minor
'@civitai/blocks-react': minor
'@civitai/sdk': minor
---

`BlockWorkflowSnapshot.cost` gains an optional `quoted?: number | null`: the orchestrator's quote for the generation, without the app fee, beside `total`, which is what the host reserves. They differ when a declared amount floors the reservation above the quote: a pass-through `step` with `maxBuzz: 250` quoted at 125 Buzz estimates as `{ total: 250, quoted: 125 }`, and settles at 125. Show `quoted + (authorFee ?? 0)` as the price when `quoted` is a number.

It is sent on the `estimate()` (and `estimateBatch`) result of a pass-through `step`, a registered `step` and a `workflow` body by a host that supports it. It is `null` on a pass-through estimate the host could not quote, and absent everywhere else, including from an older host. Nothing changes for an app that does not read it.

`@civitai/blocks-react`:

- The inbound snapshot validator accepts `cost.quoted` as `null` or a finite number ≥ 0. A snapshot carrying any other value is rejected, the same rule `cost.authorFee` has.
- The mock host's estimate now matches the real host. **Behaviour change:** a pass-through `step` estimate's `total` is `max(maxBuzz, costPerGen)`, the reservation, where it used to be `costPerGen`, and `quoted` carries `costPerGen`. Registered-`step` and `workflow` estimates also carry `quoted`. `generation.authorFee: false` (`?authorFee=off`) leaves `quoted` out, so you can test how your app handles an older host.

`@civitai/sdk`: the workflow types copy picks up the field.
