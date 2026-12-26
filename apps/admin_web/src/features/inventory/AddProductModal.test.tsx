import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProductAddModal } from './AddProductModal';
import { supabase } from '../../lib/supabase';

vi.unmock('@tanstack/react-query');

vi.mock('../../lib/AuthContext', () => ({
  useAuth: () => ({ storeId: 'test-store-id', tenantId: 'test-tenant-id', user: { role: 'owner', name: 'Test' } }),
}));
vi.mock('@/components', () => ({
  useNotify: () => ({ notify: vi.fn() }),
  Modal: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) => (isOpen ? <div role="dialog">{children}</div> : null),
  Input: ({ label, ...props }: { label?: string } & InputHTMLAttributes<HTMLInputElement>) => (
    <label>{label}<input aria-label={label} {...props} /></label>
  ),
  Button: ({ children, loading: _loading, icon: _icon, variant: _variant, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; icon?: ReactNode; variant?: string }) => (
    <button {...props}>{children}</button>
  ),
}));

describe('ProductAddModal', () => {
  it('invalidates inventory and tenant brand metadata after adding a product', async () => {
    const single = vi.fn().mockResolvedValue({ data: { id: 'new-item' }, error: null });
    const insert = vi.fn(() => ({ select: vi.fn(() => ({ single })) }));
    vi.mocked(supabase.from).mockReturnValue({ insert } as never);

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const onClose = vi.fn();

    render(
      <QueryClientProvider client={queryClient}>
        <ProductAddModal isOpen onClose={onClose} />
      </QueryClientProvider>,
    );

    fireEvent.change(screen.getByLabelText(/Product Name/), { target: { value: 'Test Rice' } });
    fireEvent.change(screen.getByLabelText(/Sales Price/), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Product/ }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ name: 'Test Rice', price: 100, tenant_id: 'test-tenant-id' }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['inventory', 'test-store-id'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['products', 'inventory-brands', 'test-tenant-id'] });
  });
});
