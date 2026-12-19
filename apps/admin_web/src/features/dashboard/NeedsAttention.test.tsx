import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-query', async () => await vi.importActual('@tanstack/react-query'));

const auth = vi.hoisted(() => ({ storeId: 'store-1' }));
vi.mock('../../lib/AuthContext', () => ({ useAuth: () => ({ storeId: auth.storeId }) }));

const apiMocks = vi.hoisted(() => ({
  summary: vi.fn(),
  list: vi.fn(),
}));
vi.mock('../../lib/api', () => ({
  api: {
    dashboard: { getPendingDeliverySummary: apiMocks.summary },
    inventory: { listForPricing: apiMocks.list },
  },
}));

vi.mock('react-i18next', async () => {
  const en = (await import('../../lib/i18n/locales/en/translation.json')).default;
  return {
    useTranslation: () => ({
      i18n: { language: 'en' },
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

import { NeedsAttention, StatusChip } from './NeedsAttention';
import {
  isSnapshotStale,
  isSnapshotStaleFor,
  PRICING_STALE_AFTER_MS,
  STALE_AFTER_MS,
} from './needsAttentionState';

function renderCard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <NeedsAttention />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { queryClient, ...utils };
}

const priced = (overrides: Record<string, unknown> = {}) => ({
  id: 'item-1',
  name: 'Product',
  current_qty: 5,
  reorder_status: 'ok',
  price: 100,
  cost: 80,
  ...overrides,
});

describe('NeedsAttention', () => {
  beforeEach(() => {
    auth.storeId = 'store-1';
    apiMocks.summary.mockReset();
    apiMocks.list.mockReset();
    apiMocks.summary.mockResolvedValue({ count: 0, oldestCreatedAt: null });
    apiMocks.list.mockResolvedValue([]);
  });

  afterEach(() => cleanup());

  it('is hidden for users without a resolved store', () => {
    auth.storeId = '';
    const { container } = renderCard();

    expect(container).toBeEmptyDOMElement();
    expect(apiMocks.summary).not.toHaveBeenCalled();
    expect(apiMocks.list).not.toHaveBeenCalled();
  });

  it('shows loading states without claiming a count or an all-clear', () => {
    apiMocks.summary.mockReturnValue(new Promise(() => {}));
    apiMocks.list.mockReturnValue(new Promise(() => {}));
    renderCard();

    expect(screen.getByRole('region', { name: 'Needs attention' })).toBeInTheDocument();
    expect(screen.getByText('Checking pending delivery orders…')).toBeInTheDocument();
    expect(screen.getByText('Checking inventory pricing…')).toBeInTheDocument();
    expect(screen.queryByText(/awaiting confirmation/)).not.toBeInTheDocument();
    expect(screen.queryByText('All deliveries confirmed')).not.toBeInTheDocument();
    expect(screen.queryByText('No below-cost items found')).not.toBeInTheDocument();
  });

  it('labels pending and healthy signals with standardized status chips', async () => {
    apiMocks.summary.mockResolvedValue({ count: 2, oldestCreatedAt: null });
    const { unmount } = renderCard();

    expect(await screen.findByText('Pending')).toBeInTheDocument();
    // Pricing has no items in the default fixtures: a verified-empty healthy chip.
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    unmount();
    cleanup();

    apiMocks.summary.mockResolvedValue({ count: 0, oldestCreatedAt: null });
    renderCard();
    expect((await screen.findAllByText('Healthy')).length).toBe(2);
  });

  it('labels unavailable sources with failed chips and never an all-clear', async () => {
    apiMocks.summary.mockRejectedValue(new Error('network down'));
    apiMocks.list.mockRejectedValue(new Error('network down'));
    renderCard();

    expect((await screen.findAllByText('Failed')).length).toBe(2);
    expect(screen.queryByText('Healthy')).not.toBeInTheDocument();
    expect(screen.queryByText('All deliveries confirmed')).not.toBeInTheDocument();
  });

  it('shows the pending count, age and strict queue deep link', async () => {
    apiMocks.summary.mockResolvedValue({
      count: 7,
      oldestCreatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    });
    renderCard();

    expect(await screen.findByText('7 delivery orders awaiting confirmation')).toBeInTheDocument();
    expect(screen.getByText('Oldest waiting: 2 days')).toBeInTheDocument();
    expect(screen.getByText('These storefront orders are still pending confirmation.')).toBeInTheDocument();
    const reviewLink = screen.getByRole('link', { name: /Review pending orders/ });
    expect(reviewLink).toHaveAttribute(
      'href',
      '/delivery-orders?status=pending&sort=oldest',
    );
    expect(reviewLink).toHaveClass('bg-primary', 'text-primary-on', 'focus-visible:ring-ring');
    expect(reviewLink).not.toHaveClass('text-white');
    expect(screen.queryByText(/overdue/i)).not.toBeInTheDocument();
  });

  it('uses singular copy for one pending order and omits age when unrecorded', async () => {
    apiMocks.summary.mockResolvedValue({ count: 1, oldestCreatedAt: null });
    renderCard();

    expect(await screen.findByText('1 delivery order awaiting confirmation')).toBeInTheDocument();
    expect(screen.queryByText(/Oldest waiting/)).not.toBeInTheDocument();
  });

  it('shows a delivery-only all-clear on a successful zero', async () => {
    renderCard();

    expect(await screen.findByText('All deliveries confirmed')).toBeInTheDocument();
    expect(screen.getByText('No delivery orders are awaiting confirmation.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Review pending orders/ })).not.toBeInTheDocument();
  });

  it('shows delivery unavailable with retry and never a false zero', async () => {
    apiMocks.summary.mockRejectedValueOnce(new Error('permission denied'));
    renderCard();

    expect(await screen.findByText('Pending delivery orders unavailable')).toBeInTheDocument();
    expect(screen.queryByText('All deliveries confirmed')).not.toBeInTheDocument();
    expect(screen.queryByText(/awaiting confirmation/)).not.toBeInTheDocument();

    apiMocks.summary.mockResolvedValueOnce({ count: 2, oldestCreatedAt: null });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('2 delivery orders awaiting confirmation')).toBeInTheDocument();
    expect(apiMocks.summary).toHaveBeenCalledTimes(2);
  });

  it('labels a stale delivery snapshot and offers refresh without an all-clear', async () => {
    apiMocks.summary.mockRejectedValue(new Error('network down'));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    queryClient.setQueryData(
      ['pending-delivery-summary', 'store-1'],
      { count: 0, oldestCreatedAt: null },
      { updatedAt: Date.now() - STALE_AFTER_MS - 1000 },
    );

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NeedsAttention />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('Showing the last known count. It may be out of date.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Stale')).toBeInTheDocument();
    expect(screen.getByText('0 delivery orders awaiting confirmation')).toBeInTheDocument();
    expect(screen.queryByText('All deliveries confirmed')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Review pending orders/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });

  it('keeps the source deep link on a stale snapshot with pending orders', async () => {
    apiMocks.summary.mockRejectedValue(new Error('network down'));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    queryClient.setQueryData(
      ['pending-delivery-summary', 'store-1'],
      { count: 3, oldestCreatedAt: null },
      { updatedAt: Date.now() - STALE_AFTER_MS - 1000 },
    );

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NeedsAttention />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('3 delivery orders awaiting confirmation')).toBeInTheDocument();
    expect(
      screen.getByText('Showing the last known count. It may be out of date.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Review pending orders/ })).toHaveAttribute(
      'href',
      '/delivery-orders?status=pending&sort=oldest',
    );
  });

  it('shows below-cost items with why, age, partial coverage and source deep link', async () => {
    apiMocks.summary.mockResolvedValue({ count: 1, oldestCreatedAt: null });
    apiMocks.list.mockResolvedValue([
      priced({ id: 'a', name: 'Tea', price: 925, cost: 975, last_updated: new Date().toISOString() }),
      priced({ id: 'b', name: 'Biscuit', price: 90, cost: 100 }),
      priced({ id: 'c', name: 'Salt', price: 40, cost: 30 }),
      priced({ id: 'd', name: 'Unknown price', price: 0, cost: 30 }),
    ]);
    renderCard();

    expect(await screen.findByText('2 items priced below cost')).toBeInTheDocument();
    expect(screen.getByText('Recorded sale price is lower than recorded cost.')).toBeInTheDocument();
    expect(
      screen.getByText('1 of 4 items have no usable price and cost, so they are not included in this check.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Tea')).toBeInTheDocument();
    expect(screen.getByText('Biscuit')).toBeInTheDocument();
    expect(screen.getByText('৳50.00 below cost')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review Tea' })).toHaveAttribute(
      'href',
      '/inventory?filter=below-cost',
    );
    expect(screen.getByText('Needs review')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.queryByText('Salt')).not.toBeInTheDocument();
    const pricingLink = screen.getByRole('link', { name: /Review below-cost items/ });
    expect(pricingLink).toHaveAttribute(
      'href',
      '/inventory?filter=below-cost',
    );
    expect(pricingLink).toHaveClass('bg-primary', 'text-primary-on', 'focus-visible:ring-ring');
    expect(pricingLink).not.toHaveClass('text-white');
  });

  it('caps visible below-cost rows and reports the remaining count', async () => {
    apiMocks.list.mockResolvedValue(
      Array.from({ length: 5 }, (_, index) =>
        priced({ id: `item-${index}`, name: `Flagged ${index}`, price: 50, cost: 100 }),
      ),
    );
    renderCard();

    expect(await screen.findByText('5 items priced below cost')).toBeInTheDocument();
    expect(screen.getByText('+2 more items flagged below cost')).toBeInTheDocument();
  });

  it('does not claim an all-clear when no item has usable pricing', async () => {
    apiMocks.list.mockResolvedValue([
      priced({ id: 'a', name: 'No price', price: 0, cost: 80 }),
      priced({ id: 'b', name: 'No cost', price: 80, cost: 0 }),
    ]);
    renderCard();

    expect(await screen.findByText('Pricing coverage unavailable')).toBeInTheDocument();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
    expect(
      screen.getByText('2 of 2 items have no usable price and cost, so they are not included in this check.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('No below-cost items found')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review inventory' })).toHaveAttribute(
      'href',
      '/inventory',
    );
  });

  it('reports partial coverage instead of a full all-clear when only some items are priced', async () => {
    apiMocks.list.mockResolvedValue([
      priced({ id: 'a', name: 'Healthy', price: 120, cost: 100 }),
      priced({ id: 'b', name: 'Unknown', price: 0, cost: 100 }),
    ]);
    renderCard();

    expect(
      await screen.findByText('No below-cost items found in 1 priced items'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Some items have incomplete or zero pricing, so this is not a full all-clear.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('1 of 2 items have no usable price and cost, so they are not included in this check.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('No below-cost items found')).not.toBeInTheDocument();
  });

  it('shows a full all-clear only when every item has complete pricing', async () => {
    apiMocks.list.mockResolvedValue([
      priced({ id: 'a', name: 'Healthy', price: 120, cost: 100 }),
      priced({ id: 'b', name: 'Break even', price: 100, cost: 100 }),
    ]);
    renderCard();

    expect(await screen.findByText('No below-cost items found')).toBeInTheDocument();
    expect(
      screen.getByText('All 2 items with usable price and cost are priced at or above cost.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/not included in this check/)).not.toBeInTheDocument();
  });

  it('excludes inactive items from the pricing assessment', async () => {
    apiMocks.list.mockResolvedValue([
      priced({ id: 'a', name: 'Healthy', price: 120, cost: 100 }),
      priced({ id: 'b', name: 'Retired below-cost', price: 50, cost: 100, is_active: false }),
      priced({ id: 'c', name: 'Retired unknown', price: 0, cost: 100, active: false }),
    ]);
    renderCard();

    expect(await screen.findByText('No below-cost items found')).toBeInTheDocument();
    expect(
      screen.getByText('All 1 items with usable price and cost are priced at or above cost.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Retired below-cost')).not.toBeInTheDocument();
    expect(screen.queryByText(/not included in this check/)).not.toBeInTheDocument();
  });

  it('shows pricing unavailable with retry and does not sound an all-clear', async () => {
    apiMocks.list.mockRejectedValueOnce(new Error('rpc failed'));
    renderCard();

    expect(await screen.findByText('Pricing check unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No below-cost items found')).not.toBeInTheDocument();

    apiMocks.list.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('No inventory items to check')).toBeInTheDocument();
    expect(apiMocks.list).toHaveBeenCalledTimes(2);
  });

  it('labels a stale pricing snapshot and offers refresh', async () => {
    apiMocks.list.mockRejectedValue(new Error('network down'));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    queryClient.setQueryData(
      ['dashboard-pricing-inventory', 'store-1'],
      [priced({ id: 'a', name: 'Flagged', price: 50, cost: 100 })],
      { updatedAt: Date.now() - PRICING_STALE_AFTER_MS - 1000 },
    );

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NeedsAttention />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('Showing the last known pricing result. It may be out of date.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Needs review')).toBeInTheDocument();
    expect(screen.getByText('1 item priced below cost')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Review below-cost items/ })).toHaveAttribute(
      'href',
      '/inventory?filter=below-cost',
    );
  });

  it('shows a stale chip instead of healthy when an empty pricing snapshot is stale', async () => {
    apiMocks.list.mockRejectedValue(new Error('network down'));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    queryClient.setQueryData(
      ['dashboard-pricing-inventory', 'store-1'],
      [],
      { updatedAt: Date.now() - PRICING_STALE_AFTER_MS - 1000 },
    );

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NeedsAttention />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('Showing the last known pricing result. It may be out of date.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('All deliveries confirmed')).toBeInTheDocument();
    expect(screen.getByText('Stale')).toBeInTheDocument();
    expect(screen.getByText('No inventory items to check')).toBeInTheDocument();
    // Delivery resolved healthy (0 pending), pricing MUST be Stale — never a second Healthy chip.
    expect(screen.getAllByText('Healthy')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });

  it('shows a stale chip when an unknown-coverage pricing snapshot is stale', async () => {
    apiMocks.list.mockRejectedValue(new Error('network down'));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    });
    queryClient.setQueryData(
      ['dashboard-pricing-inventory', 'store-1'],
      [priced({ id: 'a', name: 'No cost', price: 80, cost: 0 })],
      { updatedAt: Date.now() - PRICING_STALE_AFTER_MS - 1000 },
    );

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NeedsAttention />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText('Showing the last known pricing result. It may be out of date.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Stale')).toBeInTheDocument();
    expect(screen.queryByText('Unknown')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });

  it('renders standardized StatusChip tones with compiled Tailwind token classes', () => {
    const { container } = render(
      <div>
        <StatusChip tone="pending" label="Pending" />
        <StatusChip tone="review" label="Needs review" />
        <StatusChip tone="stale" label="Stale" />
        <StatusChip tone="unknown" label="Unknown" />
        <StatusChip tone="failed" label="Failed" />
        <StatusChip tone="healthy" label="Healthy" />
      </div>,
    );

    expect(screen.getByText('Pending')).toHaveClass('bg-warning-subtle', 'text-warm-warning');
    expect(screen.getByText('Needs review')).toHaveClass('bg-warning-subtle', 'text-warm-warning');
    expect(screen.getByText('Stale')).toHaveClass('bg-primary-subtle', 'text-muted-foreground');
    expect(screen.getByText('Unknown')).toHaveClass('bg-warm-bg', 'text-muted-foreground');
    expect(screen.getByText('Failed')).toHaveClass('bg-danger-subtle', 'text-warm-danger');
    expect(screen.getByText('Healthy')).toHaveClass('bg-success-subtle', 'text-warm-success');
    expect(container.innerHTML).not.toMatch(/bg-warm-(?:warning|danger|success)-bg/);
  });

  it('marks a snapshot stale at the configured boundary', () => {
    const now = 1_800_000_000_000;
    expect(isSnapshotStale(0, now)).toBe(false);
    expect(isSnapshotStale(now - STALE_AFTER_MS + 1, now)).toBe(false);
    expect(isSnapshotStale(now - STALE_AFTER_MS, now)).toBe(true);
    expect(isSnapshotStaleFor(now - PRICING_STALE_AFTER_MS, PRICING_STALE_AFTER_MS, now)).toBe(
      true,
    );
    expect(
      isSnapshotStaleFor(now - PRICING_STALE_AFTER_MS + 1, PRICING_STALE_AFTER_MS, now),
    ).toBe(false);
  });

  it('uses valid border-warm-border tokens instead of border-warm-border-warm', async () => {
    const { container } = renderCard();
    await screen.findByText('All deliveries confirmed');
    expect(container.innerHTML).not.toContain('border-warm-border-warm');
    expect(container.innerHTML).toContain('border-warm-border');
  });
});
