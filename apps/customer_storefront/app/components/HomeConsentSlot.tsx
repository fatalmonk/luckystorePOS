'use client';

import { useLayoutEffect, useRef } from 'react';

export function HomeConsentSlot() {
  const slot = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const banner = document.getElementById('lucky-consent-banner');
    const parent = banner?.parentNode;
    if (!banner || !parent || !slot.current) return;

    // Keep the layout's consent listeners and saved choice across client navigation.
    const next = banner.nextSibling;
    slot.current.appendChild(banner);
    return () => {
      parent.insertBefore(banner, next?.parentNode === parent ? next : null);
    };
  }, []);

  return <div ref={slot} className="home-consent-slot contents" />;
}
