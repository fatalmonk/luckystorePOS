import { HomeTeaBanner } from './HomePromoBanners';
import { selectBundles } from '../lib/bundles';
import { QuickBundles } from './QuickBundles';
import { HomeConsentSlot } from './HomeConsentSlot';
import { HomeDeliveryFaq } from './DeliveryFacts';
import Link from 'next/link';
import { Header } from './updated/Header';
import { Footer } from './updated/Footer';
import { CampaignGrid } from './CampaignGrid';
import { HeroDiscoveryRail } from './ui/HeroFloatingCard';
import { BottomNav } from './BottomNav';
import { CartStorageNotice } from './CartStorageNotice';
import { ProductGridSection } from './ProductGridSection';
import type { Product, Category } from '../lib/types';
import { withLocale, type Locale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
import { DeferredHomeShelves, type DeferredHomeShelvesProps } from './DeferredHomeShelves';
import { HomeCategoryShortcuts } from './HomeCategoryShortcuts';
import { InstallPromptBootstrap } from './InstallPromptBootstrap';
import { getDealOfTheWeekProducts, getDiscountBadgePercentage, WEEKLY_DEALS_LIMIT } from '../lib/deals';

const HOME_SHELF_SIZE = 8;

export interface CategoryItem {
  id: string;
  slug: Category;
  name: string;
  emoji: string;
}

export interface HomeShellProps {
  inStock: Product[];
  weeklyPicks?: Product[];
  weeklyEditionActive?: boolean;
  weeklyEditionUnavailable?: boolean;
  categories?: CategoryItem[];
  dealsProducts: Product[];
  morningProducts: Product[];
  pantryProducts: Product[];
  featuredProducts: Product[];
  campaignProducts: Product[];
  freshProducts?: Product[];
  personalCareProducts?: Product[];
  nestleProducts?: Product[];
  snacksProducts?: Product[];
  locale?: Locale;
}

export function HomeShell({
  inStock,
  weeklyPicks = [],
  weeklyEditionActive = false,
  weeklyEditionUnavailable = false,
  pantryProducts,
  featuredProducts,
  campaignProducts,
  personalCareProducts = [],
  snacksProducts = [],
  locale = 'en',
}: HomeShellProps) {
  const dict = getDictionary(locale);
  if (inStock.length === 0) {
    return (
      <>
        <Header locale={locale} />
        <main id="main-content" className="flex-1 overflow-x-clip pb-[var(--mobile-dock-footprint)] md:pb-0">
          <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 sm:py-20">
            <h1 className="text-balance text-2xl font-black">{dict.emptyState.title}</h1>
            <p className="mt-2 text-sm text-warm-muted">{dict.emptyState.message}</p>
            <Link
              href={withLocale('/category', locale)}
              className="mt-6 inline-flex min-h-11 items-center rounded-full bg-warm-accent px-5 py-2 text-sm font-extrabold text-warm-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            >
              {dict.emptyState.browse}
            </Link>
          </div>
        </main>
        <Footer locale={locale} />
        <BottomNav locale={locale} />
        <InstallPromptBootstrap locale={locale} />
      </>
    );
  }

  const bundles = selectBundles(inStock);
  const discountedProductCount = Math.min(
    WEEKLY_DEALS_LIMIT,
    inStock.filter((product) => getDiscountBadgePercentage(product) !== null).length,
  );
  // The rail renders one lead plus eight supporting cards. Weekly campaign
  // picks stay on weeklyPicks and are not replaced by this discount ranking.
  const visibleDeals = weeklyEditionActive ? null : getDealOfTheWeekProducts(inStock, 8);
  const deferredShelves: DeferredHomeShelvesProps = {
    locale,
    pantryProducts,
    snacksProducts,
    personalCareProducts,
    weeklyDealProducts: visibleDeals ? [visibleDeals.leadProduct, ...visibleDeals.supportingProducts] : [],
    discountedProductCount,
    weeklyPicks,
    weeklyEditionActive,
    weeklyEditionUnavailable,
  };

  return (
    <>
      <Header locale={locale} />
      <CartStorageNotice />
      <main id="main-content" className="flex-1 overflow-x-clip pb-[var(--mobile-dock-footprint)] md:pb-0">
        <div className="mx-auto max-w-7xl px-4 pb-4 pt-2 sm:px-6 sm:pb-8 sm:pt-4 lg:pb-10">
          <div className="flex flex-col gap-4 sm:gap-5">
            <CampaignGrid locale={locale} />

            <HomeConsentSlot />


            {bundles.length > 0 ? <QuickBundles bundles={bundles} locale={locale} /> : <HomeTeaBanner locale={locale} />}
            <HomeCategoryShortcuts locale={locale} />
            <nav aria-label={dict.popularBazaar.label} className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-semibold text-warm-muted scrollbar-hide">
              <span className="shrink-0 font-bold text-warm-fg">{dict.popularBazaar.label}</span>
              <Link
                href={withLocale('/category/rice-and-grain', locale)}
                prefetch={false}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-warm-border bg-warm-surface px-4 py-2 text-warm-fg transition-[background-color,border-color,color,transform] hover:border-warm-accent hover:bg-warm-accent hover:text-warm-accent-text motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                {dict.popularBazaar.rice}
              </Link>
              <Link
                href={withLocale('/category/oil-and-ghee', locale)}
                prefetch={false}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-warm-border bg-warm-surface px-4 py-2 text-warm-fg transition-[background-color,border-color,color,transform] hover:border-warm-accent hover:bg-warm-accent hover:text-warm-accent-text motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                {dict.popularBazaar.oil}
              </Link>
              <Link
                href={withLocale('/category/cooking-essentials', locale)}
                prefetch={false}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-warm-border bg-warm-surface px-4 py-2 text-warm-fg transition-[background-color,border-color,color,transform] hover:border-warm-accent hover:bg-warm-accent hover:text-warm-accent-text motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                {dict.popularBazaar.cooking}
              </Link>
              <Link
                href={withLocale('/category/tea-and-coffee', locale)}
                prefetch={false}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-warm-border bg-warm-surface px-4 py-2 text-warm-fg transition-[background-color,border-color,color,transform] hover:border-warm-accent hover:bg-warm-accent hover:text-warm-accent-text motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                {dict.popularBazaar.tea}
              </Link>
              <Link
                href={withLocale('/fortune-cookies-near-me', locale)}
                prefetch={false}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-warm-border bg-warm-surface px-4 py-2 text-warm-fg transition-[background-color,border-color,color,transform] hover:border-warm-accent hover:bg-warm-accent hover:text-warm-accent-text motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                {dict.popularBazaar.fortuneCookies}
              </Link>
            </nav>

            <HeroDiscoveryRail products={campaignProducts} locale={locale} hideInlineSearch />

            <ProductGridSection
              id="popular-right-now"
              title={dict.reels.popularTitle}
              subtitle={dict.reels.popularSubtitle}
              products={featuredProducts.slice(0, HOME_SHELF_SIZE)}
              ctaHref={withLocale('/category', locale)}
              ctaLabel={dict.reels.seeAllPopular}
              locale={locale}
            />
            <DeferredHomeShelves {...deferredShelves} />

            <HomeDeliveryFaq locale={locale} />
          </div>
        </div>
      </main>
      <Footer locale={locale} />
      <BottomNav locale={locale} />
      <InstallPromptBootstrap locale={locale} />
    </>
  );
}
