import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ProductDetailDrawer } from './ProductDetailDrawer';

const mocks = vi.hoisted(() => ({
  get: vi.fn(), list: vi.fn(), history: vi.fn(), categories: vi.fn(),
}));
vi.mock('@tanstack/react-query', async () => ({ ...await vi.importActual<typeof import('@tanstack/react-query')>('@tanstack/react-query') }));
vi.mock('../../lib/AuthContext', () => ({ useAuth: () => ({ storeId: 'store-1' }) }));
vi.mock('../../lib/api', () => ({
  api: { products: { get: mocks.get, remove: vi.fn() }, categories: { list: mocks.categories },
    inventory: { listForPricing: mocks.list, history: mocks.history } },
}));
vi.mock('@/components', () => ({
  Drawer: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) => isOpen ? <div role="dialog">{children}</div> : null,
  Button: ({ children, onClick, disabled }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) => <button onClick={onClick} disabled={disabled}>{children}</button>,
  SkeletonBlock: () => <span>Loading</span>,
  Badge: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  ConfirmDialog: () => null,
  useNotify: () => ({ notify: vi.fn() }),
}));

function mount(client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })) {
  const onEdit = vi.fn();
  const view = render(<QueryClientProvider client={client}><ProductDetailDrawer productId="item-1" onClose={vi.fn()} onEdit={onEdit} /></QueryClientProvider>);
  return { ...view, onEdit, client };
}
describe('Product Detail canonical stock', () => {
  beforeEach(() => {
    mocks.get.mockReset().mockResolvedValue({ id: 'item-1', name: 'Rice', price: 100, current_qty: 999, is_active: true });
    mocks.list.mockReset().mockResolvedValue([{ id: 'item-1', current_qty: 20 }]);
    mocks.history.mockReset().mockResolvedValue([]);
    mocks.categories.mockReset().mockResolvedValue([]);
  });
  it('transitions from loading to content and uses the same canonical inventory data for edit', async () => {
    const { onEdit } = mount();
    expect(await screen.findByText('Rice')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.queryByText('999')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ current_qty: 20 }));
  });
  it('reuses a verified store inventory snapshot and reports a real zero', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    client.setQueryData(['inventory', 'store-1'], [{ id: 'item-1', current_qty: 0 }]);
    mount(client);
    expect(await screen.findByText('Rice')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
  });
  it('does not invent zero or allow editing against missing stock', async () => {
    mocks.list.mockResolvedValue([]);
    mount();
    expect(await screen.findByText('Unknown')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();
  });
  it('does not invent zero for failed inventory; provides retry', async () => {
    mocks.list.mockRejectedValue(new Error('Unavailable'));
    mount();
    expect(await screen.findByText('Unknown')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();
    mocks.list.mockResolvedValue([{ id: 'item-1', current_qty: 20 }]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry stock' }));
    await waitFor(() => expect(screen.getByText('20')).toBeInTheDocument());
  });
});
