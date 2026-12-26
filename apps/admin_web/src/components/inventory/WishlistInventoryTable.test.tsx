import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WishlistInventoryTable } from './WishlistInventoryTable';
import type { InventoryItem } from '@/types/inventory';
import type { InventoryCompetitorPrice } from '@/lib/api/domains/inventoryTableMetadata';

describe('WishlistInventoryTable', () => {
  it('renders all 50 inactive drafts without mutation controls for non-admins', () => {
    const drafts: InventoryItem[] = Array.from({ length: 50 }, (_, n) => ({
      id: `draft-${n}`,
      name: `Wishlist item ${n + 1}`,
      sku: `WL-261221-${String(n + 1).padStart(3, '0')}`,
      current_qty: 0,
      reorder_status: 'OUT',
      is_active: false,
    }));
    render(<WishlistInventoryTable items={drafts} totalCount={50} canManage={false} onEdit={vi.fn()} onActivate={vi.fn()} />);
    expect(screen.getByText('Wishlist drafts — 50 of 50')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(51);
    expect(screen.getAllByText('Inactive')).toHaveLength(50);
    expect(screen.queryByRole('button', { name: /activate|edit|restock|delete/i })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows verified product image URLs and a clear placeholder for missing images', () => {
    const first: InventoryItem = {
      id: 'draft-img',
      name: 'Sample product',
      sku: 'WL-261221-SAMPLE',
      current_qty: 0,
      reorder_status: 'OUT',
      is_active: false,
      image_url: 'https://images.luckystore1947.com/products/sample.webp',
    };
    const second: InventoryItem = { ...first, id: 'draft-no-img', name: 'Missing image', image_url: undefined };
    render(<WishlistInventoryTable
      items={[first, second]} totalCount={2} canManage={false}
      onEdit={vi.fn()} onActivate={vi.fn()}
    />);
    const img = screen.getByRole('img', { name: 'Sample product product image' });
    expect(img).toHaveAttribute('src', first.image_url);
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(screen.getByRole('img', { name: 'No product image' })).toBeInTheDocument();
  });

  it('warns about any unexpected nonzero physical stock', () => {
    render(<WishlistInventoryTable items={[{
      id: 'draft-1',
      name: 'Draft',
      sku: 'WL-261221-001',
      current_qty: 2,
      reorder_status: 'OK',
      is_active: false,
    }]} totalCount={1} canManage={false} onEdit={vi.fn()} onActivate={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Stock mismatch');
  });

  it('shows MRP and verified linked competitor prices, with explicit missing and loading/error states', () => {
    const base: InventoryItem = {
      id: 'draft-priced',
      name: 'Priced product',
      sku: 'WL-261221-1',
      current_qty: 0,
      reorder_status: 'OUT',
      is_active: false,
      mrp: 175,
    };
    const items: InventoryItem[] = [
      base,
      { ...base, id: 'draft-missing', name: 'Missing product', sku: 'WL-261221-2', mrp: undefined },
    ];
    const competitorPrices = new Map<string, InventoryCompetitorPrice>([
      ['draft-priced', {
        item_id: 'draft-priced',
        competitor_key: 'shwapno',
        competitor_name: 'Shwapno',
        competitor_price: 120,
        observed_at: '2026-12-25T00:00:00Z',
        status: 'stale',
      }],
    ]);
    const props = { items, totalCount: 2, canManage: false, onEdit: vi.fn(), onActivate: vi.fn() };
    const { rerender } = render(
      <WishlistInventoryTable {...props} competitorPrices={competitorPrices} />,
    );

    expect(screen.getByRole('columnheader', { name: 'MRP' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Competitor Price' })).toBeInTheDocument();
    const pricedRow = screen.getByText('Priced product').closest('tr')!;
    expect(within(pricedRow).getByText('৳175')).toBeInTheDocument();
    expect(within(pricedRow).getByText('৳120')).toBeInTheDocument();
    expect(within(pricedRow).getByText('Shwapno · stale')).toBeInTheDocument();
    const missingCells = within(screen.getByText('Missing product').closest('tr')!).getAllByRole('cell');
    expect(missingCells[3]).toHaveTextContent('—');
    expect(within(missingCells[4]).getByTitle('No verified linked competitor price')).toBeInTheDocument();

    rerender(<WishlistInventoryTable {...props} competitorPrices={competitorPrices} competitorState="loading" />);
    expect(within(screen.getByText('Priced product').closest('tr')!).getByText('Loading…')).toBeInTheDocument();
    rerender(<WishlistInventoryTable {...props} competitorPrices={competitorPrices} competitorState="error" />);
    expect(within(screen.getByText('Priced product').closest('tr')!).getByText('Unavailable')).toBeInTheDocument();
  });

  it('shows the verified source page link and rejects unsafe URLs', () => {
    const base: InventoryItem = {
      id: 'draft-safe',
      name: 'Safe product',
      sku: 'WL-261221-SAFE',
      current_qty: 0,
      reorder_status: 'OUT',
      is_active: false,
    };
    const items: InventoryItem[] = [
      base,
      { ...base, id: 'draft-unsafe', name: 'Unsafe product', sku: 'WL-261221-UNSAFE' },
      { ...base, id: 'draft-http', name: 'HTTP product', sku: 'WL-261221-HTTP' },
      { ...base, id: 'draft-no-url', name: 'No URL product', sku: 'WL-261221-NOURL' },
    ];
    const price = (item_id: string, competitor_product_url: string | null) => ({
      item_id,
      competitor_key: 'khulshi-mart',
      competitor_name: 'Khulshi Mart',
      competitor_price: 1145,
      observed_at: '2026-12-25T00:00:00Z',
      status: 'fresh' as const,
      competitor_product_url,
    });
    const competitorPrices = new Map<string, InventoryCompetitorPrice>([
      ['draft-safe', price('draft-safe', 'https://khulshimart.com/product/safe')],
      ['draft-unsafe', price('draft-unsafe', 'javascript:alert(1)')],
      ['draft-http', price('draft-http', 'http://khulshimart.com/product/http')],
      ['draft-no-url', price('draft-no-url', null)],
    ]);
    render(<WishlistInventoryTable items={items} totalCount={4} canManage={false}
      competitorPrices={competitorPrices} onEdit={vi.fn()} onActivate={vi.fn()} />);

    const link = screen.getByRole('link', { name: 'View source page for Safe product on Khulshi Mart' });
    expect(link).toHaveAttribute('href', 'https://khulshimart.com/product/safe');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('link', { name: /Unsafe product/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /HTTP product/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /No URL product/ })).toBeNull();
  });

  it('gives admins per-item Edit and Activate controls for all 50 drafts', () => {
    const items: InventoryItem[] = Array.from({ length: 50 }, (_, n) => ({
      id: `draft-${n + 1}`,
      name: `Draft ${n + 1}`,
      sku: `WL-261221-${n + 1}`,
      current_qty: 0,
      reorder_status: 'OUT',
      is_active: false,
    }));
    const onEdit = vi.fn();
    const onActivate = vi.fn();
    render(<WishlistInventoryTable items={items} totalCount={50} canManage onEdit={onEdit} onActivate={onActivate} />);
    expect(screen.getAllByRole('button', { name: /^Edit WL-261221-/ })).toHaveLength(50);
    expect(screen.getAllByRole('button', { name: /^Activate WL-261221-/ })).toHaveLength(50);
    fireEvent.click(screen.getByRole('button', { name: 'Edit WL-261221-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Activate WL-261221-50' }));
    expect(onEdit).toHaveBeenCalledWith(items[0]);
    expect(onActivate).toHaveBeenCalledWith(items[49]);
  });
});
