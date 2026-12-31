'use client';

import Link from 'next/link';
import { toProductSlug } from '../../../lib/products/slugify';
import { withLocale, type Locale } from '../../../lib/i18n/config';
import { getCanonicalCategorySlug, normalizeCategorySlug } from '../../../lib/types';
import React, { useEffect } from 'react';
import { Header } from '../../../components/updated/Header';
import { BottomNav } from '../../../components/BottomNav';
import { useToast } from '../../../components/Toast';
import { useCartContext } from '../../../components/CartProvider';
import { LiquidButton } from '../../../components/animate-ui/buttons/liquid';
import { QtyNumber } from '../../../components/ui/QtyNumber';
import { Breadcrumbs } from '../../../components/ui/Breadcrumbs';
import { FaqJsonLd } from '../../../components/seo/FaqJsonLd';
import { useRecentlyViewed } from '../../../hooks/useRecentlyViewed';
import { formatBdt } from '../../../lib/formatPrice';
import type { Product, ProductEnrichment } from '../../../lib/products';
import { TrustStrip } from '../../../components/product/TrustStrip';
import { ProductCarousel } from '../../../components/product/ProductCarousel';
import { ProductImageGallery } from '../../../components/product/ProductImageGallery';
import { trackViewItem } from '../../../lib/analytics';
import { getBrandHref } from '../../../lib/brandsData';
import { getDictionary } from '../../../lib/i18n/dictionaries';
import { getDisplayProductUnit } from '../../../lib/products/displayProductUnit';
import { buildProductImageAlt } from '../../../lib/seo/productImageAlt';
import type { LocalizedProductDetails, PublishedItemTranslation } from '../../../lib/products/productTranslations';

interface ProductClientProps {
  product: Product;
  crossSell: Product[];
  radhuniPackVariants?: Product[];
  locale?: Locale;
  productUrlName?: string;
  productCanonicalUrl?: string;
  enrichment?: ProductEnrichment;
  galleryImages?: ProductEnrichment['galleryImages'];
  localizedProduct?: Pick<PublishedItemTranslation, 'name' | 'description' | 'origin'>;
  localizedDetails?: LocalizedProductDetails;
}

export function getCategoryBreadcrumbHref(category: string, locale: Locale): string {
  const canonical = getCanonicalCategorySlug(category) || normalizeCategorySlug(category) || category;
  return withLocale(`/category/${canonical}`, locale);
}

function ProductContent({
  product,
  crossSell,
  radhuniPackVariants = [],
  locale = 'en',
  productUrlName,
  productCanonicalUrl,
  enrichment,
  galleryImages: providedGalleryImages,
  localizedProduct,
  localizedDetails,
}: ProductClientProps) {
  const { showToast } = useToast();
  const { cart, addToCart, updateQty } = useCartContext();
  const { addViewed } = useRecentlyViewed();

  // Record product view post-mount
  useEffect(() => {
    if (product?.id) {
      addViewed(product.id);
      trackViewItem(product);
    }
  }, [product, addViewed]);

  const qtyInCart = cart.find((c) => c.id === product.id)?.qty || 0;
  const isBn = locale === 'bn';
  const dict = getDictionary(locale);
  const displayEnrichment = isBn ? undefined : enrichment;
  const displayName = isBn ? localizedProduct?.name || '' : (displayEnrichment?.exactName || product.name);
  const displayFaqs = isBn ? localizedDetails?.faqs : displayEnrichment?.faqs;
  const displayHighlights = isBn ? localizedDetails?.highlights : displayEnrichment?.highlights;
  const displayUsageDirections = isBn ? localizedDetails?.usageDirections : displayEnrichment?.usageDirections;
  const displayStorageInstructions = isBn ? localizedDetails?.storageInstructions : displayEnrichment?.storageInstructions;

  const stockStatus = product.availabilityUnknown
    ? { text: isBn ? 'দাম পুরোনো হতে পারে · অর্ডার বন্ধ' : 'Snapshot: price may be outdated · ordering unavailable', color: 'text-warm-muted', bg: 'bg-warm-image-well', aria: isBn ? 'দাম পুরোনো হতে পারে · অর্ডার বন্ধ' : 'Snapshot: price may be outdated · ordering unavailable' }
    : product.stock <= 0
      ? { text: dict.productPage.outOfStock, color: 'text-warm-danger-text', bg: 'bg-warm-danger-bg', aria: dict.productPage.outOfStock }
      : product.stock <= 5
      ? { text: dict.productPage.onlyLeft.replace('{count}', product.stock.toLocaleString(isBn ? 'bn-BD' : 'en')), color: 'text-warm-warning', bg: 'bg-warm-warning-bg', aria: dict.productPage.onlyLeft.replace('{count}', product.stock.toLocaleString(isBn ? 'bn-BD' : 'en')) }
      : { text: dict.productPage.inStock, color: 'text-warm-success-text', bg: 'bg-warm-success-bg', aria: dict.productPage.inStock };

  const handleAdd = () => {
    if (product.availabilityUnknown) return;
    if (product.stock <= 0) {
      showToast(isBn ? 'দুঃখিত, পণ্যটির স্টক বর্তমানে শেষ' : 'Sorry, this item is out of stock');
      return;
    }
    addToCart(product);
    showToast(`${dict.productPage.addedToCart}: ${displayName}`);
  };

  const handleUpdateQty = (delta: number) => {
    if (qtyInCart + delta <= 0) {
      updateQty(product.id, -1);
    } else {
      updateQty(product.id, delta);
    }
  };

  const productUrl = withLocale(`/product/${toProductSlug(productUrlName ?? product.name, product.id)}`, locale);
  const reviewedDescription = isBn && localizedProduct?.description
    ? localizedProduct.description.trim()
    : undefined;
  const overviewText = isBn
    ? localizedProduct
      ? localizedDetails?.summary || reviewedDescription
      : undefined
    : displayEnrichment?.summary || product.description || `Order ${displayName} for local doorstep delivery in Chattogram.`;
  const additionalOverviewText = reviewedDescription && reviewedDescription !== overviewText
    ? reviewedDescription
    : undefined;
  const productBrand = isBn ? product.brand : displayEnrichment?.brand || product.brand;
  const displayOrigin = isBn ? localizedProduct?.origin : product.origin;
  const brandHref = getBrandHref(productBrand, locale);
  const galleryImages = providedGalleryImages !== undefined
    ? providedGalleryImages
    : displayEnrichment?.galleryImages !== undefined
      ? displayEnrichment.galleryImages
      : product.image_url
        ? [{
            url: product.image_url,
            alt: buildProductImageAlt({
              name: displayName,
              brand: productBrand,
              netQuantity: displayEnrichment?.netQuantity,
              locale: isBn ? 'bn' : 'en',
            }),
          }]
        : [];

  // Canonical identifiers and package units remain unchanged in both locales.
  const displayUnit = getDisplayProductUnit(isBn ? product.name : displayName, isBn ? product.unit : displayEnrichment?.netQuantity || product.unit);
  const genericUnit = /^(?:pc|pcs|piece|pieces)$/i.test(product.unit?.trim() || '');
  const reservedLocalizedLabels = new Set([
    'brand', 'ব্র্যান্ড',
    'store sku', 'sku', 'দোকানের sku',
    'net quantity', 'পরিমাণ',
    'origin', 'উৎপত্তি',
  ]);
  const specifications = isBn
    ? [
        ...(product.sku ? [{ label: 'Store SKU', value: product.sku }] : []),
        ...(productBrand ? [{ label: 'Brand', value: productBrand }] : []),
        ...(displayUnit ? [{ label: 'Net Quantity', value: displayUnit }] : []),
        ...(displayOrigin ? [{ label: 'উৎপত্তি', value: displayOrigin }] : []),
        ...(localizedDetails?.specifications || []).filter(
          (specification) => !reservedLocalizedLabels.has(specification.label.trim().toLocaleLowerCase()),
        ),
      ]
    : [
        ...(product.sku ? [{ label: 'Store SKU', value: product.sku }] : []),
        ...(displayEnrichment?.specifications || [
          ...(productBrand ? [{ label: 'Brand', value: productBrand }] : []),
          ...(product.category ? [{ label: 'Category', value: product.category }] : []),
          ...(displayUnit ? [{ label: 'Net Quantity', value: displayUnit }] : []),
          { label: 'Fulfillment', value: 'Direct from Lucky Store Chawkbazar' },
          { label: 'Inspection Guarantee', value: '100% doorstep inspection prior to payment' },
        ]).map((spec) =>
          spec.label.toLowerCase() === 'net quantity' && genericUnit && displayUnit
            ? { ...spec, value: displayUnit }
            : spec,
        ),
      ];

  return (
    <>
      {displayFaqs && displayFaqs.length > 0 && (
        <FaqJsonLd items={displayFaqs} />
      )}
      <Header locale={locale} />

      <main id="main-content" className="flex-1 pb-28 md:pb-12">
          <div className="mx-auto mt-1 min-h-full max-w-[var(--container-storefront)] rounded-t-warm-panel bg-warm-bg px-[var(--space-page-x)] md:mt-3">
          {/* Breadcrumb Navigation */}
          <div className="pt-2 md:pt-0">
      <Breadcrumbs
        homeHref={withLocale('/', locale)}
        homeLabel={locale === 'bn' ? 'হোম' : 'Home'}
        items={[
                {
                  label: product.availabilityUnknown
                    ? isBn ? 'সব পণ্য' : 'All products'
                    : isBn ? 'সব পণ্য' : product.category,
                  href: product.availabilityUnknown || isBn
                    ? withLocale('/category', locale)
                    : getCategoryBreadcrumbHref(product.category, locale),
                },
                { label: displayName, href: productUrl },
              ]}
            />
          </div>

          {/* Hero / Buying Panel */}
          <div className="grid gap-6 py-5 md:grid-cols-[minmax(0,1.05fr)_minmax(22rem,0.95fr)] md:items-start md:gap-8 lg:gap-10">
            <div className="mx-auto w-full max-w-[420px] md:sticky md:top-24 md:max-w-none">
              <ProductImageGallery
                images={galleryImages}
                productName={displayName}
                category={product.category}
                sizes="(max-width: 768px) 100vw, 50vw"
                locale={locale}
              />
            </div>

            <div className="rounded-warm-panel border border-warm-border bg-warm-bg p-4 shadow-warm-panel sm:p-6 lg:p-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-warm-fg mb-1">
                    {displayName}
                  </h1>
                  <p className="text-sm text-warm-muted">
                    {displayUnit}
                    {productBrand && (
                      <>
                        {' · '}
                        <Link
                          href={brandHref}
                          className="font-medium text-warm-muted underline decoration-warm-border underline-offset-2 transition-colors hover:text-warm-fg hover:decoration-warm-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring rounded-sm"
                        >
                          {productBrand}
                        </Link>
                      </>
                    )}
                  </p>
                </div>
                <div aria-live="polite" aria-atomic="true" className="shrink-0">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-warm-control text-xs font-bold ${stockStatus.bg} ${stockStatus.color}`}
                    aria-label={stockStatus.aria}
                  >
                    {stockStatus.text}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="font-mono text-4xl font-extrabold text-warm-fg">
                  {formatBdt(product.price)}
                </span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-base text-warm-muted line-through font-mono">
                    {formatBdt(product.originalPrice)}
                  </span>
                )}
              </div>

              {/* Action Area — Desktop & Inline */}
              <div className="mt-6">
                <TrustStrip className="mb-4" locale={locale} />
                {qtyInCart > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleUpdateQty(-1)}
                      className="store-press w-12 h-12 rounded-warm-control border-2 border-warm-accent bg-warm-image-well text-warm-fg flex items-center justify-center text-base font-bold hover:bg-warm-accent active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                      aria-label={isBn ? 'পরিমাণ কমান' : 'Decrease quantity'}
                    >
                      −
                    </button>
                    <QtyNumber
                      qty={qtyInCart}
                      className="font-bold text-sm min-w-[28px] text-center"
                      aria-label={isBn ? `কার্টে পরিমাণ ${qtyInCart}` : `Quantity ${qtyInCart} in cart`}
                    />
                    <button
                      onClick={() => handleUpdateQty(1)}
                      disabled={qtyInCart >= product.stock}
                      className="store-press w-12 h-12 rounded-warm-control border-2 border-warm-accent bg-warm-image-well text-warm-fg flex items-center justify-center text-base font-bold hover:bg-warm-accent active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring disabled:opacity-50"
                      aria-label={isBn ? 'পরিমাণ বাড়ান' : 'Increase quantity'}
                    >
                      +
                    </button>
                    <span className="ml-2 text-sm font-semibold text-warm-muted">
                      {formatBdt(product.price * qtyInCart)} {isBn ? 'মোট' : 'total'}
                    </span>
                  </div>
                ) : product.availabilityUnknown ? (
                  <button
                    type="button"
                    disabled
                    className="h-12 flex-1 cursor-not-allowed rounded-warm-control border border-warm-border bg-warm-bg px-5 text-sm font-bold text-warm-muted"
                    aria-label={`${displayName} availability is unverified`}
                  >
                    {isBn ? 'দাম পুরোনো হতে পারে · অর্ডার বন্ধ' : 'Snapshot: price may be outdated · ordering unavailable'}
                  </button>
                ) : product.stock <= 0 ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      disabled
                      className="h-12 flex-1 cursor-not-allowed rounded-warm-control border border-warm-border bg-warm-bg px-5 text-sm font-bold text-warm-muted"
                      aria-label={isBn ? `${displayName} স্টক নেই` : `${displayName} is out of stock`}
                    >
                      {dict.productPage.outOfStock}
                    </button>
                    {product.category && (
                      <Link
                        href={withLocale(`/category/${encodeURIComponent(product.category)}`, locale)}
                        className="h-12 px-5 rounded-warm-control bg-warm-image-well text-warm-fg text-sm font-bold hover:bg-warm-border-light active:scale-[0.98] transition-all flex items-center justify-center"
                      >
                        {isBn ? 'একই ধরনের পণ্য দেখুন' : 'See Similar Items'}
                      </Link>
                    )}
                  </div>
                ) : (
                  <LiquidButton
                    onClick={handleAdd}
                    fillHeight="3px"
                    delay="0.3s"
                    tapScale={0.97}
                    className="h-12 px-8 rounded-warm-control border border-warm-border text-sm font-bold text-warm-fg [--liquid-button-background-color:var(--color-surface)] [--liquid-button-color:var(--color-accent)] hover:text-warm-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                  >
                    <span className="relative z-10">{dict.productPage.addToCart}</span>
                  </LiquidButton>
                )}
              </div>
            </div>
          </div>

          {/* Section 1: Answer-First Overview */}
          {overviewText && (
            <section className="border-t border-warm-border px-4 py-6 sm:px-6 lg:px-8">
              <h2 className="text-base font-bold mb-3 text-warm-fg">{dict.productPage.overview}</h2>
              <p className="text-sm text-warm-muted leading-relaxed max-w-3xl">
                {overviewText}
              </p>
              {additionalOverviewText && (
                <p className="mt-3 text-sm text-warm-muted leading-relaxed max-w-3xl">
                  {additionalOverviewText}
                </p>
              )}
            </section>
          )}

          {locale === 'en' && (displayEnrichment?.nutrition || product.nutrition) && (
            <section className="border-t border-warm-border px-4 py-6 sm:px-6 lg:px-8">
              <h2 className="text-base font-bold mb-2 text-warm-fg">{dict.productPage.nutrition}</h2>
              {displayEnrichment?.nutrition?.basis && !displayEnrichment.nutrition.rows && (
                <p className="mb-3 text-xs text-warm-muted">
                  {displayEnrichment.nutrition.basis}
                  {displayEnrichment.nutrition.sourceLabel ? ` · ${displayEnrichment.nutrition.sourceLabel}` : ''}
                </p>
              )}
              {displayEnrichment?.nutrition?.rows && displayEnrichment.nutrition.sourceLabel && (
                <p className="mb-3 text-xs text-warm-muted">{displayEnrichment.nutrition.sourceLabel}</p>
              )}
              {displayEnrichment?.nutrition?.rows ? (
                <div className="overflow-x-auto max-w-3xl">
                  <table className="w-full border-collapse text-sm text-warm-muted">
                    <thead>
                      <tr className="border-b border-warm-border text-left">
                        <th scope="col" className="px-3 py-2 font-semibold text-warm-fg">Typical values</th>
                        <th scope="col" className="px-3 py-2 font-semibold text-warm-fg">{displayEnrichment.nutrition.basis}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayEnrichment.nutrition.rows.map((row) => (
                        <tr key={row.label} className="border-b border-warm-border last:border-0">
                          <th scope="row" className="px-3 py-2 text-left font-medium">{row.label}</th>
                          <td className="px-3 py-2">{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-warm-muted leading-relaxed max-w-3xl">
                  {displayEnrichment?.nutrition?.text || product.nutrition}
                </p>
              )}
            </section>
          )}

          {/* Section 2: Verified Specifications Table */}
          <section className="border-t border-warm-border px-4 py-6 sm:px-6 lg:px-8">
            <h2 className="text-base font-bold mb-4 text-warm-fg">{dict.productPage.specifications}</h2>
            <div className="overflow-hidden rounded-warm-panel border border-warm-border max-w-3xl">
              <table className="w-full text-left text-sm">
                <tbody>
                  {specifications.map((spec, idx) => {
                    const isBrandRow =
                      spec.label.toLowerCase() === 'brand' ||
                      spec.label === 'ব্র্যান্ড';
                    return (
                      <tr
                        key={spec.label}
                        className={idx % 2 === 0 ? 'bg-warm-bg' : 'bg-warm-image-well/40'}
                      >
                        <th
                          scope="row"
                          className="py-3 px-4 font-semibold text-warm-fg w-1/3 border-b border-warm-border/60 text-xs sm:text-sm"
                        >
                          {spec.label === 'Store SKU' ? dict.productPage.storeSku
                            : spec.label === 'Brand' ? dict.productPage.brand
                              : spec.label === 'Category' ? dict.productPage.category
                                : spec.label === 'Catalog Category' ? dict.productPage.catalogCategory
                                  : spec.label === 'Manufacturer' ? dict.productPage.manufacturer
                                    : spec.label === 'Storage Guidance' ? dict.productPage.storageGuidance
                                : spec.label === 'Net Quantity' ? dict.productPage.netQuantity
                                  : spec.label === 'Fulfillment' ? dict.productPage.fulfillment
                                    : spec.label === 'Inspection Guarantee' ? dict.productPage.inspectionGuarantee
                                      : spec.label}
                        </th>
                        <td className="py-3 px-4 text-warm-muted border-b border-warm-border/60 text-xs sm:text-sm">
                          {isBrandRow ? (
                            <Link
                              href={getBrandHref(spec.value, locale)}
                              className="font-semibold text-warm-fg underline decoration-warm-border underline-offset-2 transition-colors hover:text-warm-accent-ink hover:decoration-warm-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring rounded-sm"
                            >
                              {spec.value}
                            </Link>
                          ) : (
                            spec.value
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 3: Highlights & Guidance (if available) */}
          {displayHighlights && displayHighlights.length > 0 && (
            <section className="border-t border-warm-border px-4 py-6 sm:px-6 lg:px-8">
              <h2 className="text-base font-bold mb-3 text-warm-fg">{dict.productPage.keyFeatures}</h2>
              <ul className="space-y-2 max-w-3xl text-sm text-warm-muted">
                {displayHighlights.map((highlight) => (
                  <li key={highlight} className="flex items-start gap-2.5">
                    <span className="text-warm-accent font-bold mt-0.5" aria-hidden="true">✓</span>
                    <span>{highlight}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(displayUsageDirections || displayStorageInstructions) && (
            <section className="border-t border-warm-border px-4 py-6 sm:px-6 lg:px-8">
              <div className="grid gap-6 sm:grid-cols-2 max-w-3xl">
                {displayUsageDirections && (
                  <div>
                    <h3 className="text-sm font-bold text-warm-fg mb-1.5">{dict.productPage.usagePreparation}</h3>
                    <p className="text-xs sm:text-sm text-warm-muted leading-relaxed">
                      {displayUsageDirections}
                    </p>
                  </div>
                )}
                {displayStorageInstructions && (
                  <div>
                    <h3 className="text-sm font-bold text-warm-fg mb-1.5">{dict.productPage.storageInstructions}</h3>
                    <p className="text-xs sm:text-sm text-warm-muted leading-relaxed">
                      {displayStorageInstructions}
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Section 4: Verified Delivery & Doorstep Inspection Callout */}
          <section className="border-t border-warm-border px-4 py-6 sm:px-6 lg:px-8">
            <div className="rounded-warm-panel border border-warm-accent/30 bg-warm-image-well/40 p-5 max-w-3xl">
              <div className="flex items-start gap-3.5">
                <div className="rounded-warm-control p-2 bg-warm-accent/10 text-warm-accent shrink-0 mt-0.5">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="7" width="20" height="14" rx="2" />
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-warm-fg mb-1">
                    {dict.productPage.fulfillmentTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-warm-muted leading-relaxed mb-3">
                    {dict.productPage.fulfillmentDescription}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-warm-fg">
                    <span className="flex items-center gap-1.5">
                      <span className="text-warm-accent">✓</span> {dict.productPage.doorstepInspectionBenefit}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-warm-accent">✓</span> {dict.productPage.paymentMethods}
                    </span>
                    <Link
                      href={withLocale('/delivery', locale)}
                      className="text-warm-accent hover:underline inline-flex items-center gap-1"
                    >
                      {dict.productPage.deliveryBoundaries}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 5: Factual Product Q&A */}
          {displayFaqs && displayFaqs.length > 0 && (
            <section className="border-t border-warm-border px-4 py-6 sm:px-6 lg:px-8">
              <h2 className="text-base font-bold mb-4 text-warm-fg">{dict.productPage.faqs}</h2>
              <div className="space-y-3 max-w-3xl">
                {displayFaqs.map((faq) => (
                  <details
                    key={faq.question}
                    className="group rounded-warm-panel border border-warm-border bg-warm-bg p-4 [&_summary::-webkit-details-marker]:hidden"
                  >
                    <summary className="flex cursor-pointer items-center justify-between font-semibold text-sm text-warm-fg focus:outline-none">
                      <span>{faq.question}</span>
                      <span className="transition group-open:rotate-180 text-warm-muted">▼</span>
                    </summary>
                    <p className="mt-2.5 text-xs sm:text-sm text-warm-muted leading-relaxed">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {radhuniPackVariants.length > 0 && (
            <section className="border-t border-warm-border px-4 py-5 sm:px-6 lg:px-8">
              <h2 id="radhuni-pack-options" className="text-sm font-bold text-warm-fg mb-3">
                {locale === 'bn' ? 'একই মসলার অন্যান্য প্যাক' : 'Other available pack sizes'}
              </h2>
              <nav aria-labelledby="radhuni-pack-options">
                <ul className="flex flex-wrap gap-2">
                  {radhuniPackVariants.map((variant) => (
                    <li key={variant.id}>
                      <Link
                        href={withLocale(`/product/${toProductSlug(variant.name, variant.id)}`, locale)}
                        className="inline-flex rounded-full border border-warm-border px-3 py-2 text-sm text-warm-fg underline underline-offset-2 hover:border-warm-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                      >
                        {locale === 'bn' ? variant.bengaliName || variant.name : variant.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </section>
          )}

          {/* Section 6: Cross-Sell Carousel */}
          <ProductCarousel title={dict.productPage.moreToExplore} products={crossSell} />
        </div>
      </main>

      {/* Sticky Mobile Add-to-Cart Bar */}
      <div
        data-sticky-add-to-cart="true"
        className="fixed bottom-[calc(var(--bottom-nav-height)+0.875rem+env(safe-area-inset-bottom,0px))] left-0 right-0 z-40 bg-warm-bg/95 backdrop-blur-md border-t border-warm-border p-3 px-4 flex items-center justify-between shadow-warm-lg md:hidden"
      >
        <div className="flex flex-col">
          <span className="text-xs font-bold text-warm-fg line-clamp-1">{displayName}</span>
          <span className="text-sm font-black text-warm-fg">{formatBdt(product.price)}</span>
        </div>
        <div>
          {qtyInCart > 0 ? (
            <div className="flex items-center gap-3">
              <button
                onClick={() => handleUpdateQty(-1)}
                className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-warm-control border-2 border-warm-accent bg-warm-image-well text-warm-fg flex items-center justify-center font-bold text-base active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                aria-label={isBn ? 'পরিমাণ কমান' : 'Decrease quantity'}
              >
                −
              </button>
              <QtyNumber
                qty={qtyInCart}
                className="font-bold text-sm min-w-[24px] text-center"
                aria-label={isBn ? `কার্টে পরিমাণ ${qtyInCart}` : `Quantity ${qtyInCart} in cart`}
              />
              <button
                onClick={() => handleUpdateQty(1)}
                disabled={qtyInCart >= product.stock}
                className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-warm-control border-2 border-warm-accent bg-warm-image-well text-warm-fg flex items-center justify-center font-bold text-base active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring disabled:opacity-50"
                aria-label={isBn ? 'পরিমাণ বাড়ান' : 'Increase quantity'}
              >
                +
              </button>
            </div>
          ) : (
            <button
              onClick={handleAdd}
              disabled={product.stock <= 0 || product.availabilityUnknown === true}
              className="px-5 py-2.5 h-11 min-h-[44px] rounded-warm-control bg-warm-accent text-warm-accent-text font-extrabold text-xs shadow-warm-card-hover hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring disabled:opacity-50"
            >
              {product.availabilityUnknown ? (isBn ? 'দাম পুরোনো হতে পারে · অর্ডার বন্ধ' : 'Snapshot: price may be outdated · ordering unavailable') : product.stock <= 0 ? dict.productPage.outOfStock : dict.productPage.addToCart}
            </button>
          )}
        </div>
      </div>

      <BottomNav locale={locale} />
    </>
  );
}

export default function ProductClient({
  product,
  crossSell,
  radhuniPackVariants,
  locale,
  productUrlName,
  productCanonicalUrl,
  enrichment,
  galleryImages,
  localizedProduct,
  localizedDetails,
}: ProductClientProps) {
  return (
    <ProductContent
      product={product}
      crossSell={crossSell}
      radhuniPackVariants={radhuniPackVariants}
      locale={locale}
      productUrlName={productUrlName}
      productCanonicalUrl={productCanonicalUrl}
      enrichment={enrichment}
      galleryImages={galleryImages}
      localizedProduct={localizedProduct}
      localizedDetails={localizedDetails}
    />
  );
}
