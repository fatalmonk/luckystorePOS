'use client';

import Image from 'next/image';
import { Plus } from '@phosphor-icons/react/dist/csr/Plus';
import { useState } from 'react';
import type { Bundle } from '../lib/bundles';
import type { Locale } from '../lib/i18n/config';
import { formatBdt } from '../lib/formatPrice';
import { getDisplayProductUnit } from '../lib/products/displayProductUnit';
import { useCartContext } from './CartProvider';

export function QuickBundles({ bundles, locale }: { bundles: Bundle[]; locale: Locale }) {
  const { isLoaded, addBundle, effectivePrice, cart } = useCartContext();
  const [notice, setNotice] = useState('');
  const bn = locale === 'bn';
  if (!bundles.length) return null;
  return <section aria-labelledby="bundle-title">
    <h2 id="bundle-title" className="mb-3 font-display text-[1.4rem] font-bold leading-tight tracking-tight sm:text-[1.7rem]">{bn ? 'এক ট্যাপে চকবাজারের বান্ডেল' : 'Chawkbazar bundles'}</h2>
    <div className="bundle-grid grid grid-cols-2 gap-2 sm:gap-3 lg:gap-5">
      {bundles.map(bundle => {
        const total = bundle.items.reduce((sum, product) =>
          sum + effectivePrice(cart.find(item => item.id === product.id) ?? { ...product, qty: 1 }), 0);
        return <article key={bundle.en} className="bundle-offer relative isolate flex min-w-0 flex-col items-start justify-between gap-2 overflow-hidden rounded-xl p-2.5 text-[#153d29] sm:gap-3 sm:rounded-2xl sm:p-4 lg:p-6" data-image={bundle.image}>
          <Image src={`/images/${bundle.image}.webp`} fill sizes="(min-width:1024px) 40vw, 45vw" alt="" className="-z-10 object-cover object-right" />
          <div className="min-w-0 w-full sm:w-[75%] lg:w-[65%]">
            <h3 className="font-display text-sm font-bold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-lg lg:text-[1.45rem]">{bundle[locale]}</h3>
            <ul className="mt-1.5 text-xs leading-relaxed [overflow-wrap:anywhere] sm:text-sm">
              {bundle.items.map(item => {
                const name = item.originalName ?? item.name;
                const unit = getDisplayProductUnit(name, item.unit);
                const showUnit = unit && unit !== 'pc' && !name.toLowerCase().includes(unit.toLowerCase());
                return <li key={item.id}>1 × {item.name}{showUnit && ` · ${unit}`}</li>;
              })}
            </ul>
          </div>
          <button type="button" disabled={!isLoaded} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1 rounded-full bg-[#003d24] px-2 py-1.5 text-center text-xs font-bold leading-tight text-white transition-colors hover:bg-[#075333] disabled:opacity-50 sm:w-auto sm:gap-1.5 sm:px-4 sm:text-sm"
            onClick={() => {
              const added = addBundle(bundle.items);
              setNotice(added ? bundle[locale] + (bn ? ' যোগ করা হয়েছে' : ' added to cart') :
                (bn ? 'পর্যাপ্ত স্টক নেই। কিছু যোগ করা হয়নি।' : 'Insufficient stock. No items added.'));
            }}><Plus aria-hidden="true" weight="bold" size={15} className="hidden shrink-0 sm:block" /><span className="min-w-0 [overflow-wrap:anywhere]">{bn ? 'বান্ডেল যোগ করুন' : 'Add bundle'} · {formatBdt(total)}</span></button>
        </article>;
      })}
    </div>
    <p role="status" className="mt-1 text-sm">{notice}</p>
  </section>;
}
