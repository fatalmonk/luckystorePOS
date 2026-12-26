import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
            onSmartPricing={vi.fn()}
            virtualRowSize={64}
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
    const onSmartPricing = vi.fn();
    render(<table><tbody><InventoryListTableRow
      item={{ id: 'p', name: 'Rice', current_qty: 4, available_qty: 1, reserved_qty: 3, reorder_status: 'OK', price: 100 }}
      virtualRowSize={64} onRowHeightChange={onRowHeightChange} onSmartPricing={onSmartPricing}
      isSelected={false} isOpen editingCell={null} setEditingCell={vi.fn()}
      onToggleOpen={vi.fn()} onClick={vi.fn()} onViewHistory={vi.fn()}
      onEditProduct={vi.fn()} onDelete={vi.fn()} onToggleSelect={vi.fn()}
    /></tbody></table>);
    const priceCell = screen.getByRole('button', { name: 'Edit selling price: ৳100' }).closest('td')!;
    expect(within(priceCell).queryByRole('button', { name: /Smart Pricing/i })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Smart Pricing' }));
    expect(onSmartPricing).toHaveBeenCalledTimes(1);
    expect(priceCell).toHaveTextContent('৳100');
    fireEvent.doubleClick(screen.getByRole('button', { name: 'Resize row for Rice' }));
    expect(onRowHeightChange).toHaveBeenCalledWith(64);
  });
});


describe('Dark inventory list readability', () => {
  const tokensCss = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.head.querySelectorAll('style[data-test-tokens]').forEach((el) => el.remove());
  });

  function mountTokens() {
    const style = document.createElement('style');
    style.setAttribute('data-test-tokens', 'true');
    style.textContent = tokensCss;
    document.head.appendChild(style);
  }

  it.each([
    [
      'OK',
      60,
      100,
      'bg-[var(--inventory-list-status-ok-bg)]',
      'text-[color:var(--inventory-list-status-ok-text)]',
      'text-[color:var(--inventory-list-margin-healthy)]',
      '--inventory-list-status-ok-bg',
      '#222225',
      '--inventory-list-margin-healthy',
      '#B8B0A8',
      'Healthy margin',
      false,
    ],
    [
      'LOW',
      95,
      100,
      'bg-[var(--inventory-list-status-low-bg)]',
      'text-[color:var(--inventory-list-status-low-text)]',
      'text-[color:var(--inventory-list-margin-low)]',
      '--inventory-list-status-low-bg',
      '#30271B',
      '--inventory-list-margin-low',
      '#D0AA70',
      'Low margin',
      true,
    ],
    [
      'OUT',
      100.4,
      100,
      'bg-[var(--inventory-list-status-out-bg)]',
      'text-[color:var(--inventory-list-status-out-text)]',
      'text-[color:var(--inventory-list-margin-below-cost)]',
      '--inventory-list-status-out-bg',
      '#332323',
      '--inventory-list-margin-below-cost',
      '#D99B98',
      'Below cost',
      true,
    ],
  ] as const)(
    'activates calm [data-theme="dark"] tokens for %s status and shows visible exception margin labels',
    (
      status,
      cost,
      price,
      statusBgClass,
      statusTextClass,
      marginColorClass,
      statusBgToken,
      expectedDarkStatusBg,
      marginToken,
      expectedDarkMargin,
      marginLabel,
      expectVisibleLabel,
    ) => {
      mountTokens();
      document.documentElement.setAttribute('data-theme', 'dark');

      render(
        <table>
          <tbody>
            <InventoryListTableRow
              item={{
                id: 'p',
                name: 'Rice',
                sku: 'TEST-RICE',
                current_qty: status === 'OUT' ? 0 : status === 'LOW' ? 1 : 20,
                reorder_status: status,
                cost,
                price,
              }}
              virtualRowSize={64}
              onRowHeightChange={vi.fn()}
              onSmartPricing={vi.fn()}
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

      const statusBtn = screen.getByRole('button', { name: new RegExp(`On-hand status: ${status}`) });
      expect(statusBtn).toHaveClass(statusBgClass, statusTextClass);
      expect(statusBtn.className).not.toMatch(/\bdark:/);

      const skuEl = screen.getByText('TEST-RICE');
      expect(skuEl).toHaveClass('text-[length:var(--inventory-list-sku-size)]', 'text-[color:var(--inventory-list-sku-color)]');
      expect(skuEl.className).not.toMatch(/\bdark:/);

      const marginEl = screen.getByTitle(marginLabel);
      expect(marginEl).toHaveClass(marginColorClass, 'tabular-nums');
      expect(marginEl).toHaveAttribute('aria-label', expect.stringContaining(marginLabel));
      expect(marginEl.className).not.toMatch(/\bdark:/);

      if (expectVisibleLabel) {
        expect(screen.getByText(marginLabel)).toBeVisible();
      } else {
        expect(screen.queryByText(marginLabel)).toBeNull();
      }

      const darkStyles = getComputedStyle(document.documentElement);
      expect(darkStyles.getPropertyValue(statusBgToken).trim().toLowerCase()).toBe(expectedDarkStatusBg.toLowerCase());
      expect(darkStyles.getPropertyValue(marginToken).trim().toLowerCase()).toBe(expectedDarkMargin.toLowerCase());
      expect(darkStyles.getPropertyValue('--inventory-list-sku-color').trim().toLowerCase()).toBe('#9b958e');
      expect(darkStyles.getPropertyValue('--inventory-list-sku-size').trim()).toBe('0.75rem');

      document.documentElement.removeAttribute('data-theme');
      const lightStyles = getComputedStyle(document.documentElement);
      expect(lightStyles.getPropertyValue(statusBgToken).trim().toLowerCase()).not.toBe(expectedDarkStatusBg.toLowerCase());
      expect(lightStyles.getPropertyValue('--inventory-list-sku-size').trim()).toBe('0.6875rem');
    },
  );
});
