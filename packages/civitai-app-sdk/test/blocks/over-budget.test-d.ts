/**
 * Compile-time coverage for the estimate's over-budget flag, mirrored from
 * civitai/civitai#10971 (`estimateBudgetFields` in `estimate-budget.ts`, and
 * `BlockWorkflowSnapshot.overBudget` / `.budget` in `workflow.schema.ts`).
 *
 * The server sends `{ overBudget: true, budget }` or neither, so the flag is the
 * literal `true`, never `false`. Both lines below that read the fields were
 * compile ERRORS before the fields existed; the `toEqualTypeOf` pins fail when a
 * field is dropped or retyped (e.g. widened to `boolean`).
 *
 * Compiled by `tsc -p tsconfig.typecheck.json` (run by `pnpm test`). Nothing
 * runs at runtime.
 */
import { expectTypeOf } from 'vitest';

import type { BlockWorkflowSnapshot } from '../../src/blocks/index.js';

declare const snapshot: BlockWorkflowSnapshot;

expectTypeOf(snapshot.overBudget).toEqualTypeOf<true | undefined>();
expectTypeOf(snapshot.budget).toEqualTypeOf<number | undefined>();

// The reply an over-budget estimate carries.
const over: BlockWorkflowSnapshot = {
  workflowId: 'wf_estimate',
  status: 'pending',
  cost: { total: 1600 },
  overBudget: true,
  budget: 1000,
};
void over;

const notFalse: BlockWorkflowSnapshot = {
  workflowId: 'wf_estimate',
  status: 'pending',
  // @ts-expect-error — the host omits the flag when the job fits; it never sends `false`.
  overBudget: false,
};
void notFalse;
