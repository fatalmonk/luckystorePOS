import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-query', async () => await vi.importActual('@tanstack/react-query'));

const state = vi.hoisted(() => ({
  orderStatus: 'pending',
  queueCalls: [] as Array<{ storeId: string; options: Record<string, unknown> }>,
  getQueue: vi.fn(),
}));

vi.mock('../../lib/AuthContext', () => ({ useAuth: () => ({ storeId: 'store-1' }) }));
vi.mock('../../lib/api', () => ({
  api: { dashboard: { getDeliveryOrdersForQueue: state.getQueue } },
}));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      update: (values: { status: string }) => ({
        eq: async () => {
          state.orderStatus = values.status;
          return { error: null };
        },
      }),
    }),
  },
}));
vi.mock('@/hooks', () => ({ useRealtimeSubscription: vi.fn() }));
vi.mock('@/components', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
  SkeletonCard: () => <div data-testid="skeleton-card" />,
  ErrorState: ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
    <div role="alert">
      {message}
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  ),
  useNotify: () => ({ notify: vi.fn() }),
}));
vi.mock('react-i18next', async () => {
  const en = (await import('../../lib/i18n/locales/en/translation.json')).default;
  return {
    useTranslation: () => ({
      t: (key: string, options?: Record<string, unknown>) => {
        const value = key
          .split('.')
          .reduce<unknown>(
            (current, part) =>
              typeof current === 'object' && current !== null
                ? (current as Record<string, unknown>)[part]
                : undefined,
            en,
          );
        return typeof value === 'string'
          ? value.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
              String(options?.[name] ?? ''),
            )
          : key;
      },
    }),
  };
});

import { DeliveryOrdersPage } from './DeliveryOrdersPage';

const order = {
  id: 'order-1',
  order_number: 'LS-1001',
  tenant_id: 'tenant-1',
  store_id: 'store-1',
  customer_name: 'Test Customer',
  customer_phone: '0123456789',
  customer_address: 'Chawkbazar, Chattogram',
  notes: null,
  items: [],
  subtotal: 100,
  delivery_fee: 40,
  total: 140,
  status: 'pending',
  payment_method: 'cash',
  created_at: '2026-12-13T10:00:00.000Z',
};

function renderPage(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <DeliveryOrdersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('DeliveryOrdersPage strict queue', () => {
  beforeEach(() => {
    state.orderStatus = 'pending';
    state.queueCalls = [];
    state.getQueue.mockReset();
    state.getQueue.mockImplementation(async (storeId: string, options: Record<string, unknown>) => {
      state.queueCalls.push({ storeId, options });
      if (options.status) {
        return state.orderStatus === options.status
          ? [{ ...order, status: state.orderStatus }]
          : [];
      }
      return [{ ...order, status: state.orderStatus }];
    });
  });

  afterEach(() => cleanup());

  it('honours direct strict URLs, suppresses reminders, confirms out of the queue and preserves the default view', async () => {
    renderPage('/delivery-orders?status=pending&sort=oldest');

    expect(await screen.findByText('LS-1001')).toBeInTheDocument();
    expect(state.getQueue).toHaveBeenCalledWith('store-1', { status: 'pending', sort: 'oldest', cursor: undefined, limit: 50 });
    expect(
      screen.getByText('Showing pending delivery orders, oldest first.'),
    ).toBeInTheDocument();

    expect(screen.getByRole('textbox', { name: 'Search delivery orders' })).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Filter delivery orders by status' }),
    ).toBeInTheDocument();
    const confirmButton = screen.getByRole('button', { name: 'Confirm' });
    expect(confirmButton).toHaveClass('focus-visible:ring-2');
    const user = userEvent.setup();
    for (let tab = 0; tab < 8 && document.activeElement !== confirmButton; tab += 1) {
      await user.tab();
    }
    expect(confirmButton).toHaveFocus();
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(screen.queryByText('LS-1001')).not.toBeInTheDocument();
      expect(screen.getByText('No pending delivery orders right now.')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Show all orders' }));

    expect(await screen.findByText('LS-1001')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    expect(state.getQueue).toHaveBeenLastCalledWith('store-1', { sort: 'newest', cursor: undefined, limit: 50 });
  });

  it('shows a retryable error instead of an empty queue when the strict read fails', async () => {
    state.getQueue.mockRejectedValueOnce(new Error('permission denied'));
    renderPage('/delivery-orders?status=pending&sort=oldest');

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load delivery orders.');
    expect(screen.queryByText('No pending delivery orders right now.')).not.toBeInTheDocument();
    expect(state.getQueue).toHaveBeenCalledWith('store-1', { status: 'pending', sort: 'oldest', cursor: undefined, limit: 50 });

    state.getQueue.mockImplementation(async () => [{ ...order, status: 'pending' }]);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('LS-1001')).toBeInTheDocument();
  });

  it.each([
    ['49 rows', 49],
    ['an empty page', 0],
  ])('does not offer another page when the response contains %s', async (_description, rowCount) => {
    const rows = Array.from({ length: rowCount }, (_, index) => ({
      ...order,
      id: `order-${index}`,
      order_number: `LS-${2000 + index}`,
    }));
    state.getQueue.mockResolvedValueOnce(rows);
    renderPage('/delivery-orders');

    if (rowCount === 0) {
      expect(await screen.findByText('No orders found')).toBeInTheDocument();
    } else {
      expect(await screen.findByText('LS-2000')).toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'Load More' })).not.toBeInTheDocument();
  });

  it('uses the last-row cursor and appends the next page without clearing current orders', async () => {
    const firstPage = Array.from({ length: 50 }, (_, index) => ({
      ...order,
      id: `order-${index}`,
      order_number: `LS-${3000 + index}`,
      created_at: new Date(Date.UTC(2026, 11, 13, 10, 0, index)).toISOString(),
    }));
    const nextOrder = {
      ...order,
      id: 'order-50',
      order_number: 'LS-3050',
      created_at: new Date(Date.UTC(2026, 11, 13, 10, 1, 0)).toISOString(),
    };
    let resolveNextPage!: (rows: typeof firstPage) => void;
    state.getQueue.mockImplementation(async (storeId: string, options: Record<string, unknown>) => {
      state.queueCalls.push({ storeId, options });
      if (options.cursor) {
        return new Promise<typeof firstPage>((resolve) => {
          resolveNextPage = resolve;
        });
      }
      return firstPage;
    });
    const user = userEvent.setup();
    renderPage('/delivery-orders');

    expect(await screen.findByText('LS-3000')).toBeInTheDocument();
    const loadMore = await screen.findByRole('button', { name: 'Load More' });
    await user.click(loadMore);

    expect(await screen.findByText('Loading more...')).toBeInTheDocument();
    expect(screen.getByText('LS-3049')).toBeInTheDocument();
    expect(screen.queryByText('LS-3050')).not.toBeInTheDocument();

    resolveNextPage([nextOrder]);
    expect(await screen.findByText('LS-3050')).toBeInTheDocument();
    expect(screen.getByText('LS-3000')).toBeInTheDocument();
    expect(state.queueCalls).toHaveLength(2);
    expect(state.queueCalls[1]).toMatchObject({
      storeId: 'store-1',
      options: {
        cursor: { created_at: firstPage[49].created_at, id: firstPage[49].id },
        limit: 50,
      },
    });
    expect(screen.queryByRole('button', { name: 'Load More' })).not.toBeInTheDocument();
  });
});
