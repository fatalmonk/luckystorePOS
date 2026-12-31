'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X } from '@phosphor-icons/react/dist/csr/X';
import { House } from '@phosphor-icons/react/dist/csr/House';
import { ShoppingCart } from '@phosphor-icons/react/dist/csr/ShoppingCart';
import { Tag } from '@phosphor-icons/react/dist/csr/Tag';
import { Fire } from '@phosphor-icons/react/dist/csr/Fire';
import { Storefront } from '@phosphor-icons/react/dist/csr/Storefront';
import { MapPin } from '@phosphor-icons/react/dist/csr/MapPin';
import { Phone } from '@phosphor-icons/react/dist/csr/Phone';
import { Heart } from '@phosphor-icons/react/dist/csr/Heart';
import { Question } from '@phosphor-icons/react/dist/csr/Question';
import { CaretRight } from '@phosphor-icons/react/dist/csr/CaretRight';
import { Sun } from '@phosphor-icons/react/dist/csr/Sun';
import { Moon } from '@phosphor-icons/react/dist/csr/Moon';
import { BENGALI_CATEGORY_NAMES, CATEGORY_GROUPS } from '../lib/types';
import { lockBodyScroll } from '../lib/bodyScrollLock';
import { Logo } from './ui/Logo';
import { ThemeToggler } from './animate-ui/effects/theme-toggler';
import { getCategoryIcon } from './icons/CategoryIcons';
import { getLocaleFromPathname, withLocale, type Locale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
import { LanguageSwitcher } from './LanguageSwitcher';

interface AppDrawerProps {
  open: boolean;
  onClose: () => void;
  onReady?: () => void;
  locale?: Locale;
}

export function AppDrawer({ open, onClose, onReady, locale }: AppDrawerProps) {
  const pathname = usePathname() || '/';
  const effectiveLocale = locale ?? getLocaleFromPathname(pathname);
  const dict = getDictionary(effectiveLocale);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const readyCalledRef = useRef(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!mounted || readyCalledRef.current) return;
    readyCalledRef.current = true;
    onReady?.();
  }, [mounted, onReady]);

  const topLinks = [
    { href: withLocale('/', effectiveLocale), label: dict.appDrawer.home, icon: House },
    { href: withLocale('/category', effectiveLocale), label: dict.appDrawer.shopAll, icon: Storefront },
    { href: withLocale('/category?theme=deals', effectiveLocale), label: dict.appDrawer.deals, icon: Fire },
    { href: withLocale('/category?theme=new', effectiveLocale), label: dict.appDrawer.newArrivals, icon: Tag },
  ];

  // Manage focus, Escape, and keyboard containment while the drawer is open.
  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !drawerRef.current) return;

      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute('disabled'));

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  // Trap scroll and synchronize push-page body state when open
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('app-drawer-open');
    const unlock = lockBodyScroll();
    return () => {
      document.body.classList.remove('app-drawer-open');
      unlock();
    };
  }, [open]);

  if (!mounted) {
    return null;
  }

  return createPortal(
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-[400ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] motion-reduce:transition-none ${
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Drawer - occupies full vertical viewport and slides in, pushing page */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-drawer-title"
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-y-0 left-0 top-0 bottom-0 z-50 h-screen h-[100dvh] w-[var(--app-drawer-width,min(300px,85vw))] sm:w-[300px] max-w-[85vw] sm:max-w-none bg-warm-surface border-r border-warm-border flex flex-col shadow-2xl transition-transform motion-reduce:transition-none motion-reduce:transform-none ${
          open
            ? 'translate-x-0 duration-[400ms] ease-[cubic-bezier(0.215,0.61,0.355,1)]'
            : '-translate-x-full duration-[160ms] ease-[cubic-bezier(0.4,0,1,1)] pointer-events-none'
        }`}
      >
        <h2 id="app-drawer-title" className="sr-only">
          {dict.appDrawer.navigationMenu}
        </h2>

        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-warm-border px-4">
          <Logo href={withLocale('/', effectiveLocale)} locale={effectiveLocale} onClick={onClose} className="[&_img]:!h-11 [&_img]:w-auto" />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="flex size-11 items-center justify-center rounded-full text-warm-muted transition-colors hover:bg-warm-border hover:text-warm-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            aria-label={dict.appDrawer.closeMenu}
          >
            <X weight="bold" size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Top Links */}
        <nav className="px-3 py-3 border-b border-warm-border" aria-label={effectiveLocale === 'bn' ? 'প্রধান নেভিগেশন' : 'Main navigation'}>
          <ul className="flex flex-col gap-0.5">
            {topLinks.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onClose}
                  className="flex items-center gap-3 min-h-11 px-3 rounded-xl text-sm font-semibold text-warm-fg hover:bg-warm-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                >
                  <Icon weight="bold" size={20} aria-hidden="true" className="text-warm-accent shrink-0" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Categories */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
          <p className="px-3 mb-2 text-xs font-black text-warm-dim uppercase tracking-widest">{dict.appDrawer.categories}</p>
          <ul className="flex flex-col gap-0.5">
            {CATEGORY_GROUPS.map((group) => (
              <li key={group.slug}>
                <Link
                  href={withLocale(`/category/${group.slug}`, effectiveLocale)}
                  onClick={onClose}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-warm-fg transition-colors hover:bg-warm-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                >
                  <span className="shrink-0 text-warm-muted" aria-hidden="true">
                    {getCategoryIcon(group.slug, 18)}
                  </span>
                  <span className="truncate">
                    {effectiveLocale === 'bn' ? BENGALI_CATEGORY_NAMES[group.slug] || group.label : group.label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer */}
        <div className="px-4 py-4 border-t border-warm-border shrink-0 flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <Link
              href={withLocale('/delivery', effectiveLocale)}
              onClick={onClose}
              className="flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold leading-5 text-warm-fg transition-colors hover:bg-warm-border hover:text-warm-accent-ink"
            >
              {dict.appDrawer.freeDeliveryPromo}
            </Link>
            <a
              href="tel:+8801731944544"
              className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-warm-muted transition-colors hover:bg-warm-border hover:text-warm-accent-ink"
            >
              <Phone weight="bold" size={14} aria-hidden="true" />
              +880 1731-944544
            </a>
            <Link
              href={withLocale('/delivery', effectiveLocale)}
              onClick={onClose}
              className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-warm-muted transition-colors hover:bg-warm-border hover:text-warm-accent-ink"
            >
              <MapPin weight="bold" size={14} aria-hidden="true" />
              <span className="min-w-0 flex-1">{dict.appDrawer.deliveryInfo}</span>
              <CaretRight weight="bold" size={14} aria-hidden="true" className="shrink-0" />
            </Link>
            <Link
              href={withLocale('/#how-it-works', effectiveLocale)}
              onClick={onClose}
              className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-warm-muted transition-colors hover:bg-warm-border hover:text-warm-accent-ink"
            >
              <Question weight="bold" size={14} aria-hidden="true" />
              <span className="min-w-0 flex-1">{dict.appDrawer.helpCenter}</span>
              <CaretRight weight="bold" size={14} aria-hidden="true" className="shrink-0" />
            </Link>
          </div>
          <ThemeToggler direction="ltr">
            {({ resolved, toggleTheme: handleToggle }) => (
              <button
                type="button"
                onClick={() => handleToggle()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-warm-border text-xs font-bold text-warm-fg transition-colors hover:bg-warm-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
                aria-label={resolved === 'dark' ? dict.appDrawer.switchToLight : dict.appDrawer.switchToDark}
              >
                {resolved === 'dark' ? <Sun weight="bold" size={16} aria-hidden="true" /> : <Moon weight="bold" size={16} aria-hidden="true" />}
                {resolved === 'dark' ? dict.appDrawer.lightMode : dict.appDrawer.darkMode}
              </button>
            )}
          </ThemeToggler>
          <LanguageSwitcher onImmediateChange={onClose} className="w-full" />
          <div className="flex items-center gap-2">
            <Link
              href={withLocale('/wishlist', effectiveLocale)}
              prefetch={false}
              onClick={onClose}
              className="flex h-11 items-center gap-2 rounded-full border border-warm-border px-4 text-xs font-bold text-warm-fg transition-colors hover:bg-warm-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            >
              <Heart weight="bold" size={16} aria-hidden="true" />
              {dict.appDrawer.wishlist}
            </Link>
            <Link
              href={withLocale('/cart', effectiveLocale)}
              onClick={onClose}
              className="flex h-11 items-center gap-2 rounded-full bg-warm-accent px-4 text-xs font-bold text-warm-accent-text transition-colors hover:bg-warm-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            >
              <ShoppingCart weight="bold" size={16} aria-hidden="true" />
              {dict.appDrawer.cart}
            </Link>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
