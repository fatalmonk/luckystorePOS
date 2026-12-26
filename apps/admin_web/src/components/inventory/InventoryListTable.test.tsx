import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InventoryListTable } from './InventoryListTable';

const states = vi.hoisted(() => ({ brand: new Map([['p', 'Aarong']]), competitor: new Map([['p', {
  item_id: 'p', competitor_key: 'shwapno', competitor_name: 'Shwapno',
  competitor_price: 95, observed_at: '2026-12-21T00:00:00Z', status: 'stale',
  competitor_product_url: 'https://shwapno.com/product/milk-1l',
}]]), error: false }));
vi.mock('@tanstack/react-query', () => ({
  useQuery: ({queryKey}: { queryKey: string[] }) => ({
    data: queryKey[0] === 'products' ? states.brand : queryKey[0] === 'competitorPrices' ? states.competitor : [],
    isLoading: false, isError: queryKey[0] === 'competitorPrices' && states.error,
  }),
}));
vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: () => ({ getVirtualItems: () => [{ index: 0, size: 64, start: 0, end: 64 }],
    getTotalSize: () => 64, measureElement: vi.fn() }),
}));
vi.mock('@/hooks', () => ({
  useImageUpload: () => ({ mutateAsync: vi.fn() }),
  useMagneticHover: () => ({ current: null }),
}));
vi.mock('@/components', () => ({
  CategoryPicker: () => null, EditableCell: () => null, ImageUploadZone: () => null,
}));
vi.mock('./SmartPricingEditor', () => ({
  SmartPricingEditor: ({onSave, onCancel}: {onSave: (price: number) => void, onCancel: () => void}) =>
    <div><button onClick={() => onSave(97)}>Save pricing</button><button onClick={onCancel}>Cancel pricing</button></div>,
}));
vi.mock('./InventoryCardFeed', () => ({ InventoryCardFeed: () => <div>Grid view</div> }));
const item = { id: 'p', name: 'Milk 1L', current_qty: 20, available_qty: 18, reserved_qty: 2, reorder_status: 'OK', price: 100 };
function renderTable(view: 'table' | 'card' = 'table', onInlineSave = vi.fn().mockResolvedValue(undefined)) {
  return render(<InventoryListTable items={[item]} tenantId="t" storeId="s" selectedIds={new Set()}
    onToggleSelect={vi.fn()} onUpdateStock={vi.fn()} view={view} onInlineSave={onInlineSave} />);
}
describe('Compact inventory list', () => {
  it('aligns all eleven columns including brand and verified competitor price, with status grouped into stock', () => {
    states.error = false;
    renderTable();
    const table = screen.getByRole('table');
    expect(table).toHaveAttribute('aria-colcount', '11');
    expect(table).toHaveClass('[&_th]:border-[var(--inventory-list-border)]', '[&_td]:border-[var(--inventory-list-td-border)]');
    expect(table.className).not.toMatch(/\bdark:/);
    expect(within(table).getAllByRole('columnheader')).toHaveLength(11);
    expect(within(table).getAllByRole('cell')).toHaveLength(11);
    expect(within(table).getByRole('columnheader', {name:/Brand/})).toBeInTheDocument();
    expect(within(table).getByText('Aarong')).toBeInTheDocument();
    expect(within(table).getByText('৳95')).toBeInTheDocument();
    expect(within(table).getByText('Shwapno · stale')).toBeInTheDocument();
    const sourceLink = within(table).getByRole('link', { name: 'View source page for Milk 1L on Shwapno' });
    expect(sourceLink).toHaveAttribute('href', 'https://shwapno.com/product/milk-1l');
    expect(sourceLink).toHaveAttribute('target', '_blank');
    expect(sourceLink).toHaveAttribute('rel', 'noopener noreferrer');
    const stock = screen.getByRole('button', {name:/Adjust stock/}).closest('td')!;
    expect(within(stock).getByRole('button', {name:/On-hand status/})).toBeInTheDocument();
    expect(within(stock).getByText('20 on hand')).toBeInTheDocument();
  });
  it('keeps compact stock and price widths fixed at a wide viewport and gives surplus width to product names', () => {
    const original = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1406);
    try {
      states.error = false;
      renderTable();
      const table = screen.getByRole('table');
      const headers = within(table).getAllByRole('columnheader');
      expect(headers[2]).toHaveStyle({ width: '94px' });
      expect(headers[3]).toHaveStyle({ width: '144px' });
      expect(headers[4]).toHaveStyle({ width: '72px' });
      expect(headers[6]).toHaveStyle({ width: '80px' });
      expect(headers[7]).toHaveStyle({ width: '124px' });
      expect(headers[1]).toHaveStyle({ width: '360px' });
      expect(table).toHaveStyle({ width: '1242px' });
    } finally {
      original.mockRestore();
    }
  });
  it('pins the real column header under the toolbar, clamps at the table end and resets at the top', () => {
    states.error = false;
    const parent = document.createElement('div');
    document.body.appendChild(parent);
    let tableTop = 200;
    const rect = (top: number, height: number) => ({
      x: 0, y: top, top, bottom: top + height, left: 0, right: 1200, width: 1200, height, toJSON: () => ({}),
    } as DOMRect);
    const original = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this === parent) return rect(0, 800);
      if (this.tagName === 'TABLE') return rect(tableTop, 1000);
      if (this.tagName === 'THEAD') return rect(tableTop, 40);
      return rect(tableTop, 1000);
    });
    const result = render(<InventoryListTable items={[item]} tenantId="t" storeId="s" selectedIds={new Set()}
      onToggleSelect={vi.fn()} onUpdateStock={vi.fn()} view="table" scrollElement={parent} toolbarHeight={100} />,
      {container: parent});
    try {
      const table = screen.getByRole('table') as HTMLTableElement;
      const header = table.tHead!;
      expect(header.style.getPropertyValue('--inventory-header-offset')).toBe('0px');
      tableTop = -200;
      fireEvent.scroll(parent);
      expect(header.style.getPropertyValue('--inventory-header-offset')).toBe('300px');
      tableTop = -950;
      fireEvent.scroll(parent);
      expect(header.style.getPropertyValue('--inventory-header-offset')).toBe('960px');
      tableTop = 200;
      fireEvent.scroll(parent);
      expect(header.style.getPropertyValue('--inventory-header-offset')).toBe('0px');
      expect(within(table).getAllByRole('columnheader')).toHaveLength(11);
    } finally {
      result.unmount();
      parent.remove();
      original.mockRestore();
    }
  });
  it('opens Smart Pricing in a dialog outside the table and saves to the correct item', async () => {
    states.error = false;
    const save = vi.fn().mockResolvedValue(undefined);
    renderTable('table', save);
    fireEvent.click(screen.getByRole('button', {name:'Actions menu for Milk 1L'}));
    fireEvent.click(screen.getByRole('menuitem', {name:'Smart Pricing'}));
    const dialog = screen.getByRole('dialog');
    expect(dialog.closest('table')).toBeNull();
    expect(within(dialog).getByText('Milk 1L')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button',{name:'Save pricing'}));
    await waitFor(() => expect(save).toHaveBeenCalledWith('p','price',97));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
  it('keeps the editor open on save failure and shows unavailable instead of zero on a price query error', async () => {
    states.error = true;
    renderTable('table', vi.fn().mockRejectedValue(new Error('failed')));
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.queryByText('৳95')).toBeNull();
    fireEvent.click(screen.getByRole('button', {name:'Actions menu for Milk 1L'}));
    fireEvent.click(screen.getByRole('menuitem', {name:'Smart Pricing'}));
    fireEvent.click(screen.getByRole('button',{name:'Save pricing'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Price could not be saved');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Cancel pricing'}));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
  it('does not change grid rendering', () => {
    renderTable('card');
    expect(screen.getByText('Grid view')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
