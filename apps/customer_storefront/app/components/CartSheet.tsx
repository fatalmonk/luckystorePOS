'use client'; // cart modal dialog with useRef, useEffect, router, and cart context

import { useEffect, useRef, useState } from 'react';
import { X } from '@phosphor-icons/react/dist/csr/X';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCartContext } from './CartProvider';
import { useToast } from './Toast';
import { Button } from './ui/Button';
import { QtyNumber } from './ui/QtyNumber';
import { DELIVERY_POLICY } from '../lib/deliveryData';
import { formatBdt } from '../lib/formatPrice';
import { ProductImage } from './product/ProductImage';
import { getLocaleFromPathname, withLocale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
import { getDisplayProductUnit } from '../lib/products/displayProductUnit';

interface CartSheetProps {
  open: boolean;
  onClose: () => void;
}

export function CartSheet({ open, onClose }: CartSheetProps) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const locale = getLocaleFromPathname(pathname);
  const dict = getDictionary(locale);
  const { showToast } = useToast();
  const { cart, updateQty, removeFromCart, undoRemove, totalItems, subtotal, deliveryFee, total, effectivePrice } = useCartContext();
  const threshold = DELIVERY_POLICY.freeDeliveryThresholdBdt;
  const remaining = Math.max(0, threshold - subtotal);
  const savings = Math.round(cart.reduce((sum, item) => sum + Math.max(0, (item.originalPrice ?? item.price) - effectivePrice(item)) * item.qty, 0) * 100) / 100;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);

  const handleRemove = (itemId: string, itemName: string) => {
    removeFromCart(itemId);
    showToast(dict.cartSheet.removed.replace('{name}', itemName), { label: dict.cartSheet.undo, onClick: undoRemove }, 4000);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setClosing(false);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      setClosing(true);
    }
  }, [open]);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => {
      const dialog = dialogRef.current;
      if (dialog?.open) dialog.close();
      onClose();
      setClosing(false);
    }, 280);
    return () => clearTimeout(timer);
  }, [closing, onClose]);

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClick={handleBackdropClick}
      aria-labelledby="cart-sheet-title"
      className="
        fixed inset-0 m-0 p-0
        w-full max-w-full h-full max-h-full
        bg-transparent
        backdrop:bg-warm-fg/40 backdrop:backdrop-blur-sm
        md:backdrop:bg-transparent
        md:justify-end md:items-stretch
      "
      style={{ overscrollBehavior: 'contain' }}
    >
      {/* Sheet panel — bottom sheet on mobile, right-side panel on desktop */}
      <div
        className={`
          fixed bottom-0 left-0 right-0
          bg-warm-surface rounded-t-[20px]
          shadow-[0_-8px_40px_rgba(11,11,13,0.12)]
          max-h-[70vh] overflow-hidden
          flex flex-col
          transition-transform duration-300 ease-[var(--ease-drawer)]
          ${open && !closing ? 'translate-y-0' : 'translate-y-full'}
          md:top-0 md:right-0 md:left-auto md:bottom-0
          md:w-[420px] md:max-w-full md:max-h-full
          md:rounded-none md:rounded-l-[20px]
          md:shadow-[-8px_0_40px_rgba(11,11,13,0.12)]
          md:translate-y-0
          ${open && !closing ? 'md:translate-x-0' : 'md:translate-x-full'}
        `}
      >
        {/* Handle — now static visual indicator only */}
        <div className="flex justify-center pt-3 pb-2 md:hidden">
          <div className="w-10 h-1 bg-warm-muted rounded-full" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pb-3">
          <h2 id="cart-sheet-title" className="text-lg font-extrabold tracking-tight">
            {dict.cartSheet.title} <span className="text-warm-muted font-semibold text-sm ml-1">({totalItems})</span>
          </h2>
          <button
            onClick={onClose}
            className="size-11 rounded-full bg-warm-border-light grid place-items-center text-warm-muted hover:bg-warm-border-light transition-colors text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            aria-label={dict.cartSheet.close}
          >
            <X weight="bold" size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 pb-4">
          {cart.length === 0 ? (
            <div className="text-center py-10 px-4">
              <p className="text-warm-muted text-sm">{dict.cartSheet.empty}</p>
              <Link
                href={withLocale('/category', locale)}
                onClick={onClose}
                className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-warm-accent px-5 py-2.5 text-sm font-extrabold text-warm-accent-text transition-colors hover:bg-warm-accent-hover"
              >
                {dict.cartSheet.browse}
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {cart.map((item) => {
                const price = effectivePrice(item);
                return (
                <div
                  key={item.id}
                  className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2 rounded-xl px-1 py-2.5 transition-colors hover:bg-warm-bg/50"
                >
                  {/* Product image or deterministic category fallback */}
                  <div className="w-12 h-12 rounded-xl bg-warm-image-well overflow-hidden flex-shrink-0 grid place-items-center relative">
                    <ProductImage
                      src={item.image_url}
                      alt={item.name}
                      category={item.category}
                      sizes="48px"
                      imageClassName="object-contain p-1"
                      iconSize={20}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate text-warm-fg">{item.name}</p>
                    <p className="text-xs text-warm-muted">
                      {formatBdt(price)} / {getDisplayProductUnit(item.originalName ?? item.name, item.unit)}
                      {price < item.price && <span className="ml-1 line-through">{formatBdt(item.price)}</span>}
                    </p>
                    <button
                      onClick={() => handleRemove(item.id, item.name)}
                      className="mt-0.5 inline-flex min-h-11 items-center gap-1 px-0.5 text-xs text-warm-danger-text transition-colors hover:text-warm-danger-dark"
                      aria-label={`${dict.cartSheet.remove} ${item.name}`}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                      </svg>
                      {dict.cartSheet.remove}
                    </button>
                  </div>
                  <div className="col-start-2 flex min-w-0 items-center justify-between gap-2">
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        onClick={() => updateQty(item.id, -1)}
                        className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-lg border border-warm-border bg-warm-bg text-sm font-semibold transition-colors hover:border-warm-accent hover:text-warm-fg active:scale-95"
                      aria-label={dict.cartSheet.decrease.replace('{name}', item.name)}
                      >
                        −
                      </button>
                      <QtyNumber qty={item.qty} className="min-w-[20px] text-center text-sm font-bold" />
                      <button
                        onClick={() => updateQty(item.id, 1)}
                        className="flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-lg border border-warm-border bg-warm-bg text-sm font-semibold transition-colors hover:border-warm-accent hover:text-warm-fg active:scale-95"
                      aria-label={dict.cartSheet.increase.replace('{name}', item.name)}
                      >
                        +
                      </button>
                    </div>
                    <span className="min-w-[55px] text-right text-sm font-bold text-warm-fg">
                      {formatBdt(price * item.qty)}
                    </span>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="px-5 py-2 text-sm font-semibold" aria-live="polite">
            {remaining > 0 && (locale === 'bn' ? `ফ্রি ডেলিভারির জন্য আরও ${formatBdt(remaining)} যোগ করুন` : `Add ${formatBdt(remaining)} more for Free Delivery`)}
            {remaining === 0 && (locale === 'bn' ? 'ফ্রি ডেলিভারির অর্ডারের সীমা পূরণ হয়েছে' : 'Free-delivery order threshold reached')}
            <p className="mt-1 text-xs font-normal text-warm-muted">{locale === 'bn' ? 'দোকানের ১ কিমির মধ্যে প্রযোজ্য।' : `Applies within ${DELIVERY_POLICY.radiusKm} km of our store.`}</p>
            <progress aria-label={dict.cartSheet.freeDelivery} className="my-2 block h-2 w-full accent-warm-accent" max={threshold} value={Math.min(subtotal, threshold)} />
            {savings > 0 && (locale === 'bn' ? `সাশ্রয় ${formatBdt(savings)}` : `You saved ${formatBdt(savings)}`)}
          </div>
        )}
        {/* Footer */}
        {cart.length > 0 && (
          <div className="border-t border-warm-border-light px-5 py-4 flex items-center gap-4">
            <div className="flex-1">
              <p className="text-xs text-warm-muted uppercase tracking-widest font-semibold mb-0.5">
                {totalItems.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en')} {locale === 'bn' ? dict.catalog.items : totalItems === 1 ? dict.catalog.item : dict.catalog.items}
                {' · '}{deliveryFee === 0 ? dict.cartSheet.freeDelivery : `${dict.cartSheet.delivery} ${formatBdt(deliveryFee)}`}
              </p>
              <p className="text-xl font-extrabold"><span className="sr-only">{dict.cartSheet.total}: </span>{formatBdt(total)}</p>
            </div>
            <Button
              onClick={() => { onClose(); router.push(withLocale('/checkout', locale)); }}
              className="flex-0 w-[140px]"
              data-testid="sheet-checkout-btn"
            >
              {dict.cartSheet.checkout}
            </Button>
          </div>
        )}
      </div>
    </dialog>
  );
}
