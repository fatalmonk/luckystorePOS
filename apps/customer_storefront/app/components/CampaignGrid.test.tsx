import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CampaignGrid } from './CampaignGrid';
import { ToastProvider } from './Toast';
import { CartProvider } from './CartProvider';
import type { Product } from '../lib/types';

const scrollBy = vi.fn();

const mockProducts: Product[] = [
  {
    id: 'tea-1',
    name: 'Organic Black Tea',
    emoji: '🍵',
    price: 120,
    unit: 'box',
    category: 'organic-tea',
    stock: 10,
    description: 'Organic black tea',
  },
  {
    id: 'coffee-1',
    name: 'Organic Coffee',
    emoji: '☕',
    price: 250,
    unit: 'jar',
    category: 'organic-coffee',
    stock: 8,
    description: 'Organic coffee',
  },
  {
    id: 'milk-1',
    name: 'Organic Fresh Milk',
    emoji: '🥛',
    price: 80,
    unit: 'liter',
    category: 'organic-milk',
    stock: 15,
    description: 'Organic milk',
  },
  {
    id: 'honey-1',
    name: 'Organic Raw Honey',
    emoji: '🍯',
    price: 350,
    unit: 'jar',
    category: 'organic-honey',
    stock: 12,
    description: 'Pure organic raw honey',
  },
];

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <CartProvider>
      <ToastProvider>{ui}</ToastProvider>
    </CartProvider>
  );
}

describe('CampaignGrid', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_HOME_HERO_CAROUSEL', '0');
    scrollBy.mockReset();
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })));
    if (typeof Element !== 'undefined') {
      Element.prototype.scrollBy = scrollBy;
    }
  });

  afterEach(() => vi.unstubAllEnvs());

  it('gives the hero a clear story, search, and real product discovery rail', () => {
    renderWithProviders(<CampaignGrid products={mockProducts} />);

    const title = screen.getByRole('heading', {
      level: 1,
      name: 'A well-stocked home starts here.',
    });
    const hero = title.closest('section');
    expect(hero).not.toBeNull();

    expect(within(hero!).getByText('Your Neighborhood Family Grocer')).toBeInTheDocument();
    expect(within(hero!).getByText('Est. 1947')).toBeInTheDocument();
    const heroSearch = within(hero!).getByRole('search', { name: 'Search groceries' });
    expect(heroSearch).toHaveAttribute('action', '/category');
    expect(within(heroSearch).getByRole('searchbox')).toHaveAttribute('name', 'q');
    expect(within(hero!).getByLabelText('A tote of everyday Lucky Store groceries')).toBeInTheDocument();
    const heroImage = hero!.querySelector('.campaign-feature img');
    expect(heroImage).toHaveAttribute('width', '1600');
    expect(heroImage).toHaveAttribute('height', '696');
    expect(heroImage).toHaveAttribute('fetchpriority', 'high');
    if (process.env.NEXT_PUBLIC_IMAGE_RESIZE === '1') {
      expect(heroImage?.getAttribute('srcset')).toContain('/cdn-cgi/image/width=828,quality=75,format=auto,fit=scale-down/images/hero-reference.webp 828w');
    } else {
      expect(heroImage).toHaveAttribute('src', '/images/hero-reference.webp');
      expect(heroImage).not.toHaveAttribute('srcset');
    }
    expect(within(hero!).getByRole('link', { name: 'Rice' })).toHaveAttribute('href', '/category?q=rice');
    expect(within(hero!).getByText('Search organic staples')).toBeInTheDocument();
    expect(within(hero!).queryByText('Healthy Living')).not.toBeInTheDocument();
    expect(within(hero!).queryByText('Pantry Staples')).not.toBeInTheDocument();
    expect(within(hero!).queryByText(/Top Choice/i)).not.toBeInTheDocument();

    expect(within(hero!).queryByText('Stocked daily')).not.toBeInTheDocument();
    expect(within(hero!.querySelector('.campaign-feature')!).getByRole('link', { name: 'Shop groceries' })).toHaveAttribute(
      'href',
      '/category',
    );
    expect(within(hero!).getByRole('link', { name: 'Check delivery area' })).toHaveAttribute(
      'href',
      '/delivery',
    );
    expect(within(hero!).queryByText(/Within 1 km of Chawkbazar/)).not.toBeInTheDocument();
    expect(within(hero!).queryByText('Everyday')).not.toBeInTheDocument();
  });

  it.each(['en', 'bn'] as const)('keeps the same localized search form and query across carousel slides (%s)', async (locale) => {
    vi.stubEnv('NEXT_PUBLIC_HOME_HERO_CAROUSEL', '1');
    renderWithProviders(<CampaignGrid products={mockProducts} locale={locale} />);
    const carousel = await screen.findByRole('group', { name: locale === 'en' ? 'Featured campaigns' : 'বিশেষ আয়োজন' });
    const title = screen.getByRole('heading', { level: 1 });
    const hero = title.closest('section')!;
    const search = within(hero).getByRole('search');
    const input = within(search).getByRole('searchbox');
    expect(search).toHaveAttribute('action', locale === 'en' ? '/category' : '/bn/category');
    fireEvent.change(input, { target: { value: 'tea' } });
    fireEvent.click(within(carousel).getByRole('button', { name: locale === 'en' ? 'Show Evening delivery' : 'দেখুন: সন্ধ্যার বাজার' }));
    expect(within(hero).getByRole('search')).toBe(search);
    expect(within(search).getByRole('searchbox')).toBe(input);
    expect(input).toHaveValue('tea');
    expect(input).toHaveAttribute('name', 'q');
    expect(screen.getByRole('heading', { level: 1 })).toBe(title);
    expect(search.compareDocumentPosition(carousel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(carousel).getByRole('status')).toHaveTextContent(locale === 'en' ? 'Showing Evening delivery' : 'দেখানো হচ্ছে: সন্ধ্যার বাজার');
  });

  it('does not render the old themed rail controls inside the hero', () => {
    renderWithProviders(<CampaignGrid products={mockProducts} />);

    expect(screen.queryByRole('button', { name: 'Previous products' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next products' })).not.toBeInTheDocument();
  });

  it('uses shared semantic campaign roles and readable functional type', () => {
    renderWithProviders(<CampaignGrid products={mockProducts} />);

    const hero = screen
      .getByRole('heading', {
        level: 1,
        name: 'A well-stocked home starts here.',
      })
      .closest('section')!;

    expect(hero).toHaveClass('campaign-hero');
    expect(hero.querySelectorAll('.hero-discovery')).toHaveLength(1);
  });

  it('renders localized delivery link as inline-flex without hidden class in en and bn', () => {
    const { unmount } = renderWithProviders(<CampaignGrid products={mockProducts} locale="en" />);
    const enDelivery = screen.getByRole('link', { name: 'Check delivery area' });
    expect(enDelivery).toHaveAttribute('href', '/delivery');
    expect(enDelivery).toHaveAttribute('data-cro', 'hero-delivery-eligibility');
    expect(enDelivery).toHaveClass('inline-flex');
    expect(enDelivery).not.toHaveClass('hidden');

    unmount();

    renderWithProviders(<CampaignGrid products={mockProducts} locale="bn" />);
    const bnDelivery = screen.getByRole('link', { name: /ডেলিভারি/i });
    expect(bnDelivery).toHaveAttribute('href', '/bn/delivery');
    expect(bnDelivery).toHaveAttribute('data-cro', 'hero-delivery-eligibility');
    expect(bnDelivery).toHaveClass('inline-flex');
    expect(bnDelivery).not.toHaveClass('hidden');
  });
});
