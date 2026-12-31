'use client';

import React, { useCallback, useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Departments } from './Departments';
import { catalogueQuery } from '../../lib/departments';
import Link from 'next/link';
import { Heart } from '@phosphor-icons/react/dist/csr/Heart';
import { ArrowLeft } from '@phosphor-icons/react/dist/csr/ArrowLeft';
import { X } from '@phosphor-icons/react/dist/csr/X';
import { CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CaretRight } from '@phosphor-icons/react/dist/csr/CaretRight';
import { List } from '@phosphor-icons/react/dist/csr/List';
import { Sun } from '@phosphor-icons/react/dist/csr/Sun';
import { Moon } from '@phosphor-icons/react/dist/csr/Moon';
import { ArrowRight } from '@phosphor-icons/react/dist/csr/ArrowRight';
import dynamic from 'next/dynamic';
import { DesktopQuickRail } from '../DesktopQuickRail';
import { HeaderCartButton } from '../HeaderCartButton';
import { SearchSuggestions } from './SearchSuggestions';
import { Logo } from '../ui/Logo';
import { getLocaleFromPathname, stripLocalePrefix, withLocale, type Locale } from '../../lib/i18n/config';
import { getDictionary } from '../../lib/i18n/dictionaries';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { ThemeToggler } from '../animate-ui/effects/theme-toggler';

const AppDrawer = dynamic(() => import('../AppDrawer').then((mod) => mod.AppDrawer), { ssr: false });

export interface HeaderProps {
  className?: string;
  locale?: Locale;
  hideOnMobile?: boolean;
}

export interface CategoryOption {
  slug: string;
  label: string;
  emoji: string;
}

export function Header({ className = '', locale, hideOnMobile = false }: HeaderProps) {
  const pathname = usePathname() || '/';
  const localizedPathname = stripLocalePrefix(pathname);
  const isDistractionFreePage = ['/checkout', '/login', '/signup'].some((path) =>
    localizedPathname.startsWith(path),
  );

  return (
    <Suspense
      fallback={(
        <div
          aria-hidden="true"
          data-desktop-rail-reservation={!isDistractionFreePage ? 'true' : undefined}
          className={hideOnMobile ? 'hidden md:block md:h-[var(--store-header-height)]' : isDistractionFreePage ? 'h-14' : 'h-[var(--store-header-height)]'}
        />
      )}
    >
      <HeaderContent className={className} locale={locale} hideOnMobile={hideOnMobile} />
    </Suspense>
  );
}

function HeaderContent({ className = '', locale, hideOnMobile = false }: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentLocale = locale ?? getLocaleFromPathname(pathname);
  const dict = getDictionary(currentLocale);
  const localizedPathname = stripLocalePrefix(pathname || '/');
  const isHomePage = localizedPathname === '/';
  const isDistractionFreePage = ['/checkout', '/login', '/signup'].some((path) =>
    localizedPathname.startsWith(path),
  );
  const showDesktopCategories = !isDistractionFreePage;
  const activeCatalogTheme = localizedPathname.startsWith('/category') ? searchParams.get('theme') : null;

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [drawerLoaded, setDrawerLoaded] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState<boolean>(false);
  const [isHeaderCondensed, setIsHeaderCondensed] = useState<boolean>(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const popularSearches = dict.header.popularSearches as unknown as string[];

  useEffect(() => {
    let lastScrollY = typeof window !== 'undefined' ? (window.scrollY ?? window.pageYOffset ?? 0) : 0;
    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentY = window.scrollY ?? window.pageYOffset ?? 0;
          if (currentY <= 20) {
            setIsHeaderHidden(false);
            setIsHeaderCondensed(false);
          } else {
            setIsHeaderCondensed(currentY > 80);
            if (currentY > lastScrollY + 8 && currentY > 60 && window.innerHeight >= 700) {
              setIsHeaderHidden(true);
            } else if (currentY < lastScrollY - 8) {
              setIsHeaderHidden(false);
            }
          }
          lastScrollY = Math.max(0, currentY);
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isHidden = isHeaderHidden && !isDrawerOpen && !isMobileSearchOpen;
    if (isHidden) {
      document.body.setAttribute('data-header-hidden', 'true');
    } else {
      document.body.removeAttribute('data-header-hidden');
    }
    window.dispatchEvent(
      new CustomEvent('header-visibility-change', { detail: { hidden: isHidden } }),
    );
  }, [isHeaderHidden, isDrawerOpen, isMobileSearchOpen]);

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined') {
        document.body.removeAttribute('data-header-hidden');
      }
    };
  }, []);


  const mobileOverlaySearchRef = useRef<HTMLDivElement>(null);
  const mobileInlineSearchRef = useRef<HTMLFormElement>(null);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const desktopCategoriesRef = useRef<HTMLElement>(null);
  const [railFits, setRailFits] = useState(false);
  useEffect(() => {
    const rail = desktopCategoriesRef.current;
    if (!rail || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      setRailFits(rail.scrollWidth <= rail.clientWidth);
    });
    observer.observe(rail);
    for (const pill of rail.querySelectorAll('button')) observer.observe(pill);
    return () => observer.disconnect();
  }, [currentLocale, isMobileSearchOpen, showDesktopCategories]);

  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const openDrawer = useCallback(() => {
    if (drawerLoaded) setIsDrawerOpen(true);
    else setDrawerLoaded(true);
  }, [drawerLoaded]);

  // Load recent searches from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lucky_recent_searches');
      if (saved) {
        const searches: string[] = JSON.parse(saved);
        const timer = setTimeout(() => setRecentSearches(searches), 0);
        return () => clearTimeout(timer);
      }
    } catch (error) {
      console.error('Recent searches are unavailable', error);
    }
  }, []);

  // Sync selectedCategory with current URL pathname
  useEffect(() => {
    if (localizedPathname.startsWith('/category/')) {
      const slug = localizedPathname.replace('/category/', '').split('/')[0];
      if (slug) {
        setSelectedCategory(slug);
        return;
      }
    }
    setSelectedCategory('all');
  }, [localizedPathname]);

  // Close suggestions when pointer or keyboard focus leaves the search area.
  useEffect(() => {
    const isInsideSearch = (target: EventTarget | null) => {
      if (!(target instanceof Node)) return false;
      return Boolean(
        mobileOverlaySearchRef.current?.contains(target) ||
        mobileInlineSearchRef.current?.contains(target) ||
        desktopSearchRef.current?.contains(target)
      );
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (!isInsideSearch(event.target)) setShowSuggestions(false);
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (!isInsideSearch(event.target)) setShowSuggestions(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSuggestions(false);
        setIsMobileSearchOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = catalogueQuery(searchQuery);
    if (trimmed) {
      if (!recentSearches.includes(trimmed)) {
        const updated = [trimmed, ...recentSearches.slice(0, 4)];
        setRecentSearches(updated);
        try {
          localStorage.setItem('lucky_recent_searches', JSON.stringify(updated));
        } catch (error) {
          console.error('Recent searches could not be saved', error);
        }
      }
      setShowSuggestions(false);
      setIsMobileSearchOpen(false);
      if (selectedCategory && selectedCategory !== 'all') {
        router.push(withLocale(`/category/${encodeURIComponent(selectedCategory)}?q=${encodeURIComponent(trimmed)}`, currentLocale));
      } else {
        router.push(withLocale(`/category?q=${encodeURIComponent(trimmed)}`, currentLocale));
      }
    } else if (selectedCategory && selectedCategory !== 'all') {
      setShowSuggestions(false);
      setIsMobileSearchOpen(false);
      router.push(withLocale(`/category/${encodeURIComponent(selectedCategory)}`, currentLocale));
    } else {
      setShowSuggestions(false);
      setIsMobileSearchOpen(false);
      router.push(withLocale('/category', currentLocale));
    }
  };


  // Early return for mobile search overlay state
  if (isMobileSearchOpen) {
    return (
      <header data-store-header="true" id="mobile-search-header" className={`sticky top-0 z-50 w-full bg-warm-bg border-b border-warm-border p-3 shadow-warm-md ${className}`}>
        <div className="flex items-center gap-2 relative w-full" ref={mobileOverlaySearchRef}>
          <button
            type="button"
            onClick={() => {
              setIsMobileSearchOpen(false);
              setShowSuggestions(false);
            }}
            className="store-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-warm-border bg-warm-surface text-warm-fg transition-colors hover:bg-warm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            aria-expanded="true"
            aria-controls="mobile-search-header"
            aria-label="Close search"
          >
            <ArrowLeft weight="bold" size={18} aria-hidden="true" />
          </button>

          <form onSubmit={handleSearchSubmit} className="flex-1 relative">
            <input
              id="mobile-header-search"
              name="q"
              type="search"
              inputMode="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setShowSuggestions(true)}
              placeholder={dict.header.searchPlaceholder}
              className="h-12 w-full rounded-full border border-warm-border bg-warm-surface pl-5 pr-14 text-base font-medium text-warm-fg shadow-inner transition-colors placeholder:text-warm-muted focus:outline-none focus:ring-2 focus:ring-warm-focus-ring/40"
              aria-label={currentLocale === 'bn' ? 'পণ্য খুঁজুন' : 'Search products'}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-14 top-0.5 flex h-11 w-11 items-center justify-center text-warm-muted hover:text-warm-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                aria-label={dict.header.clear}
              >
                <X weight="bold" size={14} aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              className="absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center rounded-full bg-warm-image-well font-bold text-warm-fg transition-colors hover:bg-warm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              aria-label={currentLocale === 'bn' ? 'অনুসন্ধান করুন' : 'Submit search'}
            >
              <ArrowRight weight="bold" size={18} aria-hidden="true" />
            </button>
          </form>

          {showSuggestions && (
            <SearchSuggestions
              locale={currentLocale}
              query={searchQuery}
              recentSearches={recentSearches}
              popularSearches={popularSearches}
              onSelect={(term: string) => {
                setSearchQuery(term);
                setShowSuggestions(false);
                setIsMobileSearchOpen(false);
                router.push(withLocale(`/category?q=${encodeURIComponent(catalogueQuery(term))}`, currentLocale));
              }}
              onClose={() => {
                setShowSuggestions(false);
                setIsMobileSearchOpen(false);
              }}
            />
          )}

        </div>
      </header>
    );
  }

  const hasCategoryBar = showDesktopCategories && !isDistractionFreePage;

  return (
    <>
      <header
        data-store-header="true"
        data-desktop-shell={isDistractionFreePage ? 'false' : 'true'}
        data-desktop-categories={hasCategoryBar ? 'true' : 'false'}
        data-header-condensed={isHeaderCondensed ? 'true' : 'false'}
        className={`fixed top-0 left-0 right-0 z-50 w-full border-b border-transparent bg-warm-bg transition-transform duration-300 ease-in-out motion-reduce:transition-none dark:border-transparent ${
          isHeaderHidden && !isDrawerOpen && !isMobileSearchOpen ? '-translate-y-full' : 'translate-y-0'
        } ${hideOnMobile ? 'hidden md:block' : ''} ${className}`}
      >
      {/* Mobile Bar: menu, compact brand, theme toggle, cart */}
      <div data-header-mobile-bar className="header-corner-gradient mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 md:hidden">
        <div data-header-start className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={openDrawer}
            className="store-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-warm-fg shadow-none transition-colors hover:bg-transparent hover:shadow-none active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            aria-expanded={isDrawerOpen}
            aria-haspopup="dialog"
            aria-label="Open menu"
          >
            <List weight="bold" size={24} aria-hidden="true" />
          </button>

          <Logo className="header-brand-logo min-w-0 justify-start [&_img]:max-w-[min(11.5rem,calc(100vw-188px))] [&_img]:object-contain" locale={currentLocale} />
        </div>

        <div data-header-mobile-actions className="flex shrink-0 items-center gap-1">
          {/* Theme Toggle */}
          <ThemeToggler direction="ltr">
            {({ resolved, toggleTheme: handleToggle }) => (
              <button
                type="button"
                data-header-icon-action="true"
                onClick={() => handleToggle()}
                className="flex h-11 w-11 items-center justify-center rounded-full text-warm-fg transition-colors hover:bg-warm-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                aria-label={resolved === 'dark' ? dict.header.themeLight : dict.header.themeDark}
              >
                {resolved === 'dark' ? <Sun weight="bold" size={20} aria-hidden="true" /> : <Moon weight="bold" size={20} aria-hidden="true" />}
              </button>
            )}
          </ThemeToggler>
          <HeaderCartButton compact iconSize={20} />
        </div>
      </div>

      {/* Main Bar: Logo, Central Search + Category Dropdown, Actions */}
      <div data-header-desktop-bar className="header-corner-gradient mx-auto hidden h-14 max-w-7xl items-center justify-between gap-0 px-3 sm:px-6 md:flex md:pl-[14px] lg:max-w-none lg:px-4">
        {/* Left cluster: drawer trigger and brand */}
        <div data-header-start className="flex min-w-0 shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={openDrawer}
            className="store-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm text-warm-fg shadow-none transition-colors hover:bg-transparent hover:shadow-none active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring md:flex"
            aria-expanded={isDrawerOpen}
            aria-haspopup="dialog"
            aria-label="Open menu"
          >
            <List weight="bold" size={24} aria-hidden="true" />
          </button>

          <Logo className="header-brand-logo ml-0.5 lg:h-14 lg:w-auto" locale={currentLocale} />
        </div>

        {/* Central Search with Responsive Category Dropdown (Desktop/Tablet) */}
        <div data-header-search className="relative hidden mx-4 max-w-[560px] flex-1 md:block" ref={desktopSearchRef}>
          <form onSubmit={handleSearchSubmit} className="flex items-center w-full bg-warm-surface border border-warm-border rounded-full shadow-warm-sm hover:shadow-warm-md focus-within:border-warm-accent transition-[border-color,box-shadow] duration-300">
            {/* Main Search Input */}
            <div className="flex-1 relative">
              <input
                name="q"
                type="search"
                inputMode="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setShowSuggestions(true)}
                placeholder={dict.header.searchPlaceholder}
                className="h-11 w-full bg-transparent pl-4 pr-12 text-sm font-medium text-warm-fg outline-none placeholder:text-warm-muted"
                aria-label={currentLocale === 'bn' ? 'পণ্য খুঁজুন' : 'Search products'}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-1 top-0 flex h-11 w-11 items-center justify-center text-warm-muted hover:text-warm-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                  aria-label={dict.header.clear}
                >
                  <X weight="bold" size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Search Submit Button */}
            <button
              type="submit"
              className="mr-1 store-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-warm-accent text-warm-accent-text transition-[background-color,transform] hover:bg-warm-accent-hover motion-safe:active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              aria-label={currentLocale === 'bn' ? 'অনুসন্ধান করুন' : 'Submit search'}
            >
              <ArrowRight weight="bold" size={16} aria-hidden="true" />
            </button>
          </form>

          {/* Search Suggestions Modal */}
          {showSuggestions && (
            <SearchSuggestions
              locale={currentLocale}
              query={searchQuery}
              recentSearches={recentSearches}
              popularSearches={popularSearches}
              onSelect={(term: string) => {
                setSearchQuery(term);
                setShowSuggestions(false);
                router.push(withLocale(`/category?q=${encodeURIComponent(catalogueQuery(term))}`, currentLocale));
              }}
              onClose={() => setShowSuggestions(false)}
            />
          )}
        </div>

        {/* Right Actions: Theme, Wishlist, Cart */}
        <div data-header-actions className="flex items-center gap-1 sm:gap-2 shrink-0">
          <LanguageSwitcher />
          {/* Theme Toggle */}
          <ThemeToggler direction="ltr">
            {({ resolved, toggleTheme: handleToggle }) => (
              <button
                type="button"
                data-header-icon-action="true"
                onClick={() => handleToggle()}
                className="hidden h-11 w-11 items-center justify-center rounded-full text-warm-fg transition-colors hover:bg-warm-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring md:flex"
                aria-label={resolved === 'dark' ? dict.header.themeLight : dict.header.themeDark}
              >
                {resolved === 'dark' ? <Sun weight="bold" size={20} aria-hidden="true" /> : <Moon weight="bold" size={20} aria-hidden="true" />}
              </button>
            )}
          </ThemeToggler>

          {/* Wishlist Link */}
          <Link
            href={withLocale('/wishlist', currentLocale)}
            prefetch={false}
            data-header-icon-action="true"
            className="hidden h-11 w-11 items-center justify-center rounded-full text-warm-fg transition-colors hover:bg-warm-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring md:flex"
            aria-label={dict.footer.wishlist}
          >
            <Heart weight="bold" size={20} aria-hidden="true" />
          </Link>

          {/* Cart Drawer Button */}
          <HeaderCartButton />
        </div>
      </div>

      {showDesktopCategories && !isDistractionFreePage && (
        <div className={`relative ${isHeaderCondensed ? 'hidden md:flex' : 'flex'} h-12 lg:h-14 items-center gap-1 border-t border-transparent bg-warm-bg px-3 lg:px-6 dark:border-transparent md:ml-[72px]`}>
          <nav
            ref={desktopCategoriesRef}
            aria-label={currentLocale === 'bn' ? 'পণ্যের ক্যাটাগরি' : 'Product categories'}
            className="flex h-full min-w-0 flex-1 items-center gap-2 overflow-x-auto pr-3 scrollbar-hide"
          >
            <Departments locale={currentLocale} selected={selectedCategory} activeCatalogTheme={activeCatalogTheme} allLabel={dict.header.allCategories} />
          </nav>

          <button
            type="button"
            onClick={() => {
              const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              desktopCategoriesRef.current?.scrollBy({ left: 360, behavior: reducedMotion ? 'auto' : 'smooth' });
            }}
            hidden={railFits}
            style={railFits ? { display: 'none' } : undefined}
            aria-label={currentLocale === 'bn' ? 'আরও বিভাগ দেখুন' : 'Scroll categories forward'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-warm-border bg-warm-bg text-warm-fg shadow-warm-md transition-colors hover:bg-warm-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
          >
            <CaretRight aria-hidden="true" size={22} weight="bold" />
          </button>
        </div>
      )}

      {drawerLoaded && <AppDrawer open={isDrawerOpen} onClose={closeDrawer} onReady={openDrawer} />}

      <style>{`
        @media (min-width: 1024px) {
          .header-brand-logo img {
            width: auto;
            height: 48px !important;
          }
        }
      `}</style>
    </header>

    {!isDistractionFreePage && (
      <Suspense fallback={null}>
        <DesktopQuickRail hidden={isHeaderHidden && !isDrawerOpen && !isMobileSearchOpen} />
      </Suspense>
    )}
    <div
      className={hideOnMobile
        ? 'hidden md:block md:h-[var(--store-header-height)]'
        : showDesktopCategories
          ? 'h-[var(--store-header-height)]'
          : 'h-14'}
      aria-hidden="true"
    />
    </>
  );
}
