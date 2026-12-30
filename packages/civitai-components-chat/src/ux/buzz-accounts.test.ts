import { describe, expect, it } from 'vitest';

import { accountOrder, paidOf, paidText } from './buzz-accounts.js';

describe('Buzz accounts', () => {
  it('orders the accounts in words', () => {
    expect(accountOrder(undefined)).toBe('');
    expect(accountOrder(['blue', 'green'])).toBe('Blue, then Green');
    expect(accountOrder(['blue', 'yellow', 'green'])).toBe('Blue, then Yellow, then Green');
  });

  it("sums a workflow's debits per account, in the order they were taken, ignoring credits", () => {
    const paid = paidOf({
      transactions: {
        list: [
          { type: 'debit', amount: 60, accountType: 'blue' },
          { type: 'debit', amount: 50, accountType: 'green' },
          { type: 'credit', amount: 10, accountType: 'blue' },
          { type: 'debit', amount: 40, accountType: 'blue' },
        ],
      },
    });
    expect(paid).toEqual({ total: 150, parts: [{ account: 'blue', amount: 100 }, { account: 'green', amount: 50 }] });
    expect(paidText(paid!)).toBe('Paid 150 · 100 Blue + 50 Green');
    expect(paidText({ total: 1500, parts: [{ account: 'yellow', amount: 1500 }] })).toBe('Paid 1,500 · Yellow');
  });

  it('knows nothing paid when the workflow records no debits', () => {
    expect(paidOf(undefined)).toBeNull();
    expect(paidOf({})).toBeNull();
    expect(paidOf({ transactions: { list: [] } })).toBeNull();
    expect(paidOf({ transactions: { list: [{ type: 'credit', amount: 5, accountType: 'blue' }] } })).toBeNull();
  });
});
