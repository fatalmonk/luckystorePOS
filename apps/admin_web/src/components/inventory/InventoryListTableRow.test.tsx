import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InventoryListTableRow } from './InventoryListTableRow';

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/hooks', () => ({
  useImageUpload: () => ({ mutateAsync: vi.fn() }),
  useMagneticHover: () => ({ current: null }),
}));
vi.mock('@/components', () => ({
  CategoryPicker: () => null,
  EditableCell: () => null,
  ImageUploadZone: () => null,
}));
vi.mock('@gsap/react', () => ({ useGSAP: vi.fn() }));
vi.mock('./SmartPricingEditor', () => ({ SmartPricingEditor: () => <span>Smart pricing panel</span> }));

describe('InventoryListTableRow stock meaning', () => {
  it('shows on-hand status alongside available and reserved quantities', () => {
    render(
      <table>
        <tbody>
          <InventoryListTableRow
            item={{
              id: 'reserved-stock-item',
              name: 'Rice',
              current_qty: 4,
              available_qty: 1,
              reserved_qty: 3,
              min_qty: 3,
              reorder_status: 'OK',
            }}
            virtualRowSize={72}
            onRowHeightChange={vi.fn()}
            isSelected={false}
            isOpen={false}
            editingCell={null}
            setEditingCell={vi.fn()}
            onToggleOpen={vi.fn()}
            onClick={vi.fn()}
            onViewHistory={vi.fn()}
            onEditProduct={vi.fn()}
            onDelete={vi.fn()}
            onToggleSelect={vi.fn()}
          />
        </tbody>
      </table>,
    );

    expect(screen.getByText('1')).toHaveClass('tabular-nums', 'text-sm');
    expect(screen.getByText('Avail')).toHaveClass('text-text-secondary');
    expect(screen.getByText('3')).toHaveClass('tabular-nums', 'text-sm');
    expect(screen.getByText('Rsvd')).toHaveClass('text-text-secondary');
    const onHandStatus = screen.getByRole('button', {
      name: 'On-hand status: OK, based on 4 physical units on hand. Click or press Enter to update stock.',
    });
    expect(onHandStatus).toHaveClass('min-h-6');
    expect(onHandStatus).toBeInTheDocument();
    expect(screen.getByText('4 on hand')).toBeInTheDocument();
  });
});

describe('InventoryListTableRow layout controls', () => {
  it('keeps price aligned independently of Smart Pricing and retains the menu action', () => {
    const onRowHeightChange = vi.fn();
    render(<table><tbody><InventoryListTableRow
      item={{ id: 'p', name: 'Rice', current_qty: 4, available_qty: 1, reserved_qty: 3, reorder_status: 'OK', price: 100 }}
      virtualRowSize={72} onRowHeightChange={onRowHeightChange}
      isSelected={false} isOpen editingCell={null} setEditingCell={vi.fn()}
      onToggleOpen={vi.fn()} onClick={vi.fn()} onViewHistory={vi.fn()}
      onEditProduct={vi.fn()} onDelete={vi.fn()} onToggleSelect={vi.fn()}
    /></tbody></table>);
    const priceCell = screen.getByRole('button', { name: 'Edit selling price: ৳100' }).closest('td')!;
    expect(within(priceCell).queryByRole('button', { name: /Smart Pricing/i })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Smart Pricing' }));
    expect(screen.getByText('Smart pricing panel')).toBeInTheDocument();
    fireEvent.doubleClick(screen.getByRole('button', { name: 'Resize row for Rice' }));
    expect(onRowHeightChange).toHaveBeenCalledWith(72);
  });
});
