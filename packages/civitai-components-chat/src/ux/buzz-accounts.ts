/** A Buzz account a host's runs are paid from. */
export type BuzzAccount = 'blue' | 'green' | 'yellow';

/** What paid for a finished run, by account, in the order the workflow's debits name them. */
export interface Paid {
  total: number;
  parts: { account: string; amount: number }[];
}

/** `blue` → `Blue`; an account this package does not know by name keeps its own, capitalised. */
export function accountName(account: string): string {
  return account.charAt(0).toUpperCase() + account.slice(1);
}

/** "Blue, then Green": the order a run drains the accounts in; `''` when none are set. */
export function accountOrder(accounts: readonly string[] | undefined): string {
  return (accounts ?? []).map(accountName).join(', then ');
}

/** The debits a workflow records (`transactions.list`), summed per account; `null` when it records none. */
export function paidOf(workflow: { transactions?: { list?: readonly { type?: string; amount?: number; accountType?: string }[] | null } | null } | undefined): Paid | null {
  const parts: Paid['parts'] = [];
  for (const transaction of workflow?.transactions?.list ?? []) {
    if (transaction.type !== 'debit' || typeof transaction.amount !== 'number' || !transaction.accountType) continue;
    const part = parts.find((p) => p.account === transaction.accountType);
    if (part) part.amount += transaction.amount;
    else parts.push({ account: transaction.accountType, amount: transaction.amount });
  }
  return parts.length === 0 ? null : { total: parts.reduce((sum, part) => sum + part.amount, 0), parts };
}

/** "Paid 150 · Blue", or with more than one account "Paid 150 · 100 Blue + 50 Green". */
export function paidText(paid: Paid): string {
  const [only] = paid.parts;
  const split = paid.parts.length === 1 ? accountName(only!.account) : paid.parts.map((part) => `${part.amount.toLocaleString()} ${accountName(part.account)}`).join(' + ');
  return `Paid ${paid.total.toLocaleString()} · ${split}`;
}
