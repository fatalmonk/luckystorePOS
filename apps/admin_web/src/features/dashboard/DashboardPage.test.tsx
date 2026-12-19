import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-query', async () => await vi.importActual('@tanstack/react-query'));

const auth = vi.hoisted(() => ({
  storeId: 'store-1',
  user: { name: 'Manager', role: 'admin' } as { name: string; role: string },
}));
const locale = vi.hoisted(() => ({ language: 'en' }));
const apiMocks = vi.hoisted(() => ({
  dashboard: {
    getMissingMetrics: vi.fn(),
    getMonthlyTrend: vi.fn(),
    getDeliveryOrders: vi.fn(),
    getStats: vi.fn(),
    getLowStock: vi.fn(),
    getRetailKpis: vi.fn(),
    getDailySales: vi.fn(),
    getExpenses: vi.fn(),
    getPendingDeliverySummary: vi.fn(),
  },
  reminders: { list: vi.fn() },
  inventory: { hasAny: vi.fn(), list: vi.fn(), listForPricing: vi.fn() },
  settings: {
    getReceiptConfig: vi.fn(),
    getPaymentMethods: vi.fn(),
    getUsers: vi.fn(),
  },
}));

vi.mock('../../lib/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../lib/api', () => ({ api: apiMocks }));
vi.mock('@/lib/supabase', () => {
  const channel = {
    on: () => channel,
    subscribe: () => channel,
  };
  return {
    supabase: {
      channel: () => channel,
      removeChannel: vi.fn(),
    },
  };
});
vi.mock('@/hooks', () => ({ useRealtimeSubscription: vi.fn() }));
vi.mock('@/components', () => ({
  SkeletonCard: () => <div data-testid="skeleton-card" />,
  ErrorState: ({ message }: { message: string }) => <div role="alert">{message}</div>,
  useNotify: () => ({ notify: vi.fn() }),
}));
vi.mock('./HeaderStats', () => ({ HeaderStats: () => null }));
vi.mock('./TrendCard', () => ({ TrendCard: () => null }));
vi.mock('./CashflowChart', () => ({ CashflowChart: () => null }));
vi.mock('./RecentActivity', async () => {
  const React = await import('react');
  return {
    RecentActivity: (props: {
      isLoading?: boolean;
      isError?: boolean;
      isPartial?: boolean;
      activities?: unknown[];
      sourceLinks?: Array<{ to: string; label: string }>;
    }) =>
      React.createElement('div', {
        'data-testid': 'recent-activity',
        'data-loading': String(Boolean(props.isLoading)),
        'data-error': String(Boolean(props.isError)),
        'data-partial': String(Boolean(props.isPartial)),
        'data-activity-count': String(props.activities?.length ?? 0),
        'data-source-links': (props.sourceLinks ?? []).map((l) => l.to).join(','),
      }),
  };
});
vi.mock('./SetupChecklist', () => ({ SetupChecklist: () => <div>Setup checklist</div> }));
vi.mock('react-i18next', async () => {
  const en = (await import('../../lib/i18n/locales/en/translation.json')).default;
  return {
    useTranslation: () => ({
      i18n: { language: locale.language },
      t: (key: string, options?: Record<string, unknown>) => {
        const template = key
          .split('.')
          .reduce<unknown>(
            (current, part) =>
              typeof current === 'object' && current !== null
                ? (current as Record<string, unknown>)[part]
                : undefined,
            en,
          );
        if (typeof template !== 'string') return key;
        return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
          String(options?.[name] ?? ''),
        );
      },
    }),
  };
});

import { DashboardPage } from './DashboardPage';

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return { queryClient, ...render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )};
}

describe('DashboardPage retail command centre', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { name: 'Manager', role: 'admin' };
    locale.language = 'en';
    apiMocks.dashboard.getMissingMetrics.mockResolvedValue({ toReceive: 0, toGive: 0, totalBalance: 0 });
    apiMocks.dashboard.getMonthlyTrend.mockResolvedValue({
      sales: { amount: 0, trend: 0 },
      purchase: { amount: 0, trend: 0 },
      expense: { amount: 0, trend: 0 },
    });
    apiMocks.dashboard.getDeliveryOrders.mockResolvedValue([]);
    apiMocks.dashboard.getStats.mockResolvedValue({ today_sales: 1250 });
    apiMocks.dashboard.getLowStock.mockResolvedValue([]);
    apiMocks.dashboard.getRetailKpis.mockResolvedValue({});
    apiMocks.dashboard.getDailySales.mockResolvedValue([]);
    apiMocks.dashboard.getExpenses.mockResolvedValue([]);
    apiMocks.dashboard.getPendingDeliverySummary.mockResolvedValue({
      count: 2,
      oldestCreatedAt: null,
    });
    apiMocks.reminders.list.mockResolvedValue([]);
    apiMocks.inventory.hasAny.mockResolvedValue(false);
    apiMocks.inventory.list.mockResolvedValue([]);
    apiMocks.inventory.listForPricing.mockResolvedValue([]);
    apiMocks.settings.getReceiptConfig.mockResolvedValue({ store_name: 'Lucky Store' });
    apiMocks.settings.getPaymentMethods.mockResolvedValue([]);
    apiMocks.settings.getUsers.mockResolvedValue([]);
  });

  afterEach(() => cleanup());

  it('offers direct Sale, Purchase and Expense paths with accessible button hierarchy', async () => {
    renderPage();

    const newSaleLink = await screen.findByRole('link', { name: /New Sale/ });
    const purchaseLink = screen.getByRole('link', { name: /Record Purchase/ });
    const expenseLink = screen.getByRole('link', { name: /Record Expense/ });

    expect(newSaleLink).toHaveAttribute('href', '/pos');
    expect(screen.getByText('Sale')).toBeInTheDocument();
    expect(newSaleLink).toHaveClass('bg-primary', 'text-primary-on', 'focus-visible:ring-ring');
    expect(newSaleLink).not.toHaveClass('text-white', 'bg-warm-success');

    expect(purchaseLink).toHaveAttribute('href', '/purchase');
    expect(screen.getByText('Purchase')).toBeInTheDocument();
    expect(purchaseLink).toHaveClass('border-warm-border', 'bg-warm-surface', 'text-warm-fg', 'focus-visible:ring-ring');
    expect(purchaseLink).not.toHaveClass('bg-warm-accent', 'text-white');

    expect(expenseLink).toHaveAttribute('href', '/finance?tab=expenses&action=new');
    expect(screen.getByText('Expense')).toBeInTheDocument();
    expect(expenseLink).toHaveClass('border-warm-border', 'bg-warm-surface', 'text-warm-fg', 'focus-visible:ring-ring');
    expect(expenseLink).not.toHaveClass('bg-warm-accent', 'text-white');
  });

  it('hides the Purchase path for roles that cannot access purchase entry', async () => {
    auth.user = { name: 'Cashier', role: 'cashier' };
    renderPage();

    expect(await screen.findByRole('link', { name: /New Sale/ })).toHaveAttribute('href', '/pos');
    expect(screen.queryByRole('link', { name: /Record Purchase/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Record Expense/ })).toHaveAttribute(
      'href',
      '/finance?tab=expenses&action=new',
    );
  });

  it('renders a nonzero today-sales figure independently of failing finance totals', async () => {
    apiMocks.dashboard.getStats.mockResolvedValue({ today_sales: 1250 });
    apiMocks.dashboard.getDailySales.mockRejectedValue(new Error('finance unavailable'));
    apiMocks.dashboard.getExpenses.mockRejectedValue(new Error('finance unavailable'));

    renderPage();

    expect(await screen.findByText('৳1,250.00')).toBeInTheDocument();
    expect(await screen.findByText('Overview metrics are unavailable.')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Today Sales/i })).toBeInTheDocument();
  });

  it('localizes snapshot sales and expense currency digits in Bengali', async () => {
    locale.language = 'bn';
    apiMocks.dashboard.getStats.mockResolvedValue({ today_sales: 1250.5 });
    renderPage();

    const expectedSales = `৳${(1250.5).toLocaleString('bn-BD', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    const expectedExpenses = `৳${(0).toLocaleString('bn-BD', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
    expect(await screen.findByText(expectedSales)).toBeInTheDocument();
    expect(await screen.findByText(expectedExpenses)).toBeInTheDocument();
  });

  it('does not let a reminders failure gate the finance overview', async () => {
    apiMocks.reminders.list.mockRejectedValue(new Error('reminders unavailable'));
    renderPage();

    // Finance content renders (no overview error state) despite reminders failing.
    expect(await screen.findByText('৳1,250.00')).toBeInTheDocument();
    expect(screen.queryByText('Overview metrics are unavailable.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Financials' }));
    expect((await screen.findAllByText('To Receive')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Financial metrics are unavailable.')).not.toBeInTheDocument();

    // The failure surfaces only inside the Operations reminders section.
    fireEvent.click(screen.getByRole('button', { name: 'Operations' }));
    expect(await screen.findByText('Reminders are unavailable. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No upcoming reminders')).not.toBeInTheDocument();
  });

  it('marks recent activity partial when only the delivery-orders source fails', async () => {
    apiMocks.dashboard.getDeliveryOrders.mockRejectedValue(new Error('delivery unavailable'));

    const { queryClient, ...utils } = renderPage();

    // Wait for queries to complete (delivery fails, others succeed)
    await waitFor(() => {
      const deliveryState = queryClient.getQueryState(['dashboard-delivery-orders', 'store-1']);
      const expensesState = queryClient.getQueryState(['expenses-dashboard', 'store-1']);
      const dailySalesState = queryClient.getQueryState(['daily-sales-comparison', 'store-1']);
      expect(deliveryState?.status).toBe('error');
      expect(expensesState?.status).toBe('success');
      expect(dailySalesState?.status).toBe('success');
    });

    const activity = await utils.findByTestId('recent-activity');
    expect(activity).toHaveAttribute('data-partial', 'true');
    expect(activity).toHaveAttribute('data-error', 'false');
    expect(activity).toHaveAttribute('data-loading', 'false');
  });

  it('keeps recent activity ready and non-partial when all sources succeed with no activity', async () => {
    const { queryClient, ...utils } = renderPage();

    // Wait for all activity queries to complete
    await waitFor(() => {
      const deliveryState = queryClient.getQueryState(['dashboard-delivery-orders', 'store-1']);
      const expensesState = queryClient.getQueryState(['expenses-dashboard', 'store-1']);
      const dailySalesState = queryClient.getQueryState(['daily-sales-comparison', 'store-1']);
      expect(deliveryState?.status).toBe('success');
      expect(expensesState?.status).toBe('success');
      expect(dailySalesState?.status).toBe('success');
    });

    const activity = await utils.findByTestId('recent-activity');
    expect(activity).toHaveAttribute('data-error', 'false');
    expect(activity).toHaveAttribute('data-partial', 'false');
    expect(activity).toHaveAttribute('data-loading', 'false');
    expect(activity).toHaveAttribute('data-activity-count', '0');
  });

  it('shows no-activity when one source succeeds empty and others are pending (partial success = ready)', async () => {
    let resolveExpenses: (value: unknown[]) => void;
    const expensesPromise = new Promise<unknown[]>((resolve) => {
      resolveExpenses = resolve;
    });
    apiMocks.dashboard.getDeliveryOrders.mockResolvedValue([]);
    apiMocks.dashboard.getDailySales.mockResolvedValue([]);
    apiMocks.dashboard.getExpenses.mockReturnValue(expensesPromise);

    const { queryClient, ...utils } = renderPage();

    // Wait for the query to start and be in loading state
    await waitFor(() => {
      const state = queryClient.getQueryState(['expenses-dashboard', 'store-1']);
      expect(state?.status).toBe('pending');
    });

    // With one success (empty) and one loading, activityState = 'ready' (not loading)
    // Should show "No recent activity" not loading spinner
    const activity = await utils.findByTestId('recent-activity');
    expect(activity).toHaveAttribute('data-loading', 'false');
    expect(activity).toHaveAttribute('data-error', 'false');
    expect(activity).toHaveAttribute('data-partial', 'false');
    expect(activity).toHaveAttribute('data-activity-count', '0');

    // Clean up
    resolveExpenses!([]);
  });

  it('shows available rows while other sources are still pending', async () => {
    let resolveExpenses: (value: unknown[]) => void;
    const expensesPromise = new Promise<unknown[]>((resolve) => {
      resolveExpenses = resolve;
    });
    apiMocks.dashboard.getDeliveryOrders.mockResolvedValue([
      {
        id: 'o1',
        order_number: 'ORD-101',
        customer_name: 'Amina Begum',
        total: 450,
        status: 'pending',
        customer_phone: '01700000000',
        created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      },
    ]);
    apiMocks.dashboard.getDailySales.mockResolvedValue([]);
    apiMocks.dashboard.getExpenses.mockReturnValue(expensesPromise);

    const { queryClient, ...utils } = renderPage();

    // Wait for the query to start and be in loading state
    await waitFor(() => {
      const state = queryClient.getQueryState(['expenses-dashboard', 'store-1']);
      expect(state?.status).toBe('pending');
    });

    // Should show activities (not loading) since rows are available
    const activity = await utils.findByTestId('recent-activity');
    expect(activity).toHaveAttribute('data-loading', 'false');
    expect(activity).toHaveAttribute('data-activity-count', '1');

    // Clean up
    resolveExpenses!([]);
  });

  it('shows partial state (not loading) when a source fails and another is pending', async () => {
    let resolveExpenses: (value: unknown[]) => void;
    const expensesPromise = new Promise<unknown[]>((resolve) => {
      resolveExpenses = resolve;
    });
    apiMocks.dashboard.getDeliveryOrders.mockRejectedValue(new Error('delivery failed'));
    apiMocks.dashboard.getDailySales.mockResolvedValue([]);
    apiMocks.dashboard.getExpenses.mockReturnValue(expensesPromise);

    const { queryClient, ...utils } = renderPage();

    // Wait for delivery to fail and expenses to be pending
    await waitFor(() => {
      const deliveryState = queryClient.getQueryState(['dashboard-delivery-orders', 'store-1']);
      const expensesState = queryClient.getQueryState(['expenses-dashboard', 'store-1']);
      expect(deliveryState?.status).toBe('error');
      expect(expensesState?.status).toBe('pending');
    });

    // activityState = 'partial' (error > 0), NOT 'loading'
    // Should show partial indicator + available rows (empty in this case), NOT loading spinner
    const activity = await utils.findByTestId('recent-activity');
    expect(activity).toHaveAttribute('data-loading', 'false');
    expect(activity).toHaveAttribute('data-partial', 'true');
    expect(activity).toHaveAttribute('data-error', 'false');

    // Clean up
    resolveExpenses!([]);
  });

  it('shows no-activity message only when all sources succeed and no rows returned', async () => {
    const { queryClient, ...utils } = renderPage();

    // Wait for queries to complete
    await waitFor(() => {
      const deliveryState = queryClient.getQueryState(['dashboard-delivery-orders', 'store-1']);
      const expensesState = queryClient.getQueryState(['expenses-dashboard', 'store-1']);
      const dailySalesState = queryClient.getQueryState(['daily-sales-comparison', 'store-1']);
      expect(deliveryState?.status).toBe('success');
      expect(expensesState?.status).toBe('success');
      expect(dailySalesState?.status).toBe('success');
    });

    const activity = await utils.findByTestId('recent-activity');
    expect(activity).toHaveAttribute('data-loading', 'false');
    expect(activity).toHaveAttribute('data-error', 'false');
    expect(activity).toHaveAttribute('data-partial', 'false');
    expect(activity).toHaveAttribute('data-activity-count', '0');
  });

  it('links recent activity to accurately labelled existing routes, not the daybook', async () => {
    apiMocks.dashboard.getDeliveryOrders.mockResolvedValue([
      {
        id: 'o1',
        order_number: 'ORD-101',
        customer_name: 'Amina Begum',
        total: 450,
        status: 'pending',
        customer_phone: '01700000000',
        created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      },
    ]);

    const { queryClient, ...utils } = renderPage();

    // Wait for activity count to be 1 (ensures data processed and component re-rendered)
    await waitFor(() => {
      const activity = utils.getByTestId('recent-activity');
      expect(activity).toHaveAttribute('data-activity-count', '1');
    });

    const activity = await utils.findByTestId('recent-activity');
    // Finance Daybook omits delivery orders, so it must not be the destination.
    expect(activity.getAttribute('data-source-links')).not.toContain('daybook');
    expect(activity.getAttribute('data-source-links')).toBe(
      '/delivery-orders,/finance?tab=expenses,/sales',
    );
  });

  it('keeps the pending-delivery attention card available when finance queries fail', async () => {
    apiMocks.dashboard.getStats.mockRejectedValue(new Error('finance unavailable'));
    apiMocks.dashboard.getDailySales.mockRejectedValue(new Error('finance unavailable'));
    apiMocks.dashboard.getExpenses.mockRejectedValue(new Error('finance unavailable'));

    renderPage();

    expect(await screen.findByText('2 delivery orders awaiting confirmation')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Today Sales/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Financials' }));

    expect(await screen.findByText('Financial metrics are unavailable.')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Needs attention' })).toBeInTheDocument();
    expect(screen.getByText('2 delivery orders awaiting confirmation')).toBeInTheDocument();
  });

  it('places the store snapshot before setup so operating metrics are not pushed below onboarding', () => {
    renderPage();

    const snapshot = screen.getByRole('region', { name: 'Store snapshot' });
    const setup = screen.getByText('Setup checklist');
    expect(snapshot.compareDocumentPosition(setup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
