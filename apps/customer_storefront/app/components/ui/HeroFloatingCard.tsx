'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { MagnifyingGlass } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { CaretRight } from '@phosphor-icons/react/dist/csr/CaretRight';
import { ProductImage } from '../product/ProductImage';
import { getCategoryIcon } from '../icons/CategoryIcons';
import { formatBdt } from '../../lib/formatPrice';
import { catalogProductSlug } from '../../lib/products/slugify';
import { buildProductImageAlt } from '../../lib/seo/productImageAlt';
import type { Product } from '../../lib/types';

import { withLocale, type Locale } from '../../lib/i18n/config';
import { getDictionary } from '../../lib/i18n/dictionaries';

export interface HeroDiscoveryRailProps {
  products: Product[];
  title?: string;
  locale?: Locale;
  children?: React.ReactNode;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  hideInlineSearch?: boolean;
}

export function HeroDiscoveryRail({
  products,
  title,
  locale = 'en',
  children,
  searchQuery,
  onSearchQueryChange,
  hideInlineSearch = false,
}: HeroDiscoveryRailProps) {
  const dict = getDictionary(locale);
  const discoveryTitle = title ?? dict.campaign.discoveryTitle;
  const inStockProducts = products.filter((product) => product.stock > 0);
  const isBulkPack = (product: Product) => /\b(?:25|50|75|100)\s?kg\b/i.test(product.name);
  const picks = [
    ...inStockProducts.filter((product) => !isBulkPack(product)),
    ...inStockProducts.filter(isBulkPack),
  ].slice(0, 8);
  const chips = dict.campaign.searchChips;

  const [mounted, setMounted] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [localQuery, setLocalQuery] = useState('');
  const query = searchQuery ?? localQuery;
  const setQuery = onSearchQueryChange ?? setLocalQuery;
  const anchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(min-width: 640px) and (max-width: 1023px)');
    let lastScrollY = window.scrollY ?? window.pageYOffset ?? 0;
    let ticking = false;

    const checkSticky = () => {
      const isTablet = mediaQuery.matches;
      if (!isTablet) {
        setIsStuck(false);
        setIsHeaderHidden(false);
        ticking = false;
        return;
      }

      const currentY = window.scrollY ?? window.pageYOffset ?? 0;
      const isBodyHeaderHidden = document.body.getAttribute('data-header-hidden') === 'true';

      let headerHidden = isBodyHeaderHidden;
      if (currentY <= 20) {
        headerHidden = false;
      } else if (currentY > lastScrollY + 8 && currentY > 60) {
        headerHidden = true;
      } else if (currentY < lastScrollY - 8) {
        headerHidden = false;
      }

      setIsHeaderHidden(headerHidden);

      if (anchorRef.current) {
        const rect = anchorRef.current.getBoundingClientRect();
        const reached = currentY > 40 && rect.top <= 0;
        setIsStuck(reached && isTablet);
      }

      lastScrollY = Math.max(0, currentY);
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        if (typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(() => {
            checkSticky();
          });
        } else {
          checkSticky();
        }
        ticking = true;
      }
    };

    const onHeaderVisibilityChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ hidden: boolean }>;
      if (customEvent.detail && typeof customEvent.detail.hidden === 'boolean') {
        setIsHeaderHidden(customEvent.detail.hidden);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('header-visibility-change', onHeaderVisibilityChange);
    if (typeof mediaQuery?.addEventListener === 'function') {
      mediaQuery.addEventListener('change', onScroll);
    } else if (typeof (mediaQuery as unknown as { addListener?: (fn: () => void) => void })?.addListener === 'function') {
      (mediaQuery as unknown as { addListener: (fn: () => void) => void }).addListener(onScroll);
    }

    checkSticky();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('header-visibility-change', onHeaderVisibilityChange);
      if (typeof mediaQuery?.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', onScroll);
      } else if (typeof (mediaQuery as unknown as { removeListener?: (fn: () => void) => void })?.removeListener === 'function') {
        (mediaQuery as unknown as { removeListener: (fn: () => void) => void }).removeListener(onScroll);
      }
    };
  }, []);

  const renderSearchForm = (isFixedPortal = false) => (
    <form
      action={withLocale('/category', locale)}
      className="group/search relative"
      role="search"
      aria-label={locale === 'bn' ? 'দ্রুত পণ্য খুঁজুন' : 'Quick product search'}
    >
      <MagnifyingGlass
        size={20}
        weight="bold"
        className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-warm-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        name="q"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label={dict.campaign.searchPlaceholder}
        placeholder={dict.campaign.searchPlaceholder}
        className={`${
          isFixedPortal ? 'h-12 text-sm sm:h-14 sm:text-base' : 'h-14 text-base'
        } w-full rounded-warm-panel border border-warm-image-well-border bg-warm-bg pl-12 pr-4 font-semibold text-warm-fg shadow-warm-card transition-colors placeholder:text-warm-muted hover:border-warm-accent/60 focus-visible:border-warm-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring/40`}
      />
    </form>
  );

  return (
    <div className="hero-discovery flex min-w-0 flex-col gap-2 sm:gap-4">
      <div
        ref={anchorRef}
        data-sticky-search-anchor="true"
        className={`relative w-full ${hideInlineSearch ? 'min-h-0' : 'min-h-[3.5rem]'}`}
      >
        {isStuck && mounted ? (
          <>
            {!hideInlineSearch && (
              <div className="invisible lg:visible" aria-hidden="true">
                {renderSearchForm(false)}
              </div>
            )}
            {createPortal(
              <div
                data-sticky-search="true"
                className={`fixed left-0 right-0 top-0 z-50 hidden w-full border-b border-warm-border/60 bg-warm-bg/95 px-6 py-2.5 shadow-warm-md backdrop-blur-md transition-transform duration-300 ease-in-out motion-reduce:transition-none sm:block lg:hidden ${
                  !isHeaderHidden ? '-translate-y-full' : 'translate-y-0'
                }`}
              >
                <div className="mx-auto max-w-7xl">
                  {renderSearchForm(true)}
                </div>
              </div>,
              document.body,
            )}
          </>
        ) : hideInlineSearch ? null : (
          <div data-sticky-search="false" className="relative w-full">
            {renderSearchForm(false)}
          </div>
        )}
      </div>

      <div className="hidden gap-3 overflow-x-auto pb-1 scrollbar-hide md:flex md:gap-4" role="group" aria-label={dict.campaign.suggestedSearches}>
        {chips.map(({ label, href }) => (
          <Link
            key={label}
            href={href}
            className="group inline-flex min-w-[3.75rem] shrink-0 flex-col items-center gap-1 rounded-full px-1 py-1 text-xs font-semibold text-warm-fg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring sm:min-h-11 sm:min-w-0 sm:flex-row sm:gap-2 sm:rounded-warm-control sm:border sm:border-warm-image-well-border sm:bg-warm-image-well sm:px-4 sm:py-0 sm:text-sm sm:font-extrabold sm:hover:border-warm-accent sm:hover:bg-warm-bg"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full border border-warm-border bg-warm-image-well text-warm-fg group-hover:bg-warm-accent group-hover:text-warm-accent-text sm:hidden">
              {getCategoryIcon(label, 24)}
            </span>
            <span className="hidden sm:inline-flex">{getCategoryIcon(label, 18)}</span>
            {label}
          </Link>
        ))}
      </div>

      {children}

      {picks.length > 0 ? (
        <section aria-labelledby="hero-discovery-title" className="min-w-0">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id="hero-discovery-title" className="min-w-0 text-balance text-lg font-black tracking-tight text-warm-fg sm:text-xl">
              {discoveryTitle}
            </h2>
            <Link
              href={withLocale('/category', locale)}
              prefetch={false}
              aria-label={`${dict.reels.seeAll} — ${discoveryTitle}`}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-warm-border bg-warm-surface text-warm-muted transition-colors hover:bg-warm-bg hover:text-warm-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            >
              <CaretRight size={18} weight="bold" aria-hidden="true" />
            </Link>
          </div>

          <div className="relative min-w-0">
            <div
              className="hero-product-strip -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-2 pr-8 scroll-px-3 scrollbar-hide"
              role="group"
              aria-label={locale === 'bn' ? discoveryTitle : `${discoveryTitle} products`}
            >
              {picks.map((product, index) => (
              <Link
                key={product.id}
                href={withLocale(`/product/${catalogProductSlug(product)}`, locale)}
                className="group/product flex min-h-[12rem] w-[10.25rem] shrink-0 snap-start flex-col overflow-hidden rounded-warm-card border border-warm-image-well-border bg-warm-surface shadow-warm-card transition-[transform,box-shadow] duration-200 [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-warm-card-hover motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                <span className="relative flex aspect-[3/2] w-full items-center justify-center overflow-hidden border-b border-warm-image-well-border bg-warm-image-well sm:aspect-[4/3]">
                  <ProductImage
                    src={product.image_url}
                    alt={buildProductImageAlt({
                      name: product.name,
                      brand: product.brand,
                      locale,
                    })}
                    category={product.category}
                    sizes="164px"
                    imageClassName="product-image-on-well object-contain p-2 transition-transform duration-300 group-hover/product:scale-108 motion-reduce:transition-none"
                    priority={index < 2}
                    showLoadingState
                  />
                </span>
                <span className="flex flex-1 flex-col justify-between gap-2 p-2.5 sm:p-3">
                  <span>
                    <span className="line-clamp-2 text-sm font-bold leading-5 text-warm-fg">
                      {product.name}
                    </span>
                    <span className="mt-1 block truncate text-xs text-warm-muted">{product.unit}</span>
                  </span>
                  <span className="font-mono text-base font-black tabular-nums text-warm-fg">
                    {formatBdt(product.price)}
                  </span>
                </span>
                </Link>
              ))}
            </div>
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-warm-bg to-transparent" />
          </div>
        </section>
      ) : null}
    </div>
  );
}
