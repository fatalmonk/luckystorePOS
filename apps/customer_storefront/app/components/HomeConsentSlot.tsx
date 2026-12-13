'use client';

import { useLayoutEffect, useRef } from 'react';
import { ShieldCheck } from '@phosphor-icons/react/dist/csr/ShieldCheck';

export function HomeConsentSlot({ label }: { label: string }) {
  const toggle = useRef<HTMLButtonElement>(null);
  const slot = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const banner = document.getElementById('lucky-consent-banner');
    const parent = banner?.parentNode;
    if (!banner || !parent || !slot.current) return;

    // Keep the layout's consent listeners and saved choice across client navigation.
    const next = banner.nextSibling;
    slot.current.appendChild(banner);
    toggle.current?.setAttribute('popovertarget', banner.id);

    // Native light dismissal and Escape leave analytics off. Older browsers stay inline.
    const desktop = window.matchMedia('(min-width: 768px) and (min-height: 700px)');
    const syncLayout = () => {
      if (desktop.matches && 'showPopover' in banner) {
        banner.setAttribute('popover', 'auto');
      } else {
        banner.removeAttribute('popover');
      }
    };
    const closeAfterChoice = (event: MouseEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('button') &&
        typeof banner.hidePopover === 'function' &&
        banner.matches(':popover-open')
      ) {
        banner.hidePopover();
      }
    };
    banner.addEventListener('click', closeAfterChoice);
    syncLayout();
    desktop.addEventListener('change', syncLayout);
    return () => {
      desktop.removeEventListener('change', syncLayout);
      banner.removeEventListener('click', closeAfterChoice);
      banner.removeAttribute('popover');
      parent.insertBefore(banner, next?.parentNode === parent ? next : null);
    };
  }, []);

  return (
    <div ref={slot} className="home-consent-slot contents">
      <button
        type="button"
        ref={toggle}
        className="home-privacy-toggle fixed bottom-4 left-1 z-[51] hidden min-h-14 w-16 flex-col items-center justify-center gap-1 rounded-xl bg-warm-surface text-xs font-semibold text-warm-fg hover:bg-warm-image-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-warm-fg"
      >
        <ShieldCheck size={20} aria-hidden="true" />
        {label}
      </button>
    </div>
  );
}
