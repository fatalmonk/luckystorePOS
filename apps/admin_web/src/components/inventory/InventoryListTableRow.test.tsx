import { render, screen } from '@testing-library/react';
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

    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('Avail')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Rsvd')).toBeInTheDocument();
    expect(screen.getByRole('button', {
      name: 'On-hand status: OK, based on 4 physical units on hand. Click or press Enter to update stock.',
    })).toBeInTheDocument();
    expect(screen.getByText('4 on hand')).toBeInTheDocument();
  });
});
