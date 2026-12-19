import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const { listForPricing, observedQueryKeys, inventoryResult } = vi.hoisted(() => ({
  listForPricing: vi.fn(),
  observedQueryKeys: [] as readonly unknown[][],
  inventoryResult: { data: [] as Array<Record<string, unknown>> },
}));

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tanstack/react-query')>(),
  useQuery: (options: { queryKey: readonly unknown[]; enabled?: boolean }) => {
    observedQueryKeys.push(options.queryKey);
    return {
      data: inventoryResult.data,
      status: 'success',
      refetch: vi.fn(),
    };
  },
}));

vi.mock('../../lib/api', () => ({
  api: { inventory: { listForPricing } },
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { language: 'en' } }),
}));

import { DashboardSnapshot } from './DashboardSnapshot';

describe('DashboardSnapshot', () => {
  it('uses a disabled query key and does not request inventory without a store', () => {
    listForPricing.mockReset();
    observedQueryKeys.length = 0;
    inventoryResult.data = [];
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <DashboardSnapshot
            sales={0}
            salesStatus="success"
            expenses={[]}
            expensesStatus="success"
            onRetrySales={vi.fn()}
            onRetryExpenses={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(listForPricing).not.toHaveBeenCalled();
    expect(observedQueryKeys).toContainEqual(['pricingInventory', 'disabled']);
    queryClient.clear();
  });

  it('labels dashboard stock counts as on-hand when reservations reduce availability', () => {
    inventoryResult.data = [{
      id: 'reserved-stock-item',
      current_qty: 4,
      available_qty: 1,
      reserved_qty: 3,
      min_qty: 3,
      reorder_status: 'OK',
    }];
    const queryClient = new QueryClient();

    const { getByRole } = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <DashboardSnapshot
            storeId="store-1"
            sales={0}
            salesStatus="success"
            expenses={[]}
            expensesStatus="success"
            onRetrySales={vi.fn()}
            onRetryExpenses={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const lowStockRegion = getByRole('region', { name: 'Low On-hand Stock' });
    expect(lowStockRegion).toHaveTextContent('0');
    expect(lowStockRegion.querySelector('a')).toHaveClass('text-[var(--color-link-text)]');
    expect(getByRole('region', { name: 'No On-hand Stock' })).toHaveTextContent('0');
    queryClient.clear();
    inventoryResult.data = [];
  });
});
