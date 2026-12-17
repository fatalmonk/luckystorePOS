import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { selectBundles } from '../lib/bundles';
import { railSlug } from '../lib/departments';
import type { Product } from '../lib/types';
import { QuickBundles } from './QuickBundles';

const addBundle = vi.fn(() => true);
vi.mock('./CartProvider', () => ({
  useCartContext: () => ({ isLoaded: true, cart: [], addBundle, effectivePrice: (product: Product) => product.price }),
}));

it('offers only complete, available pairs and adds the displayed items together', () => {
  const tea: Product = { id: 'tea', category: 'Tea & Coffee', name: 'চা', originalName: 'Black Tea', price: 99.5,
    stock: 2, unit: 'pc', emoji: '', description: '' };
  const biscuits = { ...tea, id: 'biscuits', category: 'Biscuits & Cookies', originalName: 'Milk Biscuits', name: 'বিস্কুট' };
  expect(selectBundles([tea, { ...biscuits, availabilityUnknown: true }])).toEqual([]);
  const bundles = selectBundles([tea, biscuits]);
  render(<QuickBundles bundles={bundles} locale="bn" />);
  fireEvent.click(screen.getByRole('button', { name: /বান্ডেল যোগ করুন · ৳199/ }));
  expect(addBundle).toHaveBeenCalledWith([tea, biscuits]);
  expect(screen.getByRole('status')).toHaveTextContent('যোগ করা হয়েছে');
});

it('selects bundle products stored under supported category aliases', () => {
  const tea: Product = { id: 'tea', category: 'Tea', name: 'Black Tea', price: 100,
    stock: 2, unit: 'pc', emoji: '', description: '' };
  const biscuits = { ...tea, id: 'biscuits', category: 'Biscuits', name: 'Milk Biscuits' };

  expect(['Tea', 'Coffee'].map(railSlug)).toEqual(['tea-and-coffee', 'tea-and-coffee']);
  expect(['Biscuits', 'Cookies'].map(railSlug)).toEqual(['biscuits-and-cookies', 'biscuits-and-cookies']);
  expect(railSlug('Rice')).toBe('rice-and-grain');
  expect(selectBundles([tea, biscuits])[0]?.items).toEqual([tea, biscuits]);
});

it('keeps both complete bundles in a two-column grid without a breakpoint-dependent column count', () => {
  const tea: Product = { id: 'tea', category: 'Tea & Coffee', name: 'Black Tea', price: 100,
    stock: 2, unit: 'pc', emoji: '', description: '' };
  const biscuits = { ...tea, id: 'biscuits', category: 'Biscuits & Cookies', name: 'Milk Biscuits' };
  const rice = { ...tea, id: 'rice', category: 'Rice', name: 'Nazirshail (Rahman) Loose', stock: 10 };
  const oil = { ...tea, id: 'oil', category: 'Oil & Ghee', name: 'Bashundhara Fortified Soybean Oil 2L' };
  const bundles = selectBundles([tea, biscuits, rice, oil]);
  expect(bundles).toHaveLength(2);
  for (const locale of ['en', 'bn'] as const) {
    const { unmount } = render(<QuickBundles bundles={bundles} locale={locale} />);
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(cards[0].parentElement).toBe(cards[1].parentElement);
    expect(cards[0].parentElement).toHaveClass('grid', 'grid-cols-2');
    expect(cards[0].parentElement?.className).not.toMatch(/(?:sm|md|lg|xl):grid-cols-/);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    unmount();
  }
});

it('uses five units of the requested loose rice and requires sufficient verified stock', () => {
  const rice: Product = { id: 'rice', category: 'Rice', name: 'Nazirshail (Rahman) Loose', price: 92,
    stock: 10, unit: 'kg', emoji: '', description: '' };
  const oil = { ...rice, id: 'oil', category: 'Oil & Ghee', name: 'Bashundhara Fortified Soybean Oil 2L', price: 300 };
  expect(selectBundles([{ ...rice, name: 'ACI Chinigura 50 kg Loose' }, oil])).toEqual([]);
  expect(selectBundles([{ ...rice, name: 'Nazirshail 25 kg (Rahman)' }, oil])).toEqual([]);
  expect(selectBundles([{ ...rice, name: 'Nazirshail  (Rahman)  Loose' }, oil])[0]?.items[0]?.name)
    .toBe('Nazirshail  (Rahman)  Loose');
  expect(selectBundles([{ ...rice, stock: 4 }, oil])).toEqual([]);
  const bundles = selectBundles([rice, oil]);
  expect(bundles[0]?.quantities).toEqual({ rice: 5 });
  addBundle.mockClear();
  render(<QuickBundles bundles={bundles} locale="en" />);
  fireEvent.click(screen.getByRole('button', { name: /Add bundle/ }));
  expect(addBundle).toHaveBeenCalledWith([rice, rice, rice, rice, rice, oil]);
  const added = addBundle.mock.calls[0]?.[0] as Product[];
  expect(added.slice(0, 5).every((entry, index) =>
    entry !== rice && added.slice(0, index).every(prior => prior !== entry))).toBe(true);
});
