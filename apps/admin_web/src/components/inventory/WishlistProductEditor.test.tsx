import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WishlistProductEditor } from './WishlistProductEditor';
import type { InventoryItem } from '@/types/inventory';

const draft: InventoryItem = {
  id: 'draft-1',
  name: 'Initial draft',
  sku: 'WL-261221-001',
  current_qty: 0,
  reorder_status: 'OUT',
  is_active: false,
  price: undefined,
  cost: undefined,
  mrp: undefined,
};

describe('WishlistProductEditor', () => {
  it('saves draft fields without exposing stock or activation options', () => {
    const onSave = vi.fn();
    render(<WishlistProductEditor item={draft} categories={[{ id: 'category-1', name: 'Grocery' }]}
      pending={false} onCancel={vi.fn()} onSave={onSave} />);
    expect(screen.queryByRole('button', { name: /^activate/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton', { name: /stock/i })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Wishlist product name' }), { target: { value: 'Updated draft' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Wishlist barcode' }), { target: { value: '1234567890123' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Wishlist category' }), { target: { value: 'category-1' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Wishlist selling price' }), { target: { value: '120' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(onSave).toHaveBeenCalledWith({
      name: 'Updated draft',
      barcode: '1234567890123',
      category_id: 'category-1',
      image_url: null,
      price: 120,
      cost: null,
      mrp: null,
    });
  });

  it('rejects negative draft prices without dispatching a write', () => {
    const onSave = vi.fn();
    render(<WishlistProductEditor item={draft} categories={[]} pending={false} onCancel={vi.fn()} onSave={onSave} />);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Wishlist cost' }), { target: { value: '-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('spinbutton', { name: 'Wishlist cost' })).toBeInvalid();
  });
});
