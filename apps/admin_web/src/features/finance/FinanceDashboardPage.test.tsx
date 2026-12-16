import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const captured = vi.hoisted(() => ({
  expenseProps: [] as Array<{ initialShowForm?: boolean }>,
}));

vi.mock('../../lib/AuthContext', () => ({ useAuth: () => ({ storeId: 'store-1' }) }));
vi.mock('../../lib/api', () => ({
  api: { dailySales: { getFirstSaleDate: vi.fn().mockResolvedValue(null) } },
}));
vi.mock('@/components', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock('../sales/DailySalesTab', () => ({ DailySalesTab: () => <div>Daily sales tab</div> }));
vi.mock('./ProfitAndLossTab', () => ({ ProfitAndLossTab: () => <div>P&L tab</div> }));
vi.mock('./DaybookTab', () => ({ DaybookTab: () => <div>Daybook tab</div> }));
vi.mock('../expenses/ExpensesTab', () => ({
  ExpensesTab: (props: { initialShowForm?: boolean }) => {
    captured.expenseProps.push(props);
    return <div>Expenses tab</div>;
  },
}));

import { FinanceDashboardPage } from './FinanceDashboardPage';

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

function renderAt(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <FinanceDashboardPage />
      <LocationProbe />
    </MemoryRouter>,
  );
}

describe('FinanceDashboardPage URL tabs', () => {
  afterEach(() => {
    cleanup();
    captured.expenseProps = [];
  });

  it('opens the Expenses tab and add-expense deep link from the URL', () => {
    renderAt('/finance?tab=expenses&action=new');

    expect(screen.getByText('Expenses tab')).toBeInTheDocument();
    expect(captured.expenseProps.some((props) => props.initialShowForm === true)).toBe(true);
  });

  it('falls back to Profit & Loss and keeps tab state in the URL when switching', () => {
    renderAt('/finance?tab=unknown');

    expect(screen.getByText('P&L tab')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Expenses/ }));

    expect(screen.getByText('Expenses tab')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/finance?tab=expenses');
  });
});
