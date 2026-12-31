import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Header } from './updated/Header';
import { Footer } from './updated/Footer';
import { BottomNav } from './BottomNav';
import { CatalogLayout } from './CatalogLayout';
import { Breadcrumbs } from './ui/Breadcrumbs';
import { JsonLd } from './seo/JsonLd';
import { toProductSlug } from '../lib/products/slugify';
import { getProductGalleryImages } from '../lib/products/productGalleryRegistry';
import type { Locale } from '../lib/i18n/config';
import { withLocale } from '../lib/i18n/config';
import type { BrandDefinition } from '../lib/brandsData';
import type { Product, Category } from '../lib/types';

const BASE_URL = 'https://www.luckystore1947.com';

const RADHUNI_SPICE_NAMES: Record<string, string> = {
  Holud: 'Turmeric',
  Morich: 'Chili',
  Jira: 'Cumin',
  Dhoniya: 'Coriander',
  'Gorom Masala': 'Garam masala',
};

function RadhuniSpicePriceGuide({ products }: { products: Product[] }) {
  const rows = products.flatMap((product) => {
    const catalogName = (product as Product & { originalName?: string }).originalName || product.name;
    const match = /^Radhuni (Holud|Morich|Jira|Dhoniya|Gorom Masala)(?: Gura)? (\d+)\s*(?:g|gm)$/i.exec(catalogName);
    if (!match || !Number.isFinite(product.price) || product.price <= 0) return [];
    const spice = Object.keys(RADHUNI_SPICE_NAMES).find((name) => name.toLowerCase() === match[1].toLowerCase());
    if (!spice) return [];
    return [{ product, catalogName, spice, grams: Number(match[2]) }];
  }).sort((a, b) => Object.keys(RADHUNI_SPICE_NAMES).indexOf(a.spice) - Object.keys(RADHUNI_SPICE_NAMES).indexOf(b.spice) || a.grams - b.grams);

  if (rows.length === 0) return null;

  return (
    <section aria-labelledby="radhuni-price-guide" className="rounded-3xl border border-warm-border bg-warm-surface p-5 sm:p-8">
      <h2 id="radhuni-price-guide" className="text-2xl font-black text-warm-fg">Radhuni spice powder prices by pack size</h2>
      <p className="mt-2 text-sm text-warm-muted">Compare the current Lucky Store catalog prices for turmeric (holud), chili (morich), cumin (jira), coriander (dhoniya), and garam masala (gorom masala). Select a pack to check its availability before ordering.</p>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-warm-border"><th scope="col" className="py-2 pr-4">Spice</th><th scope="col" className="py-2 pr-4">Pack</th><th scope="col" className="py-2">Catalog price</th></tr></thead>
          <tbody>
            {rows.map(({ product, catalogName, spice, grams }) => (
              <tr key={product.id} className="border-b border-warm-border last:border-0">
                <th scope="row" className="py-3 pr-4 font-medium"><Link href={`/product/${toProductSlug(catalogName, product.id)}`} className="text-warm-accent underline">{RADHUNI_SPICE_NAMES[spice]} ({spice})</Link></th>
                <td className="py-3 pr-4">{grams} g</td>
                <td className="py-3">৳{product.price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface BrandShellProps {
  brand: BrandDefinition;
  products: Product[];
  categories: { id: string; slug: Category; name: string; emoji: string }[];
  locale?: Locale;
  searchParams?: Record<string, string | string[] | undefined>;
}

export function BrandShell({
  brand,
  products,
  categories,
  locale = 'en',
  searchParams = {},
}: BrandShellProps) {
  const isBn = locale === 'bn';
  const displayName = isBn ? brand.bengaliName : brand.name;
  const displayBadge = isBn ? brand.badgeBn : brand.badgeEn;
  const displaySummary = isBn ? brand.summaryBn : brand.summaryEn;

  const brandSchema = {
    '@context': 'https://schema.org',
    '@type': 'Brand',
    name: brand.name,
    alternateName: brand.bengaliName,
    url: `${BASE_URL}${withLocale(`/brand/${brand.slug}`, locale)}`,
    description: isBn ? brand.descBn : brand.descEn,
    ...(brand.sameAs && brand.sameAs.length > 0 ? { sameAs: [...brand.sameAs] } : {}),
  };

  const hasActiveFilters = Boolean(
    searchParams?.price ||
    searchParams?.availability ||
    searchParams?.category ||
    searchParams?.brand ||
    searchParams?.sort
  );

  const itemListSchema = !hasActiveFilters && products.length > 0
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: displayName,
        description: isBn ? brand.descBn : brand.descEn,
        numberOfItems: products.length,
        itemListElement: products.slice(0, 30).map((p, index) => {
          const productSlug = toProductSlug((p as any).originalName || p.name, p.id);
          const productUrl = `${BASE_URL}${withLocale(`/product/${productSlug}`, locale)}`;
          const galleryImage = getProductGalleryImages(p.id)?.[0]?.url;
          const image = galleryImage || p.image_url;
          return {
            '@type': 'ListItem',
            position: index + 1,
            item: {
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
            },
          };
        }),
      }
    : null;

  return (
    <>
      <JsonLd data={brandSchema} />
      {itemListSchema && <JsonLd data={itemListSchema} />}
      <Header />

      <main className="flex-1 overflow-x-clip pb-16">
        <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
          <div className="space-y-4">
            <Breadcrumbs
              homeHref={withLocale('/', locale)}
              homeLabel={isBn ? 'হোম' : 'Home'}
              items={[
                { label: isBn ? 'ব্র্যান্ডসমূহ' : 'Brands', href: withLocale('/brand', locale) },
                { label: displayName, href: withLocale(`/brand/${brand.slug}`, locale) },
              ]}
            />

            {/* Brand Header Banner */}
            <div className="relative overflow-hidden rounded-3xl border border-warm-border bg-gradient-to-br from-warm-surface via-warm-bg to-warm-surface p-6 sm:p-10 shadow-warm-sm">
              <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div className="max-w-3xl space-y-3">
                  <div className="inline-flex items-center gap-2 rounded-full border border-warm-border bg-warm-bg px-3.5 py-1 text-xs font-black uppercase tracking-wider text-warm-fg">
                    <span className="inline-block h-2 w-2 rounded-full bg-warm-accent" aria-hidden="true" />
                    {displayBadge}
                  </div>
                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-warm-fg">
                    {displayName}
                  </h1>
                  <p className="text-base sm:text-lg leading-relaxed text-warm-muted">
                    {displaySummary}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-bold text-warm-muted">
                    <span className="flex items-center gap-1.5">
                      <span className="text-warm-accent font-black">✓</span> {isBn ? '১০০% আসল ব্র্যান্ড পণ্য' : '100% Genuine Guarantee'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-warm-accent font-black">✓</span> {isBn ? 'ডোরস্টেপ পরিদর্শন সুবিধা' : 'Doorstep Inspection'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-warm-accent font-black">✓</span> {isBn ? 'চকবাজার ১ কিমি ডেলিভারি' : '1 km Chawkbazar Hub'}
                    </span>
                  </div>
                </div>
                {brand.logoUrl && (
                  <div className="relative h-20 w-36 sm:h-24 sm:w-44 shrink-0 overflow-hidden rounded-2xl border border-warm-border bg-warm-surface p-3 shadow-warm-sm flex items-center justify-center">
                    <Image
                      src={brand.logoUrl}
                      alt={`${displayName} logo`}
                      width={brand.logoWidth ?? 160}
                      height={brand.logoHeight ?? 56}
                      sizes="(max-width: 640px) 144px, 176px"
                      className="h-full w-full object-contain p-2"
                      priority
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {!isBn && brand.slug === 'radhuni' && <RadhuniSpicePriceGuide products={products} />}

          {/* Product Catalog */}
          <CatalogLayout
            products={products}
            categorySlug="all"
            categories={categories}
            theme=""
            sort="best"
            searchParams={searchParams}
            locale={locale}
            headingLevel="h2"
            brandName={displayName}
            brandSlug={brand.slug}
          />
        </div>
        <Footer locale={locale} />
      </main>
      <BottomNav locale={locale} />
    </>
  );
}
