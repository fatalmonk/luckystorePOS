import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { WhatsAppFloat } from './WhatsAppFloat';

let currentPath = '/';
vi.mock('next/navigation', () => ({
  usePathname: () => currentPath,
}));

describe('WhatsAppFloat', () => {
  beforeEach(() => {
    currentPath = '/';
  });

  it('observes the replacement FAQ after switching homepage language', () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal('IntersectionObserver', class {
      observe = observe;
      disconnect = disconnect;
    });
    const home = (locale: string) => (
      <>
        <section data-whatsapp-avoid>Hero and trust</section>
        <section key={locale} aria-labelledby="home-faq">{locale}</section>
        <div id="lucky-consent-banner" />
        <WhatsAppFloat />
      </>
    );
    try {
      const { rerender } = render(home('en'));
      expect(observe).toHaveBeenCalledWith(screen.getByText('Hero and trust'));
      expect(observe).toHaveBeenCalledWith(screen.getByText('en'));
      expect(observe).toHaveBeenCalledWith(document.getElementById('lucky-consent-banner'));
      currentPath = '/bn';
      rerender(home('bn'));
      expect(observe).toHaveBeenCalledWith(screen.getByText('bn'));
      expect(disconnect).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('observes FAQ controls inserted after the deferred widget mounts', async () => {
    const observe = vi.fn();
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal('IntersectionObserver', class {
      observe = observe;
      unobserve = unobserve;
      disconnect = disconnect;
    });
    const home = (showFaq: boolean) => (
      <>
        <div id="lucky-consent-banner" />
        <WhatsAppFloat />
        {showFaq && <section aria-labelledby="home-faq">Late FAQ</section>}
      </>
    );
    try {
      const { rerender } = render(home(false));
      expect(observe).toHaveBeenCalledWith(document.getElementById('lucky-consent-banner'));
      const initialCalls = observe.mock.calls.length;
      rerender(home(true));
      const faq = screen.getByText('Late FAQ');
      await waitFor(() => expect(observe).toHaveBeenCalledWith(faq));
      expect(observe.mock.calls.length).toBe(initialCalls + 1);
      rerender(home(false));
      await waitFor(() => expect(unobserve).toHaveBeenCalledWith(faq));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps chat hidden while either consent or FAQ controls are in view', () => {
    type VisibilityEntry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting'>;
    let emit = (_entries: VisibilityEntry[]) => {
      throw new Error('IntersectionObserver was not initialized');
    };
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: typeof emit) {
        emit = callback;
      }
      observe() {}
      disconnect() {}
    });
    try {
      render(
        <>
          <section aria-labelledby="home-faq">FAQ</section>
          <div id="lucky-consent-banner">Privacy</div>
          <WhatsAppFloat />
        </>,
      );
      const link = screen.getByRole('link', { name: /Chat on WhatsApp/i });
      const faq = screen.getByText('FAQ');
      const consent = screen.getByText('Privacy');

      emit([{ target: consent, isIntersecting: true }]);
      expect(link).toHaveAttribute('data-obscures-controls');
      emit([{ target: faq, isIntersecting: true }, { target: consent, isIntersecting: false }]);
      expect(link).toHaveAttribute('data-obscures-controls');
      emit([{ target: faq, isIntersecting: false }]);
      expect(link).not.toHaveAttribute('data-obscures-controls');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('hides the chat while marked hero or trust content is in view', () => {
    type VisibilityEntry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting'>;
    let emit = (_entries: VisibilityEntry[]) => {
      throw new Error('IntersectionObserver was not initialized');
    };
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: typeof emit) {
        emit = callback;
      }
      observe() {}
      disconnect() {}
    });
    try {
      render(
        <>
          <section data-whatsapp-avoid>Hero and trust</section>
          <WhatsAppFloat />
        </>,
      );
      const link = screen.getByRole('link', { name: /Chat on WhatsApp/i });
      const avoid = screen.getByText('Hero and trust');

      emit([{ target: avoid, isIntersecting: true }]);
      expect(link).toHaveAttribute('data-obscures-controls');
      emit([{ target: avoid, isIntersecting: false }]);
      expect(link).not.toHaveAttribute('data-obscures-controls');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('renders floating WhatsApp button in bottom-right corner', () => {
    render(<WhatsAppFloat />);

    const link = screen.getByRole('link', { name: /Chat on WhatsApp/i });
    expect(link).toHaveAttribute('href', expect.stringContaining('https://wa.me/8801731944544'));
    expect(link).toHaveClass('fixed');
    expect(link).toHaveClass('right-4');
    expect(link).toHaveClass('md:right-6');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('renders localized message and aria-label in Bengali', () => {
    currentPath = '/bn';
    render(<WhatsAppFloat />);

    const link = screen.getByRole('link', { name: /হোয়াটসঅ্যাপে যোগাযোগ করুন/i });
    expect(link).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('হ্যালো লাকি স্টোর')));
  });

  it('keeps the support action available but places it clear of mobile auth form actions', () => {
    currentPath = '/signup';
    const { rerender } = render(<WhatsAppFloat />);
    const signupLink = screen.getByRole('link', { name: /Chat on WhatsApp/i });
    expect(signupLink).toHaveClass(
      'left-4',
      'right-auto',
      'bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]',
      'max-[360px]:right-4',
      'max-[360px]:top-[calc(3.5rem+env(safe-area-inset-top,0px))]',
      'md:right-6',
    );

    currentPath = '/bn/login';
    rerender(<WhatsAppFloat />);
    expect(screen.getByRole('link', { name: /হোয়াটসঅ্যাপে যোগাযোগ করুন/i })).toHaveClass(
      'left-4',
      'right-auto',
      'bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]',
    );
  });

  it('uses a neutral elevation shadow while preserving the green support affordance', () => {
    render(<WhatsAppFloat />);

    const link = screen.getByRole('link', { name: /Chat on WhatsApp/i });
    expect(link).toHaveClass('bg-[#25D366]');
    expect(link.className).toContain('shadow-[0_4px_12px_rgba(0,0,0,0.16)');
    expect(link.className).not.toContain('rgba(37,211,102,0.35)');
  });

  it('clears the mobile purchase bar on localized and English product pages', () => {
    currentPath = '/product/example-product';
    const { rerender } = render(<WhatsAppFloat />);

    const englishLink = screen.getByRole('link', { name: /Chat on WhatsApp/i });
    expect(englishLink).toHaveClass(
      'bottom-[calc(var(--bottom-nav-height)+6.125rem+env(safe-area-inset-bottom,0px))]',
      'md:bottom-6',
    );

    currentPath = '/bn/product/example-product';
    rerender(<WhatsAppFloat />);

    expect(screen.getByRole('link', { name: /হোয়াটসঅ্যাপে যোগাযোগ করুন/i })).toHaveClass(
      'bottom-[calc(var(--bottom-nav-height)+6.125rem+env(safe-area-inset-bottom,0px))]',
    );
  });

  it('hides on /checkout and /order paths', () => {
    currentPath = '/checkout';
    const { container: checkoutContainer } = render(<WhatsAppFloat />);
    expect(checkoutContainer).toBeEmptyDOMElement();

    currentPath = '/order/123';
    const { container: orderContainer } = render(<WhatsAppFloat />);
    expect(orderContainer).toBeEmptyDOMElement();
  });
});
