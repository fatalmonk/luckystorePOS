import { describe, expect, it } from 'vitest';
import { parseFinanceTab } from './financeTabParams';

describe('finance tab URL params', () => {
  it('parses every supported tab', () => {
    for (const tab of ['pnl', 'daybook', 'sales', 'expenses']) {
      expect(parseFinanceTab(tab)).toBe(tab);
    }
  });

  it('falls back to Profit & Loss for unknown or missing values', () => {
    expect(parseFinanceTab(null)).toBe('pnl');
    expect(parseFinanceTab(undefined)).toBe('pnl');
    expect(parseFinanceTab('settings')).toBe('pnl');
  });
});
