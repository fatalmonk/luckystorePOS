import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SetupChecklist } from './SetupChecklist';

const baseProps = {
  storeId: 'store-1',
  hasProducts: false,
  hasPaymentMethods: false,
  hasStaff: false,
  isStoreConfigured: false,
};

describe('SetupChecklist', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
  };

  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
    vi.stubGlobal('localStorage', storage);
    storage.clear();
  });

  it('does not present loading or failed queries as incomplete', () => {
    const onRefresh = vi.fn();
    render(
      <MemoryRouter>
        <SetupChecklist
          {...baseProps}
          statuses={{ products: 'pending', paymentMethods: 'error', staff: 'success', store: 'success' }}
          onRefresh={onRefresh}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Loading')).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: 'Unavailable — retry' });
    fireEvent.click(retry);
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(screen.getByText('0/4')).toBeInTheDocument();
  });

  it('requires at least one active payment method for completion', () => {
    render(
      <MemoryRouter>
        <SetupChecklist
          {...baseProps}
          statuses={{ products: 'success', paymentMethods: 'success', staff: 'success', store: 'success' }}
        />
      </MemoryRouter>,
    );

    expect(screen.queryByText('Done')).not.toBeInTheDocument();
  });

  it('starts as a compact summary once every setup step is verified complete', () => {
    render(
      <MemoryRouter>
        <SetupChecklist
          {...baseProps}
          hasProducts
          hasPaymentMethods
          hasStaff
          isStoreConfigured
          statuses={{ products: 'success', paymentMethods: 'success', staff: 'success', store: 'success' }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Setup checklist (4/4 completed)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show Checklist' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Store Setup Checklist' })).not.toBeInTheDocument();
  });

  it('migrates the legacy dismissed preference to the collapsed preference', () => {
    window.localStorage.setItem('lucky_setup_checklist_dismissed_store-1', 'true');

    render(
      <MemoryRouter>
        <SetupChecklist
          {...baseProps}
          statuses={{ products: 'success', paymentMethods: 'success', staff: 'success', store: 'success' }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Setup checklist (0/4 completed)')).toBeInTheDocument();
    expect(window.localStorage.getItem('lucky_setup_checklist_collapsed_store-1')).toBe('true');
    expect(window.localStorage.getItem('lucky_setup_checklist_dismissed_store-1')).toBeNull();
  });
});
