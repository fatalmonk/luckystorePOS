import Link from 'next/link';
import React, { Suspense } from 'react';
import { Header } from '../../components/updated/Header';
import { Footer } from '../../components/updated/Footer';
import { BottomNav } from '../../components/BottomNav';
import { CatalogLayout } from '../../components/CatalogLayout';
import { CategoryGrid } from '../../components/CategoryGrid';
import { CategoryGridSkeleton } from '../../components/CategoryGridSkeleton';
import { CategoryHero } from '../../components/CategoryHero';
import type { Product, Category, CategoryGroup } from '../../lib/types';
import { responsiveHeroBanner } from '../../lib/imageUrl';
import { getCategoryIcon } from '../../components/icons/CategoryIcons';
import type { Locale } from '../../lib/i18n/config';
import { withLocale } from '../../lib/i18n/config';
import { BENGALI_CATEGORY_NAMES } from '../../lib/products/getHomePageData';
import { Breadcrumbs } from '../../components/ui/Breadcrumbs';
import { JsonLd } from '../../components/seo/JsonLd';
import { toProductSlug } from '../../lib/products/slugify';
import { ICE_CREAM_PAGE_SIZE, iceCreamPageHref } from '../../lib/iceCreamPagination';
import { getProductGalleryImages } from '../../lib/products/productGalleryRegistry';

const BASE_URL = 'https://www.luckystore1947.com';

interface CategoryShellProps {
  categorySlug: string;
  currentCat: Category | 'all';
  group?: CategoryGroup;
  parentGroup?: CategoryGroup;
  categories: { id: string; slug: Category; name: string; emoji: string }[];
  products: Product[];
  productCount?: number;
  pagination?: { page: number; hasMore: boolean };
  compactMobile?: boolean;
  categoryBrandCounts?: Record<string, number>;
  theme: string;
  sort: string;
  searchParams: Record<string, string | string[] | undefined>;
  locale?: Locale;
}

const BANNER_MAP: Record<string, { title: string; subtitle: string; badge: string; bgImage: any; seoIntro?: string }> = {
  'ice-cream': {
    title: 'Ice Cream & Frozen Delights',
    subtitle: 'Browse ice cream tubs, cones and popsicles. Check prices, stock and delivery options before ordering.',
    badge: 'Chilled & Sweet',
    bgImage: {
      src: 'https://d8j0ntlcm91z4.cloudfront.net/user_3Gwb4iP8GDvmU8H4nM9F0pnnsAH/hf_20261220_094734_bca4098e-3742-4b98-a803-2efb4fdf548b.png',
      srcSet: 'https://d8j0ntlcm91z4.cloudfront.net/user_3Gwb4iP8GDvmU8H4nM9F0pnnsAH/hf_20261220_094734_bca4098e-3742-4b98-a803-2efb4fdf548b.png 1200w',
      sizes: '(max-width: 768px) 100vw, 1200px',
      alt: 'Ice Cream & Frozen Delights',
    },
    seoIntro: 'Shop ice cream online in Chattogram. Browse tubs, cones and popsicles, check current prices and availability, and review local delivery coverage before ordering.',
  },
  'cold-beverages': {
    title: 'Cold Beverages & Drinks',
    subtitle: 'Chilled sparklers, fresh juices, sodas, and energy drinks delivered ice-cold.',
    badge: 'Chilled & Refreshing',
    bgImage: responsiveHeroBanner('promo_beverages', 'Cold Beverages'),
  },
  'beverages': {
    title: 'Cold Beverages & Drinks',
    subtitle: 'Chilled sparklers, fresh juices, sodas, and energy drinks delivered ice-cold.',
    badge: 'Chilled & Refreshing',
    bgImage: responsiveHeroBanner('promo_beverages', 'Cold Beverages'),
  },
  'snacks': {
    title: 'Snacks & Munchies',
    subtitle: 'Bite-sized happiness, from sweet biscuits to savory local crisps.',
    badge: 'Crispy & Sweet',
    bgImage: responsiveHeroBanner('promo_snacks', 'Snacks'),
  },
  'biscuits-and-cookies': {
    title: 'Biscuits & Cookies',
    subtitle: 'Crunchy, sweet, and savory treats perfect for your tea time.',
    badge: 'Tea Time Treats',
    bgImage: responsiveHeroBanner('promo_biscuits', 'Biscuits & Cookies'),
  },
  'rice-and-grain': {
    title: 'Miniket Rice & Daily Grains',
    subtitle: 'Miniket, Chinigura, and Nazirshail rice for everyday cooking at displayed bazaar rates.',
    badge: 'Daily Rice & Grains',
    bgImage: responsiveHeroBanner('promo_cooking', 'Rice & Grains'),
  },
  'oil-and-ghee': {
    title: 'Soybean Oil, Mustard Oil & Ghee',
    subtitle: 'Soybean oil, mustard oil, and ghee from familiar household brands delivered to your door.',
    badge: 'Edible Oils & Ghee',
    bgImage: responsiveHeroBanner('promo_cooking', 'Oil & Ghee'),
  },
  'cooking-essentials': {
    title: 'Daily Bazaar & Pantry Staples',
    subtitle: 'Everyday cooking essentials: lentils, flour, spices, salt, and sugar at displayed bazaar prices.',
    badge: 'Kitchen Staples',
    bgImage: responsiveHeroBanner('promo_cooking', 'Cooking Essentials'),
  },
  'personal-care': {
    title: 'Personal Care & Hygiene',
    subtitle: 'Gentle soaps, premium hair care, skincare, and daily grooming essentials.',
    badge: 'Hygiene & Care',
    bgImage: responsiveHeroBanner('promo_personal', 'Personal care'),
  },
  'tea-and-coffee': {
    title: 'Tea & Coffee Blends',
    subtitle: 'Packaged tea and coffee from familiar brands available for local delivery in Chittagong.',
    badge: 'Morning Brew',
    bgImage: responsiveHeroBanner('promo_tea_coffee', 'Tea & Coffee'),
  },
};

export function CategoryShell({
  categorySlug,
  group,
  parentGroup,
  categories,
  products,
  productCount,
  pagination,
  compactMobile = false,
  categoryBrandCounts,
  theme,
  sort,
  searchParams,
  locale = 'en',
}: CategoryShellProps) {
  const isBn = locale === 'bn';
  const isAllProducts = categorySlug === 'all';
  const catObj = categories.find((c) => c.slug === categorySlug);
  const rawPrettyName =
    catObj?.name ||
    categorySlug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const prettyName = isBn
    ? (BENGALI_CATEGORY_NAMES[categorySlug] || (group?.slug && BENGALI_CATEGORY_NAMES[group.slug]) || rawPrettyName)
    : rawPrettyName;

  const defaultBanner = {
    title: prettyName,
    subtitle: isBn
      ? `আপনার ঘরে পৌঁছে দেওয়া হচ্ছে সেরা মানের ${prettyName} পণ্য।`
      : `Explore top quality ${prettyName.toLowerCase()} products delivered directly to your home.`,
    badge: isBn ? 'লাকি চয়েস' : 'Lucky Choice',
    bgImage: responsiveHeroBanner('hero_grocery_banner', prettyName),
  };

  const bannerConfig = BANNER_MAP[categorySlug] || (group?.slug && BANNER_MAP[group.slug]) || defaultBanner;
  const categoryHeading = !isBn && categorySlug === 'ice-cream' ? 'Ice Cream in Chittagong' : prettyName;
  const showFortuneCookiesIntentLink = categorySlug === 'biscuits-and-cookies';

  const hasActiveFilters = Boolean(
    searchParams?.price ||
    searchParams?.availability ||
    searchParams?.brand ||
    searchParams?.theme ||
    searchParams?.q ||
    searchParams?.search ||
    searchParams?.sort
  );

  const itemListSchema = !isAllProducts && !hasActiveFilters && products.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: isBn ? prettyName : bannerConfig.title,
        description: isBn ? `সেরা মানের ${prettyName} পণ্য এখন অনলাইনে।` : bannerConfig.subtitle,
        numberOfItems: products.length,
        itemListElement: products.slice(0, 30).map((p, index) => {
          const productSlug = toProductSlug((p as any).originalName || p.name, p.id);
          const productUrl = `${BASE_URL}${withLocale(`/product/${productSlug}`, locale)}`;
          const galleryImage = getProductGalleryImages(p.id)?.[0]?.url;
          const image = galleryImage || p.image_url;
          return {
            '@type': 'ListItem',
            position: (pagination ? (pagination.page - 1) * ICE_CREAM_PAGE_SIZE : 0) + index + 1,
            ...(pagination ? { name: p.name, url: productUrl } : { item: {
              '@type': 'Product',
              name: p.name,
              url: productUrl,
              ...(image ? { image } : {}),
              offers: {
                '@type': 'Offer',
                price: p.price,
                priceCurrency: 'BDT',
                availability: (p.stock ?? 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
              },
            } }),
          };
        }),
      }
    : null;

  return (
    <>
      {itemListSchema && <JsonLd data={itemListSchema} />}
      <Header hideOnMobile={!isAllProducts} />
      <main className={`flex-1 overflow-x-clip pb-16 ${isAllProducts ? 'pt-2 sm:pt-4' : ''}`}>
        {isAllProducts && !searchParams.q && !searchParams.theme && !searchParams.search ? (
          <Suspense fallback={<CategoryGridSkeleton />}>
            <CategoryGrid searchParams={searchParams} locale={locale} />
          </Suspense>
        ) : (
          <div className={`${isAllProducts ? 'p-2 sm:p-4' : 'p-0 md:p-4'} space-y-5 sm:space-y-5 max-w-7xl mx-auto`}>
            <div className={isAllProducts ? 'space-y-4' : 'md:space-y-4'}>
              {!isAllProducts && (
                <div>
                  <Breadcrumbs
                    homeHref={withLocale('/', locale)}
                    homeLabel={isBn ? 'হোম' : 'Home'}
                    items={[
                      { label: isBn ? 'ক্যাটাগরি' : 'Categories', href: withLocale('/category', locale) },
                      ...(parentGroup && !group
                        ? [{
                            label: isBn ? (BENGALI_CATEGORY_NAMES[parentGroup.slug] || parentGroup.label) : parentGroup.label,
                            href: withLocale(`/category/${parentGroup.slug}`, locale),
                          }]
                        : []),
                      { label: prettyName, href: withLocale(`/category/${categorySlug}`, locale) },
                    ]}
                  />
                </div>
              )}
              <div className="space-y-4">
                <CategoryHero
                  name={categoryHeading}
                  locale={locale}
                  compactMobile={compactMobile}
                  description={isBn ? `সেরা মানের ${prettyName} পণ্য এখন অনলাইনে।` : bannerConfig.subtitle}
                  imageUrl={bannerConfig.bgImage.src}
                  imageSrcSet={bannerConfig.bgImage.srcSet}
                  imageSizes={bannerConfig.bgImage.sizes}
                  imageSources={bannerConfig.bgImage.sources}
                  icon={getCategoryIcon(group?.slug || categorySlug, 28)}
                  productCount={productCount}
                />
                {!isBn && bannerConfig.seoIntro && (
                  <p className="max-w-4xl text-sm leading-6 text-warm-muted sm:text-base">
                    {bannerConfig.seoIntro}
                  </p>
                )}
                {showFortuneCookiesIntentLink && (
                  <section className="rounded-warm-card border border-warm-border bg-warm-surface p-3 shadow-warm-sm sm:p-4">
                    <div className="flex items-center justify-between gap-2 sm:gap-4">
                      <h2 className="text-sm font-black text-warm-fg sm:text-base">
                        {isBn ? 'ফরচুন কুকিজ খুঁজছেন?' : 'Looking for Fortune Cookies?'}
                      </h2>
                      <Link
                        href="/fortune-cookies-near-me"
                        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-warm-border bg-warm-bg px-3 text-xs font-black text-warm-fg transition-colors hover:border-warm-accent hover:bg-warm-accent hover:text-warm-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent sm:px-4 sm:text-sm"
                      >
                        {isBn ? 'পেজটি দেখুন' : 'Check Fortune Cookies'}
                      </Link>
                    </div>
                    <p className="mt-1 text-xs leading-4 text-warm-muted sm:text-sm sm:leading-6">
                      {isBn
                        ? 'লাইভ বিস্কুট ও কুকিজ দেখুন, অথবা আজকের ফরচুন কুকিজ পাওয়া যাবে কি না জানতে আমাদের মেসেজ করুন।'
                        : 'We are tracking local demand. Check the live biscuits catalog or ask the store team about today’s availability.'}
                    </p>
                  </section>
                )}
              </div>
            </div>

            <CatalogLayout
              products={products}
              categorySlug={categorySlug}
              group={group}
              parentGroup={parentGroup}
              categories={categories}
              theme={theme}
              sort={sort}
              searchParams={searchParams}
              serverPaginated={Boolean(pagination)}
              categoryBrandCounts={categoryBrandCounts}
              locale={locale}
              hideBreadcrumb={!isAllProducts}
            />
            {pagination && (pagination.page > 1 || pagination.hasMore) && (
              <nav aria-label={isBn ? 'পণ্যের পৃষ্ঠা' : 'Product pages'} className="mx-auto grid w-full max-w-lg grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 py-4 sm:gap-4 sm:px-0">
                {pagination.page > 1 ? (
                  <Link
                    className="inline-flex min-h-11 min-w-0 items-center justify-center rounded-full border border-warm-border/80 bg-warm-surface px-3 py-2 text-center text-sm font-semibold text-warm-fg shadow-[0_1px_1px_rgba(0,0,0,0.04),0_3px_8px_rgba(0,0,0,0.09),0_0_0_1px_rgba(0,0,0,0.025)] transition-[background-color,border-color,box-shadow,transform] duration-150 hover:border-warm-accent hover:bg-warm-accent/15 hover:shadow-[0_2px_3px_rgba(0,0,0,0.06),0_6px_14px_rgba(0,0,0,0.12),0_0_0_1px_rgba(240,196,68,0.2)] motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent focus-visible:ring-offset-2 sm:px-5"
                    href={iceCreamPageHref(withLocale('/category/ice-cream', locale), pagination.page - 1)}
                    rel="prev"
                    aria-label={isBn ? 'আগের পৃষ্ঠা' : 'Previous page'}
                  >
                    {isBn ? 'আগের পৃষ্ঠা' : 'Previous'}
                  </Link>
                ) : <span aria-hidden="true" />}
                <span className="whitespace-nowrap text-center text-sm font-semibold tabular-nums text-warm-fg" aria-current="page">
                  {isBn ? 'পৃষ্ঠা' : 'Page'} {pagination.page.toLocaleString(isBn ? 'bn-BD' : 'en-US')}
                </span>
                {pagination.hasMore ? (
                  <Link
                    className="inline-flex min-h-11 min-w-0 items-center justify-center rounded-full border border-warm-border/80 bg-warm-surface px-3 py-2 text-center text-sm font-semibold text-warm-fg shadow-[0_1px_1px_rgba(0,0,0,0.04),0_3px_8px_rgba(0,0,0,0.09),0_0_0_1px_rgba(0,0,0,0.025)] transition-[background-color,border-color,box-shadow,transform] duration-150 hover:border-warm-accent hover:bg-warm-accent/15 hover:shadow-[0_2px_3px_rgba(0,0,0,0.06),0_6px_14px_rgba(0,0,0,0.12),0_0_0_1px_rgba(240,196,68,0.2)] motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent focus-visible:ring-offset-2 sm:px-5"
                    href={iceCreamPageHref(withLocale('/category/ice-cream', locale), pagination.page + 1)}
                    rel="next"
                    aria-label={isBn ? 'পরের পৃষ্ঠা' : 'Next page'}
                  >
                    {isBn ? 'পরের পৃষ্ঠা' : 'Next'}
                  </Link>
                ) : <span aria-hidden="true" />}
              </nav>
            )}
          </div>
        )}
        <div className="mx-auto mt-8 w-full max-w-7xl px-4 pb-4">
          <Link
            href={withLocale('/delivery', locale)}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-warm-fg underline decoration-warm-accent underline-offset-4 hover:text-warm-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent"
          >
            {isBn ? 'চট্টগ্রামে ডেলিভারি এলাকা, সময় ও চার্জ জানুন' : 'See delivery coverage, hours, and fees in Chattogram'}
          </Link>
        </div>
        <Footer locale={locale} />
      </main>
      <BottomNav locale={locale} />
    </>
  );
}
