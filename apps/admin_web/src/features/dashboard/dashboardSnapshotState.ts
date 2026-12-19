export type Expense = { expense_date?: string | null; amount?: number | null };

export function storeDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function sumDayExpenses(expenses: readonly Expense[], day: string): number | null {
  let total = 0;
  for (const expense of expenses) {
    // Without a date the row cannot safely be classified as in or out of the
    // selected day; fail closed rather than silently omit an unknown expense.
    if (!expense.expense_date) return null;
    if (expense.expense_date.slice(0, 10) !== day) continue;
    if (typeof expense.amount !== 'number' || !Number.isFinite(expense.amount)) return null;
    total += expense.amount;
  }
  return total;
}
