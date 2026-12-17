import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from './Header';

let mockSearchParams = new URLSearchParams();
let mockPathname = '/category';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearchParams,
}));

vi.mock('../providers/ThemeProvider', () => ({
  useTheme: () => ({ theme: 'light', resolvedTheme: 'light', setTheme: vi.fn(), toggleTheme: vi.fn() }),
}));

vi.mock('../DesktopQuickRail', () => ({
  DesktopQuickRail: ({ hidden }: { hidden?: boolean }) => (
    <aside data-hidden={hidden ? 'true' : 'false'}>Quick rail</aside>
  ),
}));

vi.mock('../AppDrawer', () => ({
  AppDrawer: () => null,
}));

vi.mock('../HeaderCartButton', () => ({
  HeaderCartButton: ({ compact }: { compact?: boolean }) => (
    <button type="button" data-compact={compact ? 'true' : 'false'}>Cart</button>
  ),
}));

vi.mock('../ui/Logo', () => ({
  Logo: () => <div>Lucky Store</div>,
}));

vi.mock('./SearchSuggestions', () => ({
  SearchSuggestions: () => <div data-testid="search-suggestions"><button type="button">Suggested item</button></div>,
}));

describe('Header catalog filter strip', () => {
  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
    mockPathname = '/category';
  });

  it('exposes responsive search and cart controls in the header', () => {
    render(<Header />);

    expect(screen.getAllByText('Lucky Store')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Switch to Dark mode' })).toHaveLength(2);
    expect(screen.getByLabelText('Search products')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit search' })).toHaveClass('h-10', 'w-10');
    const cartButtons = screen.getAllByRole('button', { name: 'Cart' });
    expect(cartButtons).toHaveLength(2);
    expect(cartButtons.find((button) => button.dataset.compact === 'true')).toBeInTheDocument();
    expect(cartButtons.find((button) => button.dataset.compact === 'false')).toBeInTheDocument();
  });

  it('keeps suggestions open while focus moves into them and closes when focus leaves search', () => {
    render(<Header />);

    const searchInput = screen.getByLabelText('Search products');
    act(() => searchInput.focus());
    expect(screen.getByTestId('search-suggestions')).toBeInTheDocument();

    act(() => screen.getByRole('button', { name: 'Suggested item' }).focus());
    expect(screen.getByTestId('search-suggestions')).toBeInTheDocument();

    act(() => screen.getAllByRole('button', { name: 'Switch to Dark mode' })[0].focus());
    expect(screen.queryByTestId('search-suggestions')).not.toBeInTheDocument();
  });

  it('keeps the Bengali wishlist link in the Bengali route space', () => {
    mockPathname = '/bn';
    render(<Header locale="bn" />);

    expect(screen.getByRole('link', { name: 'পছন্দের তালিকা' })).toHaveAttribute('href', '/bn/wishlist');
  });

  it('opens one department with category links without fetching inventory counts', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    try {
      render(<Header />);
      const dialog = document.querySelector('dialog')!;
      dialog.showModal = () => dialog.setAttribute('open', '');
      fireEvent.click(screen.getByRole('button', { name: 'Daily Bazaar & Staples' }));
      expect(screen.getByRole('link', { name: 'Rice & Grain' })).toHaveAttribute('href', '/category/rice-and-grain');
      expect(screen.queryByText('Ice-Cream')).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('exposes the desktop category strip and quick rail on catalog routes', () => {
    render(<Header />);

    const categories = screen.getByRole('navigation', { name: 'Product categories' });
    expect(within(categories).getAllByRole('button')).toHaveLength(7);
    expect(within(categories).getByRole('link', { name: 'All' })).toHaveAttribute('aria-current', 'page');
    expect(within(categories).getByRole('link', { name: 'All' })).toHaveClass('min-h-11');
    expect(within(categories).getByRole('button', { name: 'Daily Bazaar & Staples' })).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('link', { name: 'Rice & Grain' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Scroll categories forward' })).toHaveClass('h-11', 'w-11');
    expect(screen.getByText('Quick rail')).toBeInTheDocument();
    const menuButtons = screen.getAllByRole('button', { name: 'Open menu' });
    expect(menuButtons).toHaveLength(2);
    menuButtons.forEach((button) => expect(button).toHaveAttribute('aria-haspopup', 'dialog'));
  });

  it('keeps the localized category rail across screens', () => {
    mockPathname = '/bn/category/snacks';
    render(<Header />);

    expect(screen.getByRole('button', { name: 'নিত্যপণ্য ও বাজার' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'পণ্যের ক্যাটাগরি' })).toBeInTheDocument();
  });

  it('hides the full header and its layout spacer on mobile when requested', () => {
    render(<Header hideOnMobile />);

    expect(screen.getByRole('banner')).toHaveClass('hidden', 'md:block');
    expect(document.querySelector('[aria-hidden="true"].hidden.md\\:block')).toBeInTheDocument();
  });

  it('keeps the mobile category strip on non-category routes', () => {
    mockPathname = '/';
    render(<Header />);

    expect(screen.getByRole('navigation', { name: 'Product categories' })).toBeInTheDocument();
  });

  it('unsets All when active catalog theme is present', () => {
    mockSearchParams = new URLSearchParams('theme=deals');
    render(<Header />);
    expect(screen.getByRole('link', { name: 'All' })).not.toHaveAttribute('aria-current');
  });

  it('keeps the selected category current inside its department', () => {
    mockPathname = '/category/rice-and-grain';
    render(<Header />);
    expect(screen.getByRole('link', { name: 'All' })).not.toHaveAttribute('aria-current');
    const dialog = document.querySelector('dialog')!;
    dialog.showModal = () => dialog.setAttribute('open', '');
    fireEvent.click(screen.getByRole('button', { name: 'Daily Bazaar & Staples' }));
    expect(screen.getByRole('link', { name: 'Rice & Grain' })).toHaveAttribute('aria-current', 'page');
  });

  it('hides header on scroll down and reveals it on scroll up', () => {
    let rafCallback: FrameRequestCallback = () => {};
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallback = cb;
      return 1;
    });

    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });

    render(<Header />);
    const header = screen.getByRole('banner');
    const quickRail = screen.getByText('Quick rail');
    expect(header).toHaveClass('translate-y-0');
    expect(header).not.toHaveClass('-translate-y-full');
    expect(quickRail).toHaveAttribute('data-hidden', 'false');

    // Simulate scrolling down past threshold
    act(() => {
      window.scrollY = 150;
      window.dispatchEvent(new Event('scroll'));
      rafCallback(0);
    });

    expect(header).toHaveClass('-translate-y-full');
    expect(quickRail).toHaveAttribute('data-hidden', 'true');

    // Simulate scrolling up
    act(() => {
      window.scrollY = 80;
      window.dispatchEvent(new Event('scroll'));
      rafCallback(0);
    });

    expect(header).toHaveClass('translate-y-0');
    expect(header).not.toHaveClass('-translate-y-full');
    expect(quickRail).toHaveAttribute('data-hidden', 'false');
  });
});
