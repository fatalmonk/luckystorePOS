import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProductUpdateDrawer } from './ProductUpdateDrawer';

vi.mock('@tanstack/react-query', async () => ({ ...await vi.importActual<typeof import('@tanstack/react-query')>('@tanstack/react-query') }));
vi.mock('../../lib/AuthContext', () => ({ useAuth: () => ({ tenantId: 'tenant-1' }) }));
vi.mock('../../lib/api', () => ({ api: { categories: { list: async () => [] } } }));
vi.mock('../../lib/api/domains/competitorPrices', () => ({ fetchCompetitorPrices: async () => [] }));
vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('../../lib/r2', () => ({ getProductImageSnapshot: vi.fn(), publishProductImage: vi.fn() }));
vi.mock('../../lib/images', () => ({ uploadProcessedImageWithMetadata: vi.fn() }));
vi.mock('./PriceHistoryMini', () => ({ PriceHistoryMini: () => null }));
vi.mock('@/components', () => ({ useNotify: () => ({ notify: vi.fn() }), CategoryPicker: () => null }));
vi.mock('@/components/ui/ConfirmDialog', () => ({
  ConfirmDialog: ({ isOpen, onConfirm, onCancel }: { isOpen: boolean; onConfirm: () => void; onCancel: () => void }) =>
    isOpen ? <div role="alertdialog"><button onClick={onConfirm}>Discard</button><button onClick={onCancel}>Continue Editing</button></div> : null,
}));
const product = { id: 'p', name: 'Rice', barcode: null, brand: null, category_id: null, cost: 40, created_at: null, description: null, group_tag: null, image_url: null, is_active: true, mrp: 60, price: 50, short_code: null, sku: 'RICE', tenant_id: 'tenant-1', updated_at: null, current_qty: 20 };
function mount(overrides: Partial<typeof product> = {}) {
  const onClose = vi.fn();
  const view = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><div data-testid="shell"><ProductUpdateDrawer product={{ ...product, ...overrides }} storeId="s" onClose={onClose} /></div></QueryClientProvider>);
  return { ...view, onClose };
}
describe('Inventory update drawer', () => {
  it('mounts above the shell in a body portal instead of its clipping container', () => {
    mount();
    expect(screen.getByRole('dialog').parentElement).toBe(document.body);
    expect(screen.getByTestId('shell')).not.toContainElement(screen.getByRole('dialog'));
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
  });
  it('preserves a dirty stock edit when Escape opens and cancels confirmation', () => {
    const { onClose } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Stock' }));
    fireEvent.change(screen.getByLabelText('Quantity to Add'), { target: { value: '3' } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue Editing' }));
    expect(screen.getByLabelText('Quantity to Add')).toHaveValue(3);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close drawer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('requires valid BDT pricing before any save, keeps existing values and MRP ceiling', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Pricing' }));
    const selling = screen.getByLabelText(/^Selling Price/);

    expect(selling).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText(/^MRP/)).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText(/^Cost Price/)).toHaveAttribute('aria-required', 'true');

    fireEvent.change(selling, { target: { value: '61' } });
    expect(screen.getByText('Selling price cannot exceed MRP.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Price Only' })).toBeDisabled();

    fireEvent.change(selling, { target: { value: '55.50' } });
    expect(screen.getByRole('button', { name: 'Save Price Only' })).toBeEnabled();

    fireEvent.change(screen.getByLabelText(/^Cost Price/), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Save Price Only' })).toBeDisabled();
  });

  it('does not mark absent MRP or cost as required', () => {
    mount({ mrp: null, cost: null });
    fireEvent.click(screen.getByRole('button', { name: 'Pricing' }));

    expect(screen.getByLabelText(/^MRP/)).toHaveAttribute('aria-required', 'false');
    expect(screen.getByLabelText(/^Cost Price/)).toHaveAttribute('aria-required', 'false');
  });

  it('defers a trailing-decimal format error until the field loses focus', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Pricing' }));
    const selling = screen.getByLabelText(/^Selling Price/);

    fireEvent.focus(selling);
    fireEvent.change(selling, { target: { value: '55.' } });
    expect(screen.queryByText('Enter a non-negative amount with up to two decimal places.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save Price Only' })).toBeDisabled();

    fireEvent.blur(selling);
    expect(screen.getByText('Enter a non-negative amount with up to two decimal places.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Price Only' })).toBeDisabled();
  });
});
