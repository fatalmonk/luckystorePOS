import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InventoryFilterToolbar } from './InventoryFilterToolbar';

describe('InventoryFilterToolbar', () => {
  it('stacks on small screens so inventory search keeps the full row width', () => {
    render(
      <InventoryFilterToolbar
        searchTerm=""
        onSearchChange={vi.fn()}
        listFilter="all"
        onListFilterChange={vi.fn()}
        sortBy="name-asc"
        onSortChange={vi.fn()}
        onOpenBarcode={vi.fn()}
      />,
    );

    const search = screen.getByRole('textbox', { name: 'Search inventory by name or SKU' });
    expect(search.parentElement?.parentElement).toHaveClass('flex-col', 'sm:flex-row');
    expect(search.parentElement).toHaveClass('w-full');
  });

  it('selects Wishlist explicitly and defaults to active inventory', () => {
    const onListFilterChange = vi.fn();
    render(
      <InventoryFilterToolbar
        searchTerm=""
        onSearchChange={vi.fn()}
        listFilter="all"
        onListFilterChange={onListFilterChange}
        sortBy="name-asc"
        onSortChange={vi.fn()}
        onOpenBarcode={vi.fn()}
      />,
    );
    const filter = screen.getByRole('combobox', { name: 'Inventory filter' });
    expect(filter).toHaveValue('all');
    fireEvent.change(filter, { target: { value: 'wishlist' } });
    expect(onListFilterChange).toHaveBeenCalledWith('wishlist');
  });
});
