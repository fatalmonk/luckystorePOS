'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CaretRight } from '@phosphor-icons/react/dist/csr/CaretRight';
import { POPULAR_BRANDS, type BrandDefinition } from '../lib/brandsData';
import { withLocale, type Locale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';

export interface PopularBrandsSectionProps {
  locale?: Locale;
  brands?: readonly BrandDefinition[];
}

export function PopularBrandsSection({
  locale = 'en',
  brands = POPULAR_BRANDS,
}: PopularBrandsSectionProps) {
  const dict = getDictionary(locale);
  const isBn = locale === 'bn';
  const allBrandsHref = withLocale('/brand', locale);
  const resolvedSeeAll = dict.reels.seeAllBrands;

  if (brands.length === 0) return null;

  return (
    <section aria-labelledby="popular-brands-title" className="py-1">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h2
            id="popular-brands-title"
            className="text-balance text-lg font-black leading-tight tracking-tight text-warm-fg sm:text-xl"
          >
            {dict.reels.brandsTitle}
          </h2>
          <p className="mt-0.5 text-pretty text-xs text-warm-muted sm:text-sm line-clamp-2 sm:line-clamp-1">
            {dict.reels.brandsSubtitle}
          </p>
        </div>
        <Link
          href={allBrandsHref}
          prefetch={false}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-warm-border bg-warm-surface text-warm-muted transition-colors hover:bg-warm-bg hover:text-warm-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
          aria-label={`${resolvedSeeAll} — ${dict.reels.brandsTitle}`}
        >
          <CaretRight size={18} weight="bold" aria-hidden="true" />
        </Link>
      </div>

      <div
        id="popular-brands-reel"
        role="region"
        aria-label={`${dict.reels.brandsTitle} brands`}
        className="grid-reel scrollbar-hide"
      >
        {brands.map((b) => {
          const brandHref = withLocale(`/brand/${b.slug}`, locale);
          const primaryName = isBn ? b.bengaliName : b.name;
          const secondaryName = isBn ? b.name : b.bengaliName;
          const badgeText = isBn ? b.badgeBn : b.badgeEn;

          return (
            <div key={b.slug} className="grid-slide">
              <Link
                href={brandHref}
                className="group relative flex h-full flex-col justify-between rounded-warm-card border border-warm-border bg-warm-surface p-3 sm:p-3.5 transition-[border-color,box-shadow,transform] hover:border-warm-accent hover:shadow-warm-sm motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                <div>
                  <div className="relative mb-2.5 flex h-14 w-full items-center justify-center overflow-hidden rounded-warm-control border border-transparent bg-[#F6F3EC] transition-colors group-hover:border-warm-accent/50">
                    {b.logoUrl ? (
                      <Image
                        src={b.logoUrl}
                        alt={`${primaryName} logo`}
                        width={b.logoWidth ?? 160}
                        height={b.logoHeight ?? 56}
                        sizes="(max-width: 640px) 140px, (max-width: 1024px) 180px, 160px"
                        className="h-full w-full object-contain p-2.5 transition-transform duration-150 motion-safe:group-hover:scale-105"
                      />
                    ) : (
                      <span className="text-xs font-black uppercase tracking-wider text-warm-muted">
                        {primaryName.slice(0, 2)}
                      </span>
                    )}
                  </div>
                  <span className="inline-block rounded-full bg-warm-image-well px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider text-warm-muted group-hover:text-warm-fg transition-colors truncate max-w-full">
                    {badgeText}
                  </span>
                  <h3 lang={isBn ? 'bn' : 'en'} className="mt-1.5 text-sm sm:text-base font-black text-warm-fg group-hover:text-warm-accent-ink transition-colors">
                    {primaryName}
                  </h3>
                  <p lang={isBn ? 'en' : 'bn'} className="text-xs font-semibold text-warm-muted truncate">
                    {secondaryName}
                  </p>
                </div>

                <div className="mt-3 pt-2 border-t border-warm-border/50 flex items-center justify-between text-xs font-extrabold text-warm-muted group-hover:text-warm-fg transition-colors">
                  <span>{isBn ? 'পণ্য দেখুন' : 'Explore'}</span>
                  <CaretRight
                    size={16}
                    weight="bold"
                    aria-hidden="true"
                    className="text-warm-accent transition-transform group-hover:translate-x-0.5"
                  />
                </div>
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
