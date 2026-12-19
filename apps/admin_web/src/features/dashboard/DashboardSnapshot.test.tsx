import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const { listForPricing, observedQueryKeys } = vi.hoisted(() => ({
  listForPricing: vi.fn(),
  observedQueryKeys: [] as readonly unknown[][],
}));

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tanstack/react-query')>(),
  useQuery: (options: { queryKey: readonly unknown[]; enabled?: boolean }) => {
    observedQueryKeys.push(options.queryKey);
    return {
      data: undefined,
      status: options.enabled === false ? 'pending' : 'success',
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
});
