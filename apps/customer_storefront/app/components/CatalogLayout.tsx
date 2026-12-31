'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { Funnel } from '@phosphor-icons/react/dist/csr/Funnel';
import { X } from '@phosphor-icons/react/dist/csr/X';
import { Check } from '@phosphor-icons/react/dist/csr/Check';
import { ArrowDown } from '@phosphor-icons/react/dist/csr/ArrowDown';
import { ArrowUp } from '@phosphor-icons/react/dist/csr/ArrowUp';
import { Sparkle } from '@phosphor-icons/react/dist/csr/Sparkle';
import { Tag } from '@phosphor-icons/react/dist/csr/Tag';
import { MagnifyingGlass } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { GridProductCard } from './GridProductCard';
import { BENGALI_CATEGORY_NAMES, CATEGORY_GROUPS, normalizeCategorySlug, getCanonicalCategorySlug } from '../lib/types';
import type { Product, CategoryGroup } from '../lib/types';
import { getCategoryIcon } from './icons/CategoryIcons';
import { trackViewItemList } from '../lib/analytics';
import type { Locale } from '../lib/i18n/config';
import { withLocale, getLocaleFromPathname } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
import { cleanBrandName, normalizeBrand, resolveBrandName } from '../lib/categoryBrandFacets';

const PRICE_OPTIONS = [
  { value: '0-100', label: 'Under ৳100', bn: '৳১০০-এর কম' },
  { value: '100-500', label: '৳100 – ৳500', bn: '৳১০০ – ৳৫০০' },
  { value: '500-1000', label: '৳500 – ৳1000', bn: '৳৫০০ – ৳১০০০' },
  { value: '1000-999999', label: '৳1000+', bn: '৳১০০০+' },
];

const AVAILABILITY_OPTIONS = [
  { value: 'in_stock', label: 'In Stock', bn: 'স্টকে আছে' },
  { value: 'low_stock', label: 'Low Stock (≤5)', bn: 'স্টক কম (≤৫)' },
  { value: 'out_of_stock', label: 'Out of Stock', bn: 'স্টক শেষ' },
];

const SORT_OPTIONS = [
  { value: 'best', label: 'Best Match', bn: 'সেরা মিল' },
  { value: 'price_asc', label: 'Price: Low to High', bn: 'দাম: কম থেকে বেশি' },
  { value: 'price_desc', label: 'Price: High to Low', bn: 'দাম: বেশি থেকে কম' },
  { value: 'newest', label: 'Newest', bn: 'নতুন পণ্য' },
];

interface CatalogLayoutProps {
  products: Product[];
  categorySlug: string;
  group?: CategoryGroup;
  parentGroup?: CategoryGroup;
  categories: {
    id: string;
    slug: string;
    name: string;
    emoji: string;
    parent_id?: string | null;
  }[];
  theme: string;
  sort: string;
  searchParams: Record<string, string | string[] | undefined>;
  locale?: Locale;
  headingLevel?: 'h1' | 'h2' | 'h3';
  hideBreadcrumb?: boolean;
  brandName?: string;
  brandSlug?: string;
  /** Receives one server-selected page; only enabled for the Ice Cream pilot. */
  serverPaginated?: boolean;
  /** Complete exact-category facets, independent of the displayed page. */
  categoryBrandCounts?: Record<string, number>;
}

export function CatalogLayout({
  products,
  categorySlug,
  group,
  parentGroup,
  categories,
  theme,
  sort,
  searchParams,
  locale,
  headingLevel,
  hideBreadcrumb = false,
  brandName,
  brandSlug,
  serverPaginated = false,
  categoryBrandCounts,
}: CatalogLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const effectiveLocale = locale || getLocaleFromPathname(pathname);
  const dict = getDictionary(effectiveLocale);
  const categoryRecord = categories.find((category) => category.slug === categorySlug);
  const categoryLabel = effectiveLocale === 'bn'
    ? BENGALI_CATEGORY_NAMES[normalizeCategorySlug(categorySlug)] || categoryRecord?.name || categorySlug.replace(/-/g, ' ')
    : group?.label || categoryRecord?.name || categorySlug.replace(/-/g, ' ');
  const urlParams = useSearchParams();

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [showAllBrands, setShowAllBrands] = useState(false);
  const [brandQuery, setBrandQuery] = useState('');
  const [renderedAt] = useState(() => Date.now());

  // Extract active query params
  const activePriceParam = (urlParams.get('price') || searchParams?.price || '') as string;
  const activePrices = useMemo(
    () => (activePriceParam ? activePriceParam.split(',') : []),
    [activePriceParam],
  );

  const activeAvailParam = (urlParams.get('availability') || searchParams?.availability || '') as string;
  const activeAvailabilities = useMemo(
    () => (activeAvailParam ? activeAvailParam.split(',') : []),
    [activeAvailParam],
  );

  const activeBrandParam = (urlParams.get('brand') || searchParams?.brand || '') as string;
  const activeBrands = useMemo(
    () => (activeBrandParam ? activeBrandParam.split(',') : []),
    [activeBrandParam],
  );

  const activeSort = (urlParams.get('sort') || sort || 'best') as string;
  const searchQuery = (urlParams.get('q') || searchParams?.q || '') as string;

  // Pilot: use complete-category facets, never the current 24-product page.
  const { brandCounts, availableBrands } = useMemo(() => {
    const counts: Record<string, number> = categoryBrandCounts
      ? { ...categoryBrandCounts }
      : {};
    if (!categoryBrandCounts) {
      products.forEach((p) => {
        const b = resolveBrandName(p.brand, p.name);
        if (b !== 'Others') counts[b] = (counts[b] || 0) + 1;
      });
    }
    const brands = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    return { brandCounts: counts, availableBrands: brands };
  }, [products, categoryBrandCounts]);

  // Apply filters in-memory for catalog view
  const filtered = useMemo(() => {
    let result = [...products];
    const thirtyDaysAgo = renderedAt - 30 * 24 * 60 * 60 * 1000;

    if (theme === 'deals') {
      result = result.filter((p) => p.originalPrice && p.originalPrice > p.price);
    } else if (theme === 'new') {
      result = result.filter((p) => p.created_at && new Date(p.created_at).getTime() > thirtyDaysAgo);
    } else if (theme === 'bestsellers') {
      result = result.filter((p) => p.stock > 10);
    }

    if (activeAvailabilities.length > 0) {
      result = result.filter((p) => {
        if (activeAvailabilities.includes('in_stock') && p.stock > 5) return true;
        if (activeAvailabilities.includes('low_stock') && p.stock > 0 && p.stock <= 5) return true;
        if (activeAvailabilities.includes('out_of_stock') && p.stock === 0) return true;
        return false;
      });
    }

    if (activePrices.length > 0) {
      const parsedRanges = activePrices.map((r) => {
        const [min, max] = r.split('-').map(Number);
        return { min, max };
      });
      result = result.filter((p) => parsedRanges.some((r) => p.price >= r.min && p.price <= r.max));
    }

    if (activeBrands.length > 0) {
      const normalizedSelected = activeBrands.map(normalizeBrand);
      result = result.filter((p) => normalizedSelected.includes(resolveBrandName(p.brand, p.name).toLowerCase()));
    }

    // Sorting
    if (activeSort === 'price_asc') {
      result.sort((a, b) => a.price - b.price);
    } else if (activeSort === 'price_desc') {
      result.sort((a, b) => b.price - a.price);
    } else if (activeSort === 'newest') {
      result.sort((a, b) => new Date(b.created_at ?? '').getTime() - new Date(a.created_at ?? '').getTime());
    } else if (!serverPaginated) {
      // Best Match: Demote out-of-stock items (stock <= 0) to bottom
      result.sort((a, b) => {
        const aInStock = (a.stock ?? 0) > 0 ? 1 : 0;
        const bInStock = (b.stock ?? 0) > 0 ? 1 : 0;
        return bInStock - aInStock;
      });
    }

    return result;
  }, [products, theme, activeAvailabilities, activePrices, activeBrands, activeSort, renderedAt, serverPaginated]);

  // Count active filters
  const totalActiveFilterCount =
    activePrices.length + activeAvailabilities.length + activeBrands.length + (activeSort !== 'best' ? 1 : 0);
  const hasFilterCriteria = totalActiveFilterCount > 0 || Boolean(searchQuery.trim());

  // Helper to push URL query updates
  const updateQueryParam = (key: string, values: string[]) => {
    const params = new URLSearchParams(urlParams.toString());
    params.delete('page');
    if (values.length > 0) {
      params.set(key, values.join(','));
    } else {
      params.delete(key);
    }
    router.push(`${pathname}${params.toString() ? `?${params.toString()}` : ''}`, { scroll: false });
  };

  const togglePriceFilter = (val: string) => {
    const updated = activePrices.includes(val) ? activePrices.filter((v) => v !== val) : [...activePrices, val];
    updateQueryParam('price', updated);
  };

  const toggleAvailFilter = (val: string) => {
    const updated = activeAvailabilities.includes(val)
      ? activeAvailabilities.filter((v) => v !== val)
      : [...activeAvailabilities, val];
    updateQueryParam('availability', updated);
  };

  const toggleBrandFilter = (val: string) => {
    const updated = activeBrands.includes(val) ? activeBrands.filter((v) => v !== val) : [...activeBrands, val];
    updateQueryParam('brand', updated);
  };

  const handleSortChange = (newSort: string) => {
    const params = new URLSearchParams(urlParams.toString());
    params.delete('page');
    if (newSort === 'best') params.delete('sort');
    else params.set('sort', newSort);
    router.push(`${pathname}${params.toString() ? `?${params.toString()}` : ''}`, { scroll: false });
  };

  const clearAllFilters = () => {
    const params = new URLSearchParams(urlParams.toString());
    params.delete('price');
    params.delete('availability');
    params.delete('brand');
    params.delete('sort');
    params.delete('q');
    params.delete('page');
    router.push(`${pathname}${params.toString() ? `?${params.toString()}` : ''}`, { scroll: false });
  };

  const modalRef = useRef<HTMLDivElement>(null);
  const PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const listId = brandSlug
    ? `brand:${brandSlug}`
    : brandName
    ? `brand:${brandName.toLowerCase().replace(/\s+/g, '-')}`
    : `category:${categorySlug}`;
  const listName = brandName || group?.label || parentGroup?.label || categorySlug;

  useEffect(() => {
    trackViewItemList(filtered.slice(0, visibleCount), listId, listName);
  }, [filtered, visibleCount, listId, listName]);

  // Reset pagination when active filters or sort change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activePrices, activeAvailabilities, activeBrands, activeSort, categorySlug]);

  // Focus trapping, body scroll lock, and accessibility for Mobile Filter Sheet
  useEffect(() => {
    if (!isMobileFilterOpen) return;

    document.body.style.overflow = 'hidden';
    const previousActiveElement = document.activeElement as HTMLElement | null;

    if (modalRef.current) {
      const focusables = modalRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length > 0) focusables[0].focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileFilterOpen(false);
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;

        const firstElement = focusables[0];
        const lastElement = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus();
        } else if (!e.shiftKey && document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKeyDown);
      if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
        previousActiveElement.focus();
      }
    };
  }, [isMobileFilterOpen]);

  return (
    <div className="space-y-3 sm:space-y-6 lg:space-y-8">
      {/* Top Toolbar */}
      <div className="bg-warm-bg border border-warm-border dark:border-transparent rounded-warm-panel p-2 sm:p-4 shadow-warm-panel flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
        {/* Results summary & query tags */}
        <div className="space-y-1">
          {!hideBreadcrumb && (
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-warm-muted">
            <Link href={withLocale('/', effectiveLocale)} className="hover:text-warm-fg transition-colors py-1 px-1.5 rounded inline-flex items-center min-h-[44px]">
                  {dict.catalog.home}
            </Link>
            {brandName ? (
              <>
                <span aria-hidden="true">/</span>
                <Link href={withLocale('/brand', effectiveLocale)} className="hover:text-warm-fg transition-colors py-1 px-1.5 rounded inline-flex items-center min-h-[44px]">
                  {dict.catalog.brands}
                </Link>
                <span aria-hidden="true">/</span>
                <span aria-current="page" className="text-warm-fg font-bold py-1 px-1.5 inline-flex items-center min-h-[44px]">
                  {brandName}
                </span>
              </>
            ) : (
              <>
                <span aria-hidden="true">/</span>
                <Link href={withLocale('/category', effectiveLocale)} className="hover:text-warm-fg transition-colors py-1 px-1.5 rounded inline-flex items-center min-h-[44px]">
                  {dict.catalog.shop}
                </Link>
                {categorySlug !== 'all' && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page" className="text-warm-fg font-bold capitalize py-1 px-1.5 inline-flex items-center min-h-[44px]">
                      {categoryLabel}
                    </span>
                  </>
                )}
              </>
            )}
          </nav>
          )}

          <div className="flex items-center gap-2">
            {(() => {
              const TitleTag = headingLevel || (categorySlug !== 'all' ? 'h2' : 'h1');
              const titleText = searchQuery
                ? dict.catalog.searchResults.replace('{query}', searchQuery)
                : brandName
                ? (effectiveLocale === 'bn' ? `${brandName}-এর পণ্যসমূহ` : `${brandName} Products`)
                : categorySlug !== 'all'
                ? categoryLabel
                : dict.catalog.allProducts;

              return (
                <TitleTag className="text-lg font-black tracking-tight text-warm-fg">
                  {titleText}
                </TitleTag>
              );
            })()}
            <span
              aria-live="polite"
              aria-atomic="true"
              className="px-2.5 py-0.5 rounded-full bg-warm-bg border border-warm-border text-xs font-extrabold text-warm-fg"
            >
              {effectiveLocale === 'bn' ? `${filtered.length.toLocaleString('bn-BD')} ${dict.catalog.items}` : `${filtered.length} ${filtered.length === 1 ? dict.catalog.item : dict.catalog.items}`}
            </span>
          </div>
        </div>

        {/* Toolbar Controls: Mobile Filter Trigger & Sort Dropdown */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Mobile Filter Sheet Trigger */}
          <button
            type="button"
            onClick={() => setIsMobileFilterOpen(true)}
            aria-expanded={isMobileFilterOpen}
            aria-controls="mobile-filter-drawer"
            className="md:hidden min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-full bg-warm-fg text-warm-accent font-extrabold text-xs shadow-warm-sm active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent transition-all"
          >
            <Funnel weight="fill" size={16} />
            <span>{dict.catalog.filters}</span>
            {totalActiveFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-warm-accent text-warm-fg flex items-center justify-center text-xs font-black">
                {totalActiveFilterCount}
              </span>
            )}
          </button>

          {/* Sort Selector */}
          <div className="flex items-center gap-1.5 bg-warm-image-well border border-warm-image-well-border rounded-warm-control px-3 py-1.5 min-h-[44px] text-xs font-bold text-warm-fg">
            <span className="text-warm-muted hidden sm:inline">{dict.catalog.sort}</span>
            <select
              value={activeSort}
              onChange={(e) => handleSortChange(e.target.value)}
              className="bg-transparent outline-none font-bold text-xs text-warm-fg cursor-pointer"
              aria-label={dict.catalog.sortLabel}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {effectiveLocale === 'bn' ? opt.bn : opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Sub-categories Thumbnail Strip/Grid */}
      {(() => {
        const currentCategory = categories.find((c) => c.slug === categorySlug);
        const targetParentId = currentCategory?.parent_id || currentCategory?.id;
        const rawSubCats = categories.filter((c) => {
          if (c.slug === group?.slug || c.slug === parentGroup?.slug) return false;
          if (targetParentId && c.parent_id) {
            return c.parent_id === targetParentId;
          }
          const normC = normalizeCategorySlug(c.slug);
          if (group) return group.subCategories.some((sub) => normalizeCategorySlug(sub) === normC);
          if (parentGroup) return parentGroup.subCategories.some((sub) => normalizeCategorySlug(sub) === normC);
          return false;
        });

        const subCats = (() => {
          const map = new Map<string, (typeof rawSubCats)[0]>();
          for (const sub of rawSubCats) {
            const canonical = getCanonicalCategorySlug(sub.slug);
            const existing = map.get(canonical);
            if (!existing) {
              map.set(canonical, sub);
            } else {
              const existingExact = existing.slug === canonical;
              const currentExact = sub.slug === canonical;
              if (currentExact && !existingExact) {
                map.set(canonical, sub);
              }
            }
          }
          return Array.from(map.values());
        })();

        if (subCats.length === 0) return null;

        return (
          <div className="bg-warm-bg border border-warm-border dark:border-transparent rounded-warm-panel p-2 sm:p-4 shadow-warm-panel space-y-2 sm:space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-warm-muted">
                {dict.catalog.subCategories}
              </span>
              <span className="text-xs text-warm-muted font-bold">
                {dict.catalog.subCategoryCount.replace('{count}', subCats.length.toLocaleString(effectiveLocale === 'bn' ? 'bn-BD' : 'en'))}
              </span>
            </div>
            <nav
              aria-label={dict.catalog.subCategories}
              className="-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1 md:mx-0 md:grid md:grid-cols-6 md:gap-3 md:overflow-visible md:px-0 md:pb-0"
            >
              {subCats.map((sub) => {
                const canonicalSubSlug = getCanonicalCategorySlug(sub.slug);
                const isActive = categorySlug === canonicalSubSlug || categorySlug === sub.slug;
                const subDisplayName = effectiveLocale === 'bn' ? (BENGALI_CATEGORY_NAMES[canonicalSubSlug] || sub.name) : sub.name;
                return (
                  <Link
                    key={sub.id}
                    href={withLocale(`/category/${canonicalSubSlug}`, effectiveLocale)}
                    className={`group relative flex min-h-[44px] min-w-[7.5rem] snap-start flex-row items-center justify-center gap-2 rounded-warm-card border p-2 text-center transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring md:min-h-[90px] md:min-w-0 md:flex-col md:gap-2 md:p-3 ${
                      isActive
                        ? 'border-warm-accent bg-warm-fg text-warm-accent shadow-warm-sm font-black'
                        : 'border-warm-border/70 bg-warm-bg text-warm-fg hover:border-warm-accent hover:bg-warm-surface'
                    }`}
                  >
                    <span className="transition-transform group-hover:scale-110 [&_svg]:h-5 [&_svg]:w-5 md:[&_svg]:h-7 md:[&_svg]:w-7" aria-hidden="true">
                      {getCategoryIcon(canonicalSubSlug || sub.slug || sub.name, 28)}
                    </span>
                    <span className={`max-w-full text-xs font-extrabold leading-tight md:truncate ${isActive ? 'text-warm-accent' : 'text-warm-fg'}`}>
                      {subDisplayName}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>
        );
      })()}

      {/* Active Filter Chips Bar */}
      {totalActiveFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-1">
              <span className="text-xs font-bold text-warm-muted">{dict.catalog.activeFilters}</span>
          {activePrices.map((p) => {
            const option = PRICE_OPTIONS.find((opt) => opt.value === p);
            const label = option ? (effectiveLocale === 'bn' ? option.bn : option.label) : p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => togglePriceFilter(p)}
                aria-label={`Remove ${label} filter`}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-full bg-warm-surface border border-warm-border text-warm-fg text-xs font-bold hover:bg-warm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring transition-colors shadow-warm-sm"
              >
                <span>{label}</span>
                <X weight="bold" size={14} className="text-warm-muted" />
              </button>
            );
          })}
          {activeAvailabilities.map((a) => {
            const option = AVAILABILITY_OPTIONS.find((opt) => opt.value === a);
            const label = option ? (effectiveLocale === 'bn' ? option.bn : option.label) : a;
            return (
              <button
                key={a}
                type="button"
                onClick={() => toggleAvailFilter(a)}
                aria-label={`Remove ${label} filter`}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-full bg-warm-surface border border-warm-border text-warm-fg text-xs font-bold hover:bg-warm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring transition-colors shadow-warm-sm"
              >
                <span>{label}</span>
                <X weight="bold" size={14} className="text-warm-muted" />
              </button>
            );
          })}
          {activeBrands.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => toggleBrandFilter(b)}
              aria-label={`Remove ${b} brand filter`}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-full bg-warm-surface border border-warm-border text-warm-fg text-xs font-bold hover:bg-warm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring transition-colors shadow-warm-sm"
            >
              <span>{dict.catalog.brand}: {b}</span>
              <X weight="bold" size={14} className="text-warm-muted" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-extrabold text-warm-danger-text hover:underline px-3 py-2 min-h-[44px] inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring rounded-full"
          >
            {dict.catalog.clearAll}
          </button>
        </div>
      )}

      {/* Catalog Main Layout Grid: Left Sticky Sidebar (Desktop) + Right Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Desktop Sticky Sidebar */}
        <aside className="hidden md:block md:col-span-3 sticky top-[120px] z-20 max-h-[calc(100vh-8.5rem)] overflow-y-auto custom-scrollbar bg-warm-bg border border-warm-border dark:border-transparent rounded-warm-panel p-5 shadow-warm-panel space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-warm-border dark:border-transparent">
            <h2 className="font-extrabold text-sm text-warm-fg flex items-center gap-1.5">
              <Funnel weight="bold" size={16} /> {dict.catalog.filters}
            </h2>
            {totalActiveFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-bold text-warm-danger-text hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-warm-focus-ring rounded"
              >
                {dict.catalog.clearAll}
              </button>
            )}
          </div>



          {/* Brand Filter (conditional) */}
          {availableBrands.length > 1 && (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-warm-muted">{dict.catalog.brands}</h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto scrollbar-hide">
                {availableBrands.map((b) => (
                  <label
                    key={b}
                    className="flex items-center justify-between cursor-pointer text-xs font-semibold text-warm-fg py-1 px-1 rounded-lg hover:bg-warm-bg transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={activeBrands.includes(b)}
                        onChange={() => toggleBrandFilter(b)}
                        className="w-4 h-4 rounded border-2 border-warm-border text-warm-fg accent-warm-fg focus:ring-1 focus:ring-warm-focus-ring cursor-pointer"
                      />
                      <span>{b}</span>
                    </div>
                    <span className="text-xs text-warm-muted font-bold">({brandCounts[b]})</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Price Range Filter */}
          <div className={`space-y-2 ${availableBrands.length > 1 ? 'pt-2 border-t border-warm-border/40' : ''}`}>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-warm-muted">{dict.catalog.priceRange}</h3>
            <div className="space-y-1.5">
              {PRICE_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-warm-fg py-1 px-1 rounded-lg hover:bg-warm-bg transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={activePrices.includes(opt.value)}
                    onChange={() => togglePriceFilter(opt.value)}
                    className="w-4 h-4 rounded border-2 border-warm-border text-warm-fg accent-warm-fg focus:ring-1 focus:ring-warm-focus-ring cursor-pointer"
                  />
                  <span>{effectiveLocale === 'bn' ? opt.bn : opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Availability Filter */}
          <div className="space-y-2 pt-2 border-t border-warm-border/40">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-warm-muted">{dict.catalog.availability}</h3>
            <div className="space-y-1.5">
              {AVAILABILITY_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-warm-fg py-1 px-1 rounded-lg hover:bg-warm-bg transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={activeAvailabilities.includes(opt.value)}
                    onChange={() => toggleAvailFilter(opt.value)}
                    className="w-4 h-4 rounded border-2 border-warm-border text-warm-fg accent-warm-fg focus:ring-1 focus:ring-warm-focus-ring cursor-pointer"
                  />
                  <span>{effectiveLocale === 'bn' ? opt.bn : opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>

        {/* Products Grid Area */}
        <section aria-label={effectiveLocale === 'bn' ? 'পণ্যের তালিকা' : 'Product catalog'} className="md:col-span-9 space-y-6">
          {filtered.length === 0 ? (
            <div className="bg-warm-bg border border-warm-border/60 rounded-warm-panel p-12 text-center space-y-3">
              <MagnifyingGlass className="mx-auto text-warm-muted" size={36} weight="bold" aria-hidden="true" />
              <h3 className="text-lg font-bold text-warm-fg">{hasFilterCriteria ? dict.catalog.noProductsMatch : dict.catalog.noProductsCategory}</h3>
              <p className="text-xs text-warm-muted max-w-sm mx-auto">
                {hasFilterCriteria ? dict.catalog.noProductsMatchHint : dict.catalog.noProductsCategoryHint}
              </p>
              {hasFilterCriteria ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-5 py-2.5 rounded-full bg-warm-fg text-warm-accent font-extrabold text-xs hover:bg-warm-fg-strong transition-all shadow-sm"
                >
                  {dict.catalog.clearAllFilters}
                </button>
              ) : (
                <Link href={withLocale('/category', effectiveLocale)} className="inline-flex min-h-11 items-center rounded-full bg-warm-fg px-5 text-xs font-extrabold text-warm-accent">
                  {dict.catalog.browseCategories}
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {filtered.slice(0, visibleCount).map((product, index) => (
                  <div key={product.id} className="h-full flex flex-col">
                    <GridProductCard
                      product={product}
                      priority={index < 4}
                      listId={listId}
                      listName={listName}
                      index={index}
                      locale={effectiveLocale}
                    />
                  </div>
                ))}
              </div>

              {/* Load More Pagination */}
              {!serverPaginated && visibleCount < filtered.length && (
                <div className="pt-6 pb-2 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="min-h-[44px] px-8 py-3 rounded-full bg-warm-surface border border-warm-border text-warm-fg font-extrabold text-xs hover:bg-warm-bg hover:border-warm-accent transition-all shadow-warm-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                  >
                    {dict.catalog.loadMore.replace(
                      '{count}',
                      (filtered.length - visibleCount).toLocaleString(effectiveLocale === 'bn' ? 'bn-BD' : 'en-US'),
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Mobile Accessible Filter Bottom Sheet */}
      {isMobileFilterOpen && (
        <div className="fixed inset-0 z-[90] flex flex-col justify-end bg-warm-fg/60 backdrop-blur-sm md:hidden animate-in fade-in duration-200">
          <div
            id="mobile-filter-drawer"
            ref={modalRef}
            className="w-full bg-warm-bg rounded-t-warm-sheet max-h-[85vh] flex flex-col overflow-hidden border-t border-warm-border shadow-warm-lg animate-in slide-in-from-bottom duration-300"
            role="dialog"
            aria-modal="true"
            aria-label="Filter products"
          >
            {/* Sheet Header */}
            <div className="flex items-center justify-between p-4 border-b border-warm-border/60">
              <div className="flex items-center gap-2">
                <Funnel weight="bold" size={18} />
                <h3 className="text-base font-extrabold text-warm-fg">{dict.catalog.filterAndSort}</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="w-11 h-11 rounded-full bg-warm-bg flex items-center justify-center text-warm-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring transition-colors"
                aria-label={dict.catalog.closeFilters}
              >
                <X weight="bold" size={18} />
              </button>
            </div>

            {/* Sheet Body (Scrollable) */}
            <div className="p-5 overflow-y-auto space-y-6 flex-1">
              {/* Mobile Price Filter */}
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-warm-muted">{dict.catalog.priceRange}</h4>
                <div className="grid grid-cols-2 gap-2">
                  {PRICE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => togglePriceFilter(opt.value)}
                      aria-pressed={activePrices.includes(opt.value)}
                      className={`min-h-11 p-2.5 rounded-warm-control border text-xs font-bold transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring ${
                        activePrices.includes(opt.value)
                          ? 'bg-warm-fg text-warm-accent border-warm-fg'
                          : 'bg-warm-bg text-warm-fg border-warm-border/60'
                      }`}
                    >
                      {effectiveLocale === 'bn' ? opt.bn : opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Availability Filter */}
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-warm-muted">{dict.catalog.stockStatus}</h4>
                <div className="grid grid-cols-3 gap-2">
                  {AVAILABILITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleAvailFilter(opt.value)}
                      aria-pressed={activeAvailabilities.includes(opt.value)}
                      className={`min-h-11 p-2.5 rounded-warm-control border text-xs font-bold transition-all text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring ${
                        activeAvailabilities.includes(opt.value)
                          ? 'bg-warm-fg text-warm-accent border-warm-fg'
                          : 'bg-warm-bg text-warm-fg border-warm-border/60'
                      }`}
                    >
                      {effectiveLocale === 'bn' ? opt.bn : opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile Brand Filter */}
              {availableBrands.length > 1 && (() => {
                const BRAND_PREVIEW_COUNT = 8;
                const trimmedBrandQuery = brandQuery.trim().toLowerCase();
                const matchingBrands = trimmedBrandQuery
                  ? availableBrands.filter((b) => b.toLowerCase().includes(trimmedBrandQuery))
                  : availableBrands;
                const visibleBrands = trimmedBrandQuery || showAllBrands
                  ? matchingBrands
                  : matchingBrands.slice(0, BRAND_PREVIEW_COUNT);
                return (
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-warm-muted">{dict.catalog.brands}</h4>
                    {availableBrands.length > BRAND_PREVIEW_COUNT && (
                      <input
                        type="search"
                        value={brandQuery}
                        onChange={(event) => setBrandQuery(event.target.value)}
                        placeholder={dict.catalog.searchBrands}
                        aria-label={dict.catalog.searchBrands}
                        className="h-11 w-full rounded-warm-control border border-warm-border bg-warm-bg px-3 text-xs font-semibold text-warm-fg outline-none placeholder:text-warm-muted focus:border-warm-accent focus:ring-2 focus:ring-warm-focus-ring/30"
                      />
                    )}
                    {visibleBrands.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {visibleBrands.map((b) => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => toggleBrandFilter(b)}
                            aria-pressed={activeBrands.includes(b)}
                            className={`min-h-11 px-3 py-2 rounded-warm-control border text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring ${
                              activeBrands.includes(b)
                                ? 'bg-warm-fg text-warm-accent border-warm-fg'
                                : 'bg-warm-bg text-warm-fg border-warm-border/60'
                            }`}
                          >
                            {b} ({brandCounts[b]})
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs font-semibold text-warm-muted">{dict.catalog.noBrandsMatch}</p>
                    )}
                    {!trimmedBrandQuery && matchingBrands.length > BRAND_PREVIEW_COUNT && (
                      <button
                        type="button"
                        onClick={() => setShowAllBrands((value) => !value)}
                        aria-expanded={showAllBrands}
                        className="min-h-11 w-full rounded-warm-control border border-warm-border bg-warm-bg px-3 text-xs font-extrabold text-warm-fg transition-colors hover:bg-warm-border/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                      >
                        {showAllBrands
                          ? dict.catalog.showFewerBrands
                          : dict.catalog.showAllBrands.replace('{count}', String(availableBrands.length))}
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Sheet Footer */}
            <div className="p-4 border-t border-warm-border/60 bg-warm-surface flex items-center gap-3">
              <button
                type="button"
                onClick={clearAllFilters}
                className="min-h-11 flex-1 rounded-warm-control border border-warm-border bg-warm-bg py-3 text-xs font-black uppercase tracking-wider text-warm-fg transition-colors hover:bg-warm-border/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                {dict.catalog.clearAll}
              </button>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                className="min-h-11 flex-1 rounded-warm-control bg-warm-accent py-3 text-xs font-black uppercase tracking-wider text-warm-accent-text shadow-warm-sm transition-colors hover:bg-warm-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                {dict.catalog.applyFilters.replace(
                  '{count}',
                  filtered.length.toLocaleString(effectiveLocale === 'bn' ? 'bn-BD' : 'en-US'),
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
