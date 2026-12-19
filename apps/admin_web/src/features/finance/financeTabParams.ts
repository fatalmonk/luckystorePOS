export const FINANCE_TABS = ['pnl', 'daybook', 'sales', 'expenses'] as const;

export type FinanceTab = (typeof FINANCE_TABS)[number];

/** Unknown or missing tab values fall back to the Profit & Loss overview. */
export function parseFinanceTab(value: string | null | undefined): FinanceTab {
  return (FINANCE_TABS as readonly string[]).includes(value ?? '')
    ? (value as FinanceTab)
    : 'pnl';
}
