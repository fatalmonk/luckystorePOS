import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WishlistInventoryTable } from './WishlistInventoryTable';
import type { InventoryItem } from '@/types/inventory';

describe('WishlistInventoryTable', () => {
  it('renders all 50 inactive drafts without any mutation controls', () => {
    const drafts: InventoryItem[] = Array.from({ length: 50 }, (_, n) => ({
      id: `draft-${n}`,
      name: `Wishlist item ${n + 1}`,
      sku: `WL-261221-${String(n + 1).padStart(3, '0')}`,
      current_qty: 0,
      reorder_status: 'OUT',
      is_active: false,
    }));
    render(<WishlistInventoryTable items={drafts} totalCount={50} />);
    expect(screen.getByText('Wishlist drafts — 50 of 50')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(51);
    expect(screen.getAllByText('Inactive')).toHaveLength(50);
    expect(screen.queryByRole('button', { name: /activate|edit|restock|delete/i })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('warns about any unexpected nonzero physical stock', () => {
    render(<WishlistInventoryTable items={[{
      id: 'draft-1',
      name: 'Draft',
      sku: 'WL-261221-001',
      current_qty: 2,
      reorder_status: 'OK',
      is_active: false,
    }]} totalCount={1} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Stock mismatch');
  });
});
