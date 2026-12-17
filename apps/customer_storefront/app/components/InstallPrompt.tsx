'use client';

import { useState, useEffect } from 'react';
import { Download } from '@phosphor-icons/react/dist/csr/Download';
import { X } from '@phosphor-icons/react/dist/csr/X';
import { type Locale } from '../lib/i18n/config';
import {
  type BeforeInstallPromptEvent,
  clearInstallPrompt,
  subscribeInstallPrompt,
} from '../lib/install-prompt';

export function InstallPrompt({ locale = 'en' }: { locale?: Locale }) {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    // Only run in browser
    if (typeof window === 'undefined') return;

    if (sessionStorage.getItem('pwa-storefront-install-dismissed') === 'true') {
      return;
    }

    if (window.matchMedia('(display-mode: standalone)').matches) {
      return;
    }

    setDismissed(false);

    const unsubscribe = subscribeInstallPrompt((p) => {
      setPrompt(p);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleInstall = async () => {
    if (!prompt) return;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } finally {
      clearInstallPrompt();
      setPrompt(null);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem('pwa-storefront-install-dismissed', 'true');
    setDismissed(true);
  };

  if (!prompt || dismissed) return null;

  const isBn = locale === 'bn';

  return (
    <div
      role="region"
      data-install-prompt="true"
      className="fixed bottom-[var(--mobile-dock-footprint,5rem)] md:bottom-6 right-4 md:right-6 z-40 max-w-[min(340px,calc(100vw-2rem))] flex items-center gap-3 p-4 bg-warm-surface text-warm-fg border border-warm-border rounded-xl shadow-xl transition-all duration-200"
      aria-label={isBn ? 'অ্যাপ ইনস্টল প্রম্পট' : 'App install prompt'}
      style={{
        boxShadow: '0 8px 30px rgba(0,0,0,0.15)',
      }}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{
          backgroundColor: 'var(--color-accent, #f0c444)',
          color: '#0B0B0D',
        }}
      >
        <Download size={20} color="#0B0B0D" />
      </div>
      <div className="flex-1 min-w-0 pr-4">
        <div className="font-bold text-sm text-warm-fg leading-snug">
          {isBn ? 'লাকি স্টোর অ্যাপ ইনস্টল করুন' : 'Install Lucky Store App'}
        </div>
        <div className="text-xs text-warm-dim mt-0.5 leading-snug">
          {isBn ? 'সহজ ও দ্রুত বাজার করার জন্য ইনস্টল করুন' : 'Fast grocery shopping & instant checkout'}
        </div>
      </div>
      <button
        onClick={handleInstall}
        className="px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-transform active:scale-95"
        style={{
          backgroundColor: '#0B0B0D',
          color: '#f0c444',
          border: '1px solid #f0c444',
        }}
      >
        {isBn ? 'ইনস্টল' : 'Install'}
      </button>
      <button
        onClick={handleDismiss}
        aria-label={isBn ? 'বন্ধ করুন' : 'Dismiss install prompt'}
        className="absolute top-2 right-2 p-1 text-warm-dim hover:text-warm-fg cursor-pointer rounded-full"
      >
        <X size={14} />
      </button>
    </div>
  );
}
