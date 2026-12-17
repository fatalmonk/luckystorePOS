'use client';

import React, { useRef, useState } from 'react';
import { preload } from 'react-dom';
import { buildOptimizedImageUrl } from '../lib/image-loader';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from '@phosphor-icons/react/dist/csr/ArrowRight';
import { MagnifyingGlass } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { Clock } from '@phosphor-icons/react/dist/csr/Clock';
import { Truck } from '@phosphor-icons/react/dist/csr/Truck';
import { HandCoins } from '@phosphor-icons/react/dist/csr/HandCoins';
import { MapPin } from '@phosphor-icons/react/dist/csr/MapPin';
import { SearchSuggestions } from './updated/SearchSuggestions';
import { MarketPanel } from './ui/MarketSurface';
import { COVERED_AREAS, DELIVERY_POLICY } from '../lib/deliveryData';
import { catalogueQuery } from '../lib/departments';
import type { Locale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
import { withLocale } from '../lib/i18n/config';

const CAMPAIGN_HERO_PATH = '/images/hero-reference.webp';
const CAMPAIGN_HERO_SIZES = '(max-width: 1280px) 100vw, 1280px';
const CAMPAIGN_HERO_WIDTHS = [480, 640, 828, 1080, 1280, 1600];
const RESIZE_CAMPAIGN_HERO = process.env.NEXT_PUBLIC_IMAGE_RESIZE === '1';
const CAMPAIGN_HERO_SRC = RESIZE_CAMPAIGN_HERO
  ? buildOptimizedImageUrl(CAMPAIGN_HERO_PATH, 1280, 75, { resize: true })
  : CAMPAIGN_HERO_PATH;
const CAMPAIGN_HERO_SRC_SET = RESIZE_CAMPAIGN_HERO
  ? CAMPAIGN_HERO_WIDTHS
    .map((width) => `${buildOptimizedImageUrl(CAMPAIGN_HERO_PATH, width, 75, { resize: true })} ${width}w`)
    .join(', ')
  : undefined;

interface CampaignGridProps {
  locale?: Locale;
}

/** Renders the localized campaign hero, delivery details and area checker. */
export function CampaignGrid({ locale = 'en' }: CampaignGridProps) {
  const router = useRouter();
  preload(CAMPAIGN_HERO_SRC, {
    as: 'image',
    imageSrcSet: CAMPAIGN_HERO_SRC_SET,
    imageSizes: CAMPAIGN_HERO_SIZES,
    fetchPriority: 'high',
  });
  const dict = getDictionary(locale);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [area, setArea] = useState('');
  const matches = COVERED_AREAS.filter(place => place.name.toLowerCase().includes(area.trim().toLowerCase()));
  const areaDialog = useRef<HTMLDialogElement>(null);
  const bn = locale === 'bn';
  const policy = DELIVERY_POLICY;
  const facts = [
    { Icon: MapPin, label: bn ? 'চকবাজার' : 'Chawkbazar', detail: bn ? '১ কিমির মধ্যে' : `Within ${policy.radiusKm} km` },
    { Icon: Truck, label: bn ? 'ফ্রি ডেলিভারি' : 'Free delivery', detail: bn ? '৳৫০০+ · ১ কিমির মধ্যে' : `৳${policy.freeDeliveryThresholdBdt}+ within ${policy.radiusKm} km` },
    { Icon: HandCoins, label: bn ? 'দেখে নিন, তারপর দিন' : 'Inspect, then pay', detail: bn ? 'নগদ বা বিকাশ' : 'Cash or bKash' },
    { Icon: Clock, label: bn ? 'প্রতিদিন খোলা' : 'Open daily', detail: bn ? 'সকাল ৯টা – রাত ১২:৩০' : `${policy.deliveryHours.start} – ${policy.deliveryHours.end}`.toLowerCase().replace(/^0/, '') },
  ];

  return (
    <MarketPanel aria-labelledby="campaign-hero-title" tone="paper" className="campaign-hero relative w-full border-0 bg-transparent shadow-none">
      <div>
        <div className="relative mb-3 w-full md:hidden"
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false);
          }}>
          <form
            action={withLocale('/category', locale)}
            role="search"
            onSubmit={event => {
              const field = event.currentTarget.elements.namedItem('q');
              if (field instanceof HTMLInputElement) field.value = catalogueQuery(searchQuery);
            }}
            aria-label={dict.campaign.searchLabel}
            className="relative"
          >
            <MagnifyingGlass
              size={20}
              weight="bold"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-warm-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={event => { setSearchQuery(event.target.value); setSearchOpen(true); }}
              aria-label={dict.campaign.searchPlaceholder}
              placeholder={dict.campaign.searchPlaceholder}
              className="h-12 w-full rounded-full border border-warm-border bg-warm-surface pl-12 pr-12 text-base font-semibold sm:text-sm text-warm-fg shadow-warm-card placeholder:text-warm-muted transition-colors hover:border-warm-accent/70 focus-visible:border-warm-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent/40"
            />
            <button type="submit" aria-label={dict.campaign.searchLabel} className="absolute right-0.5 top-0.5 grid size-11 place-items-center rounded-full bg-warm-accent text-warm-accent-text">
              <ArrowRight size={18} weight="bold" aria-hidden="true" />
            </button>
          </form>
          {searchOpen && searchQuery.trim() && (
            <SearchSuggestions locale={locale} query={searchQuery} recentSearches={[]}
              popularSearches={dict.header.popularSearches}
              onClose={() => setSearchOpen(false)}
              onSelect={term => router.push(withLocale('/category?q=' + encodeURIComponent(catalogueQuery(term)), locale))}
            />
          )}
        </div>
        <div className="campaign-feature relative isolate overflow-hidden rounded-t-[1.4rem] bg-[#ffedb4] text-[var(--color-campaign-ink)]">
          <div role="img" aria-label={dict.campaign.basketAlt} className="grocer-photo absolute inset-0 -z-20">
            {/* eslint-disable-next-line @next/next/no-img-element -- Cloudflare variants keep the priority hero right-sized at each viewport. */}
            <img
              src={CAMPAIGN_HERO_SRC}
              srcSet={CAMPAIGN_HERO_SRC_SET}
              sizes={CAMPAIGN_HERO_SIZES}
              width={1600}
              height={696}
              alt=""
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-right"
            />
          </div>
          <div className="grocer-copy">
            <p className="grocer-origin">
              <span>{bn ? 'আপনার পাড়ার দোকান' : 'Your Neighborhood Family Grocer'}</span>
              <span aria-hidden="true"> · </span>
              <span>{bn ? '১৯৪৭ সাল থেকে' : 'Est. 1947'}</span>
            </p>
            <h1 id="campaign-hero-title" className="grocer-headline font-display">
              {bn ? dict.campaign.headline : <>A well-stocked <br />home <em>starts here.
                <svg aria-hidden="true" viewBox="0 0 260 14" preserveAspectRatio="none">
                  <path fill="currentColor" d="M1 10Q86 -6 224 5Q270 10 256 12Q125 4 7 14Z" />
                </svg>
              </em></>}
            </h1>
            <div className="grocer-actions">
              <Link href={withLocale('/category', locale)} data-cro="hero-primary-cta"
                className="store-press inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-campaign-action)] px-4 text-xs font-bold text-white transition-colors hover:bg-[var(--color-campaign-action-hover)] sm:px-6 sm:py-3.5 sm:text-sm">
                {dict.campaign.primaryCta}
                <ArrowRight size={17} weight="bold" aria-hidden="true" />
              </Link>
              <Link
                href={withLocale('/delivery', locale)}
                data-cro="hero-delivery-eligibility"
                aria-haspopup="dialog"
                onClick={event => {
                  if (!areaDialog.current?.showModal || event.metaKey || event.ctrlKey) return;
                  event.preventDefault();
                  areaDialog.current.showModal();
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-[#ffedb4] text-xs font-bold underline decoration-current/40 underline-offset-4 hover:decoration-current sm:text-sm"
              >
                <MapPin size={17} weight="bold" aria-hidden="true" />
                {dict.campaign.deliveryCta}
              </Link>
            </div>
          </div>
        </div>

        <ul className="grocer-facts grid grid-cols-2 rounded-b-[1.4rem] border border-t-0 border-warm-border bg-warm-surface text-warm-fg lg:grid-cols-4">
          {facts.map(({ Icon, label, detail }) => (
            <li key={label} className="flex items-center gap-2 sm:gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#fff1c2] text-[#15422e] sm:size-10">
                <Icon size={20} weight="duotone" aria-hidden="true" />
              </span>
              <div>
                <strong className="block text-xs font-extrabold sm:text-sm">{label}</strong>
                <span className="block text-xs text-warm-muted sm:text-sm">{detail}</span>
              </div>
            </li>
          ))}
        </ul>
        <dialog ref={areaDialog} aria-labelledby="area-title" className="m-auto w-[min(92vw,30rem)] rounded-3xl bg-warm-surface p-6 text-warm-fg backdrop:bg-black/40">
          <form method="dialog"><button className="float-right size-11 text-2xl" aria-label={bn ? 'বন্ধ করুন' : 'Close'}>×</button></form>
          <h2 id="area-title" className="text-xl font-bold">{bn ? 'ডেলিভারি এলাকা নির্দেশিকা' : 'Delivery area guide'}</h2>
          <p className="my-3">{bn ? 'দোকান থেকে ১ কিমির মধ্যে নিচের এলাকার কিছু অংশে স্ট্যান্ডার্ড ডেলিভারি দেওয়া হয়।' : 'Standard delivery covers addresses within 1 km of our shop, including parts of these areas.'} {policy.extendedDeliveryCopy[locale]}</p>
          <p className="text-sm font-semibold">{policy.hubAddress}</p>
          <p className="mt-2 text-sm">{bn ? 'এলাকার নাম মিলে গেলেই ঠিকানা নিশ্চিত হয় না।' : 'A matching area name does not confirm your address is eligible.'}</p>
          <Link className="mt-2 inline-flex min-h-11 items-center font-bold underline" href={withLocale('/delivery', locale)}>{bn ? 'সম্পূর্ণ ডেলিভারি তথ্য' : 'Full delivery information'}</Link>
          <p className="mt-2 text-sm">{bn ? 'স্ট্যান্ডার্ড জোনে ৳৫০০-এর নিচে ডেলিভারি চার্জ ৳৪০।' : `In the standard zone, delivery costs ৳${policy.standardDeliveryFeeBdt} on orders under ৳${policy.freeDeliveryThresholdBdt}.`}</p>
          <input type="search" aria-label={bn ? 'এলাকা খুঁজুন' : 'Find your area'} placeholder={bn ? 'ইংরেজিতে এলাকার নাম লিখুন' : 'Find your area'}
            value={area} onChange={event => setArea(event.target.value)}
            className="mt-4 h-11 w-full rounded-xl border border-warm-border px-3" />
          <ul className="my-4 list-inside list-disc text-sm">{matches.map(place => <li key={place.name}>{place.name}</li>)}</ul>
          {!matches.length && <p role="status">{bn ? 'তালিকায় নেই। ফোন করে নিশ্চিত করুন।' : 'Area not listed. Please call to check.'}</p>}
          <a className="font-bold underline" href={'tel:' + policy.supportPhone.replace(/\s|-/g, '')}>{bn ? 'ঠিকানা নিশ্চিত করুন' : 'Confirm your address'} · {policy.supportPhone}</a>
        </dialog>
      </div>
    </MarketPanel>
  );
}
