import { DealOfTheWeek } from './DealOfTheWeek';
import { HeritageSection } from './HeritageSection';
import { HomeTrustStrip } from './HomeTrustStrip';
import { PopularBrandsSection } from './PopularBrandsSection';
import { ProductGridSection } from './ProductGridSection';
import type { Product } from '../lib/types';
import { withLocale, type Locale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';

const SHELF_SIZE = 8;

export interface DeferredHomeShelvesProps {
  locale: Locale;
  pantryProducts: Product[];
  snacksProducts: Product[];
  personalCareProducts: Product[];
  weeklyDealProducts: Product[];
  discountedProductCount: number;
  weeklyPicks: Product[];
  weeklyEditionActive: boolean;
  weeklyEditionUnavailable: boolean;
}

/** Below-the-fold homepage shelves rendered into the initial HTML. */
export function DeferredHomeShelves({
  locale,
  pantryProducts,
  snacksProducts,
  personalCareProducts,
  weeklyDealProducts,
  discountedProductCount,
  weeklyPicks,
  weeklyEditionActive,
  weeklyEditionUnavailable,
}: DeferredHomeShelvesProps) {
  const dict = getDictionary(locale);

  return (
    <>
      <ProductGridSection
        id="daily-essentials"
        title={dict.reels.pantryTitle}
        subtitle={dict.reels.pantrySubtitle}
        products={pantryProducts.slice(0, SHELF_SIZE)}
        ctaHref={withLocale('/category/cooking-essentials', locale)}
        ctaLabel={dict.reels.seeAllPantry}
        locale={locale}
        priorityCount={0}
      />
      <DealOfTheWeek
        products={weeklyDealProducts}
        discountedProductCount={discountedProductCount}
        weeklyPicks={weeklyPicks}
        weeklyEditionActive={weeklyEditionActive}
        weeklyEditionUnavailable={weeklyEditionUnavailable}
        locale={locale}
      />
      <ProductGridSection
        id="snacks-drinks"
        title={dict.reels.snacksTitle}
        subtitle={dict.reels.snacksSubtitle}
        products={snacksProducts.slice(0, SHELF_SIZE)}
        ctaHref={withLocale('/category/snacks', locale)}
        ctaLabel={dict.reels.seeAllSnacks}
        locale={locale}
        priorityCount={0}
      />
      <ProductGridSection
        id="home-personal-care"
        title={dict.reels.careTitle}
        subtitle={dict.reels.careSubtitle}
        products={personalCareProducts.slice(0, SHELF_SIZE)}
        ctaHref={withLocale('/category/personal-care', locale)}
        ctaLabel={dict.reels.seeAllCare}
        locale={locale}
        priorityCount={0}
      />
      <PopularBrandsSection locale={locale} />
      <HomeTrustStrip locale={locale} />
      <HeritageSection locale={locale} />
    </>
  );
}
