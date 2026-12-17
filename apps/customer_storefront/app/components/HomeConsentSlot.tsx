'use client';

import { useLayoutEffect, useRef } from 'react';

export function HomeConsentSlot() {
  const slot = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const banner = document.getElementById('lucky-consent-banner');
    const parent = banner?.parentNode;
    const target = slot.current;
    if (!banner || !parent || !target) return;

    // Keep the layout's consent listeners and saved choice across client navigation.
    const next = banner.nextSibling;
    target.appendChild(banner);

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
      if (banner.parentNode === target) {
        banner.removeAttribute('popover');
        parent.insertBefore(banner, next?.parentNode === parent ? next : null);
      }
    };
  }, []);

  return <div ref={slot} className="home-consent-slot contents" />;
}
