'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { CaretLeft } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { CaretRight } from '@phosphor-icons/react/dist/csr/CaretRight';
import { getDealOfTheWeekProducts, getDiscountBadgePercentage } from '../lib/dealSelection';
import { formatBdt } from '../lib/formatPrice';
import { getDisplayProductUnit } from '../lib/products/displayProductUnit';
import { localizeDisplayCategory, localizeDisplayUnit } from '../lib/products/displayLabels';
import { catalogProductSlug } from '../lib/products/slugify';
import type { Product } from '../lib/types';
import { toBengaliNumerals, withLocale, type Locale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
import { getProductGalleryImages } from '../lib/products/productGalleryRegistry';
import { buildProductImageAlt } from '../lib/seo/productImageAlt';
import { useProductCart } from '../hooks/useProductCart';
import { DealCountdown } from './DealCountdown';
import { GridProductCard } from './GridProductCard';
import { MarketPanel } from './ui/MarketSurface';
import { ProductImage } from './product/ProductImage';
import { Badge } from './ui/Badge';
import { CartAnnouncer } from './ui/CartAnnouncer';

interface DealOfTheWeekProps {
  products: Product[];
  discountedProductCount?: number;
  weeklyPicks?: Product[];
  weeklyEditionActive?: boolean;
  weeklyEditionUnavailable?: boolean;
  locale?: Locale;
}

function LeadDealCartAction({ product, locale }: { product: Product; locale: Locale }) {
  const dict = getDictionary(locale);
  const { canAdd, add, announcement, quantity, increment, decrement } = useProductCart(product);

  return (
    <>
      <CartAnnouncer message={announcement} />
      {quantity > 0 ? (
        <div className="market-stepper flex h-11 flex-1 items-center justify-between rounded-full bg-warm-surface text-warm-fg">
          <button type="button" className="size-11" onClick={decrement} aria-label={`${locale === 'bn' ? 'একটি সরান' : 'Remove one'} ${product.name}`}>−</button>
          <span className="font-bold tabular-nums">{quantity.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en')}</span>
          <button type="button" className="size-11 disabled:opacity-50" onClick={increment} disabled={!canAdd} aria-label={`${locale === 'bn' ? 'আরও যোগ করুন' : 'Add another'} ${product.name}`}>+</button>
        </div>
      ) : (
      <button
        type="button"
        onClick={(event) => add(event.currentTarget)}
        disabled={!canAdd}
        className="home-primary-action inline-flex min-h-11 flex-1 items-center justify-center rounded-full px-4 py-3 text-center text-xs font-black disabled:cursor-not-allowed disabled:opacity-50"
        aria-label={`${dict.productCard.addToCart}: ${product.name}`}
      >
        {locale === 'bn' ? 'যোগ' : 'Add'}
      </button>
      )}
    </>
  );
}

export function DealOfTheWeek({ products, discountedProductCount: totalDiscountedProductCount, weeklyPicks = [], weeklyEditionActive = false, weeklyEditionUnavailable = false, locale = 'en' }: DealOfTheWeekProps) {
  const dict = getDictionary(locale);
  const localizeNumerals = (value: number | string | null) => {
    if (value == null) return '';
    return locale === 'bn' ? toBengaliNumerals(value) : String(value);
  };

  const selection = useMemo(() => {
    if (weeklyEditionActive) {
      const [leadProduct, ...supportingProducts] = weeklyPicks;
      return leadProduct ? { leadProduct, supportingProducts } : null;
    }

    return getDealOfTheWeekProducts(products, 8);
  }, [products, weeklyEditionActive, weeklyPicks]);
  const supportingProducts = useMemo(() => selection?.supportingProducts ?? [], [selection]);
  const discountedProductCount = totalDiscountedProductCount ?? products.filter(
    (product) => getDiscountBadgePercentage(product) !== null,
  ).length;
  const dealRailRef = useRef<HTMLDivElement>(null);
  const scrollRafId = useRef<number | null>(null);
  const [canScrollPrevious, setCanScrollPrevious] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const updateScrollControls = useCallback(() => {
    const rail = dealRailRef.current;
    if (!rail) return;

    const maximumScroll = Math.max(rail.scrollWidth - rail.clientWidth, 0);
    setCanScrollPrevious(rail.scrollLeft > 2);
    setCanScrollNext(rail.scrollLeft < maximumScroll - 2);
  }, []);

  const handleScroll = useCallback(() => {
    if (scrollRafId.current !== null) return;
    scrollRafId.current = window.requestAnimationFrame(() => {
      updateScrollControls();
      scrollRafId.current = null;
    });
  }, [updateScrollControls]);

  useEffect(() => {
    const rail = dealRailRef.current;
    if (!rail) return;

    let frameId: number | null = null;
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          if (frameId !== null) window.cancelAnimationFrame(frameId);
          frameId = window.requestAnimationFrame(updateScrollControls);
        });

    resizeObserver?.observe(rail);
    window.addEventListener('resize', updateScrollControls, { passive: true });
    frameId = window.requestAnimationFrame(updateScrollControls);

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      if (scrollRafId.current !== null) {
        window.cancelAnimationFrame(scrollRafId.current);
        scrollRafId.current = null;
      }
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateScrollControls);
    };
  }, [supportingProducts, updateScrollControls]);

  const scrollDeals = (direction: -1 | 1) => {
    const rail = dealRailRef.current;
    if (!rail) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.scrollBy({
      left: direction * Math.max(rail.clientWidth * 0.78, 280),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleDealRailKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    scrollDeals(event.key === 'ArrowLeft' ? -1 : 1);
  };

  if (weeklyEditionUnavailable) {
    return (
      <MarketPanel aria-labelledby="weekly-deal-title" tone="night" className="deal-panel space-y-4 p-4 sm:p-5">
        <h2 id="weekly-deal-title" className="deal-panel-title text-2xl font-black sm:text-3xl">{dict.deal.title}</h2>
        <p className="deal-panel-copy text-sm">{locale === 'bn' ? 'সাপ্তাহিক বাছাই এখন যাচাই করা যাচ্ছে না।' : 'Weekly picks are temporarily unavailable while we verify current product details.'}</p>
        <Link href={withLocale('/best/dealoftheweek', locale)} className="home-text-link inline-flex min-h-11 items-center text-xs font-bold">
          {locale === 'bn' ? 'সাপ্তাহিক অফার দেখুন →' : 'View weekly deals →'}
        </Link>
      </MarketPanel>
    );
  }

  if (weeklyEditionActive && weeklyPicks.length === 0) {
    return (
      <MarketPanel aria-labelledby="weekly-deal-title" tone="night" className="deal-panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="weekly-deal-title" className="deal-panel-title text-2xl font-black tracking-tight sm:text-3xl">{dict.deal.title}</h2>
            <p className="deal-panel-copy mt-1 text-sm">{locale === 'bn' ? 'এই সপ্তাহের যাচাইকৃত বাছাই—র‍্যাঙ্কবিহীন। অনলাইন চেকআউটে আরও ৫% ছাড় প্রযোজ্য।' : 'This week’s verified unranked picks. Get an extra 5% off the current selling price in online checkout.'}</p>
          </div>
          <Link href={withLocale('/best/dealoftheweek', locale)} className="home-text-link inline-flex min-h-11 items-center text-xs font-bold">
            {locale === 'bn' ? 'সব সাপ্তাহিক বাছাই →' : 'See weekly picks →'}
          </Link>
        </div>
        <p className="deal-panel-copy text-sm">{locale === 'bn' ? 'এই মুহূর্তে কোনো যাচাইকৃত বাছাই কেনার জন্য উপলভ্য নেই।' : 'No verified picks are available to shop right now.'}</p>
      </MarketPanel>
    );
  }

  if (!selection) {
    return null;
  }

  const { leadProduct } = selection;
  const leadDiscount = getDiscountBadgePercentage(leadProduct);

  return (
    <MarketPanel
      aria-labelledby="weekly-deal-title"
      tone="night"
      className="deal-panel space-y-5 p-4 sm:space-y-6 sm:p-5"
    >
      <div className="grid min-w-0 grid-cols-1 items-center gap-x-2 gap-y-2 min-[480px]:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-4">
        <h2 id="weekly-deal-title" className="deal-panel-title min-w-0 text-pretty text-xl font-black leading-tight tracking-tight min-[480px]:text-2xl sm:text-3xl">
          {dict.deal.title}
        </h2>
        <DealCountdown locale={locale} className="w-fit max-w-full justify-self-start min-[480px]:justify-self-end" />
        <p className="deal-panel-copy min-w-0 min-[480px]:col-span-2 max-w-2xl text-sm leading-6">
          {weeklyEditionActive
            ? (locale === 'bn' ? 'এই সপ্তাহের যাচাইকৃত বাছাই—র‍্যাঙ্কবিহীন। অনলাইন চেকআউটে আরও ৫% ছাড় প্রযোজ্য।' : 'This week’s verified unranked picks. Get an extra 5% off the current selling price in online checkout.')
            : dict.deal.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <article className={`deal-lead-card flex flex-col justify-between gap-3 rounded-[18px] p-4 ${supportingProducts.length > 0 ? 'lg:col-span-5' : 'lg:col-span-12 lg:max-w-xl'}`}>
          <Link
            href={withLocale(`/product/${catalogProductSlug(leadProduct)}`, locale)}
            aria-label={
              leadDiscount !== null
                ? (locale === 'bn' ? `${localizeNumerals(leadDiscount)}% ছাড় — ${leadProduct.name} দেখুন` : `${leadDiscount}% off — View ${leadProduct.name}`)
                : (locale === 'bn' ? `${leadProduct.name} দেখুন` : `View ${leadProduct.name}`)
            }
            className="deal-product-visual group/deal relative flex min-h-[210px] items-center justify-center overflow-hidden rounded-warm-card border p-3 transition-[transform,box-shadow,border-color] duration-200 motion-safe:hover:-translate-y-0.5 motion-safe:hover:scale-[1.01] motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-warm-bg motion-reduce:transform-none motion-reduce:transition-none sm:min-h-[270px]"
          >
            {leadDiscount !== null && (
              <Badge variant="sale" className="deal-discount absolute left-3 top-3 z-10 px-3 py-1 text-xs shadow-md">
                {localizeNumerals(leadDiscount)}% {dict.deal.off}
              </Badge>
            )}
            <div className="relative h-[190px] w-full sm:h-[250px]">
              <ProductImage
                src={getProductGalleryImages(leadProduct.id)?.[0]?.url || leadProduct.image_url}
                alt={getProductGalleryImages(leadProduct.id)?.[0]?.alt || buildProductImageAlt({
                  name: leadProduct.name,
                  brand: leadProduct.brand,
                  locale,
                })}
                category={leadProduct.category}
                sizes="(max-width: 640px) calc(100vw - 72px), (max-width: 1024px) calc(100vw - 112px), 500px"
                imageClassName="object-contain transition-transform duration-300 ease-out group-hover/deal:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none"
                iconSize={64}
              />
            </div>
          </Link>


          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-warm-muted">
              {localizeDisplayCategory(leadProduct.category, locale)}
            </span>
            <h3 className="text-base font-black text-warm-fg sm:text-lg">
              <Link
                href={withLocale(`/product/${catalogProductSlug(leadProduct)}`, locale)}
                className="inline-flex min-h-11 items-center hover:text-warm-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-warm-bg"
              >
                {leadProduct.name}
              </Link>
            </h3>
            <p className="line-clamp-2 text-xs leading-5 text-warm-muted">{leadProduct.description}</p>

            <div className="flex flex-wrap items-baseline gap-2 pt-2">
              <span className="text-xl font-black tabular-nums text-warm-fg">{localizeNumerals(formatBdt(leadProduct.price))}</span>
              {leadProduct.originalPrice && (
                <span className="text-sm font-bold tabular-nums text-warm-muted line-through">
                  {localizeNumerals(formatBdt(leadProduct.originalPrice))}
                </span>
              )}
              <span className="text-xs font-medium text-warm-muted">/ {localizeDisplayUnit(getDisplayProductUnit(leadProduct.originalName ?? leadProduct.name, leadProduct.unit), locale)}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <LeadDealCartAction product={leadProduct} locale={locale} />
          </div>
        </article>

        {supportingProducts.length > 0 && (
          <div className="min-w-0 space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="deal-panel-title text-sm font-extrabold">
                {weeklyEditionActive
                  ? (locale === 'bn' ? 'আরও সাপ্তাহিক বাছাই' : 'More weekly picks')
                  : (locale === 'bn' ? 'আরও অফার' : 'More deals')}
              </h3>
              <div className="flex items-center gap-3">
                <Link
                  href={withLocale('/best/dealoftheweek', locale)}
                  className="home-text-link inline-flex min-h-11 items-center text-xs font-bold"
                >
                  {weeklyEditionActive
                    ? dict.deal.seeAllWeeklyPicks
                    : `${dict.deal.seeAllDeals} (${discountedProductCount})`}
                </Link>
                <div className="flex shrink-0 gap-2" role="group" aria-label="Weekly deal carousel controls">
                  <button
                    type="button"
                    aria-label={locale === 'bn' ? 'আগের অফারগুলো' : 'Previous weekly deals'}
                    onClick={() => scrollDeals(-1)}
                    disabled={!canScrollPrevious}
                    className="deal-rail-control"
                  >
                    <CaretLeft aria-hidden="true" size={18} weight="bold" />
                  </button>
                  <button
                    type="button"
                    aria-label={locale === 'bn' ? 'পরের অফারগুলো' : 'Next weekly deals'}
                    onClick={() => scrollDeals(1)}
                    disabled={!canScrollNext}
                    className="deal-rail-control"
                  >
                    <CaretRight aria-hidden="true" size={18} weight="bold" />
                  </button>
                </div>
              </div>
            </div>

            <div
              ref={dealRailRef}
              role="region"
              aria-label={locale === 'bn' ? 'আরও সাপ্তাহিক অফার' : 'More weekly deals'}
              tabIndex={0}
              onKeyDown={handleDealRailKeyDown}
              onScroll={handleScroll}
              className="deal-product-reel scrollbar-hide"
            >
              {supportingProducts.map((product) => (
                <div key={product.id} className="deal-product-slide text-warm-fg">
                  <GridProductCard product={product} locale={locale} />
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </MarketPanel>
  );
}
