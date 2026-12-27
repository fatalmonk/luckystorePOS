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
    expect(screen.getByRole('option', { name: 'With competitor price' })).toBeInTheDocument();
    fireEvent.change(filter, { target: { value: 'with-competitor-price' } });
    expect(onListFilterChange).toHaveBeenCalledWith('with-competitor-price');
  });

  it('offers both search filters only for active inventory and exposes brand retry instead of pretending empty', () => {
    const onRetryBrands = vi.fn();
    const baseProps = {
      searchTerm: '',
      onSearchChange: vi.fn(),
      onListFilterChange: vi.fn(),
      sortBy: 'name-asc',
      onSortChange: vi.fn(),
      onOpenBarcode: vi.fn(),
      categoryOptions: [{ value: 'c', label: 'Grocery' }],
      onCategoryChange: vi.fn(),
      brandOptions: [] as { value: string; label: string }[],
      brandValue: 'fresh',
      brandLabel: 'Fresh',
      onBrandChange: vi.fn(),
      onRetryBrands,
      brandState: 'error' as const,
    };

    const view = render(<InventoryFilterToolbar {...baseProps} listFilter="all" />);
    expect(screen.getByRole('button', { name: 'Category: All categories' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Brand: Fresh' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry brands' }));
    expect(onRetryBrands).toHaveBeenCalled();

    view.rerender(<InventoryFilterToolbar {...baseProps} listFilter="wishlist" />);
    expect(screen.queryByRole('button', { name: /Brand:/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Category: All categories' })).toBeNull();
  });
});
