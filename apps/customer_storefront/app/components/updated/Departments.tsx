'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { departments } from '../../lib/departments';
import { BENGALI_CATEGORY_NAMES, CATEGORY_RAIL_ITEMS } from '../../lib/types';
import { withLocale, type Locale } from '../../lib/i18n/config';

interface Props { locale: Locale; selected: string; activeCatalogTheme: string | null; allLabel: string }

export function Departments({ locale, selected, activeCatalogTheme, allLabel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<typeof departments[number] | null>(null);
  const bn = locale === 'bn';

  const isAllActive = selected === 'all' && !activeCatalogTheme;

  return <>
    <Link href={withLocale('/category', locale)} aria-current={isAllActive ? 'page' : undefined}
      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-warm-border px-3 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring ${isAllActive ? 'bg-warm-accent text-warm-accent-text' : 'bg-warm-surface'}`}>
      {allLabel}
    </Link>
    {departments.map(department => (
      <button key={department.en} type="button" aria-haspopup="dialog"
        className={`h-11 shrink-0 rounded-full border border-warm-border px-3 text-xs font-bold transition-colors hover:border-warm-accent hover:bg-warm-image-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring xl:text-sm ${!activeCatalogTheme && department.slugs.includes(selected) ? 'bg-warm-accent text-warm-accent-text' : 'bg-warm-surface'}`}
        onClick={() => {
          setActive(department);
          dialog.current?.showModal();
        }}>{department[locale]}</button>
    ))}
    <dialog onClose={() => setActive(null)} ref={dialog} aria-labelledby="department-heading"
      className="m-auto w-[min(92vw,28rem)] rounded-3xl bg-warm-surface p-5 text-warm-fg backdrop:bg-black/40">
      <div className="flex items-center justify-between gap-3">
        {active && <h2 id="department-heading" className="text-lg font-bold">{active[locale]}</h2>}
        <button type="button" className="grid size-11 place-items-center text-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring" aria-label={bn ? 'বন্ধ করুন' : 'Close'} onClick={() => dialog.current?.close()}>×</button>
      </div>
      {active && CATEGORY_RAIL_ITEMS.filter(item => active.slugs.includes(item.slug)).map(item => (
        <Link key={item.slug} href={withLocale('/category/' + item.slug, locale)} prefetch={false}
          onClick={() => dialog.current?.close()} aria-current={!activeCatalogTheme && selected === item.slug ? 'page' : undefined}
          className="flex min-h-12 items-center justify-between border-b border-warm-border hover:bg-warm-image-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring">
          {bn ? BENGALI_CATEGORY_NAMES[item.slug] || item.label : item.label}
        </Link>
      ))}
      <Link className="mt-4 inline-flex min-h-11 items-center font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring" href={withLocale('/category', locale)} onClick={() => dialog.current?.close()}>{bn ? 'সব বিভাগ' : 'All categories'}</Link>
    </dialog>
  </>;
}
