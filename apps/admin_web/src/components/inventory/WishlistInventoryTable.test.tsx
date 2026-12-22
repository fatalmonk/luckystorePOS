import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WishlistInventoryTable } from './WishlistInventoryTable';
import type { InventoryItem } from '@/types/inventory';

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
