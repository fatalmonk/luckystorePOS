import { describe, expect, it } from 'vitest';
import { storeDate, sumDayExpenses } from './dashboardSnapshotState';

describe('dashboard snapshot', () => {
  it('uses the Dhaka calendar day across UTC midnight boundaries', () => {
    expect(storeDate(new Date('2026-12-18T18:30:00Z'))).toBe('2026-12-19');
  });

  it('sums only expenses recorded for the selected day', () => {
    expect(sumDayExpenses([
      { expense_date: '2026-12-19', amount: 120 },
      { expense_date: '2026-12-18', amount: 90 },
      { expense_date: '2026-12-19', amount: 30 },
    ], '2026-12-19')).toBe(150);
  });

  it('preserves verified zero and rejects incomplete data', () => {
    expect(sumDayExpenses([], '2026-12-19')).toBe(0);
    expect(sumDayExpenses([{ expense_date: '2026-12-19', amount: NaN }], '2026-12-19')).toBeNull();
    expect(sumDayExpenses([{ amount: 10 }], '2026-12-19')).toBeNull();
  });
});
