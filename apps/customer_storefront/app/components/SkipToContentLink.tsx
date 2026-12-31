'use client';

import React from 'react';

export function SkipToContentLink({ label }: { label: string }) {
  return (
    <a
      href="#main-content"
      onClick={() => {
        const target = document.getElementById('main-content');
        if (target) {
          target.focus({ preventScroll: false });
        }
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:inline-flex focus:min-h-11 focus:items-center focus:top-3 focus:left-3 focus:z-[100] focus:rounded-warm-control focus:bg-warm-accent focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-black focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-warm-fg"
    >
      {label}
    </a>
  );
}
