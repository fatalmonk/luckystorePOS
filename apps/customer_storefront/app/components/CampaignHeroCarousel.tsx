'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { withLocale, type Locale } from '../lib/i18n/config';
import { cloudflareImageSources } from '../lib/image-loader';
import styles from './CampaignHeroCarousel.module.css';

const AUTOPLAY_QUERY = '(min-width: 768px) and (prefers-reduced-motion: no-preference)';
const DWELL_MS = 6000;

function subscribeMedia(callback: () => void) {
  const media = window.matchMedia(AUTOPLAY_QUERY);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function subscribeVisibility(callback: () => void) {
  document.addEventListener('visibilitychange', callback);
  return () => document.removeEventListener('visibilitychange', callback);
}

const serverFalse = () => false;

export function CampaignHeroCarousel({ children, locale, enabled }: {
  children: ReactNode;
  locale: Locale;
  enabled: boolean;
}) {
  if (!enabled) return <>{children}</>;
  return <InteractiveHero locale={locale}>{children}</InteractiveHero>;
}

function InteractiveHero({ children, locale }: { children: ReactNode; locale: Locale }) {
  const bn = locale === 'bn';
  const [active, setActive] = useState(0);
  const [visitedTea, setVisitedTea] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const canAuto = useSyncExternalStore(subscribeMedia, () => window.matchMedia(AUTOPLAY_QUERY).matches, serverFalse);
  const pageVisible = useSyncExternalStore(subscribeVisibility, () => !document.hidden, serverFalse);
  const playing = canAuto && pageVisible && visible && !paused && !hovered;

  useEffect(() => {
    if (!viewport.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.25), { threshold: 0.25 });
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timeout = window.setTimeout(() => {
      if (active === 0) setVisitedTea(true);
      setActive(1 - active);
    }, DWELL_MS);
    return () => window.clearTimeout(timeout);
  }, [active, playing]);

  function select(index: number) {
    setPaused(true);
    if (index === 1) setVisitedTea(true);
    setActive(index);
  }

  const teaImage = cloudflareImageSources('/images/tea-time.webp', [480, 800], 75);
  const names = bn ? ['নিত্যদিনের বাজার', 'চায়ের সময়'] : ['Everyday essentials', 'Tea time favourites'];

  return (
    <div
      role="group"
      aria-label={bn ? 'বিশেষ আয়োজন' : 'Featured campaigns'}
      aria-roledescription={bn ? 'ক্যারোসেল' : 'carousel'}
      onFocusCapture={(event) => {
        // Stop rotation when focus enters the carousel. The rotation control
        // is exempt so its click can explicitly resume without a focus race.
        if (!(event.target as HTMLElement).closest('[data-rotation-control]')) setPaused(true);
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className={styles.controls}>
        <button type="button" data-rotation-control className={styles.control}
          disabled={!canAuto} onClick={() => setPaused((value) => !value)}>
          {paused || !canAuto ? (bn ? 'চালু করুন' : 'Play') : (bn ? 'বিরতি' : 'Pause')}
        </button>
        {names.map((name, index) => (
          <button key={name} type="button" className={styles.control} aria-pressed={active === index} aria-label={bn ? `দেখুন: ${name}` : `Show ${name}`}
            onClick={() => select(index)}>{name}</button>
        ))}
      </div>
      <div
        ref={viewport}
        className={styles.viewport}
        onTouchStart={(event) => {
          if ((event.target as HTMLElement).closest('input, textarea, select, button, a')) return;
          const touch = event.touches[0];
          if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          const end = event.changedTouches[0];
          if (!start || !end) return;
          const dx = end.clientX - start.x;
          const dy = end.clientY - start.y;
          if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) select(dx < 0 ? 1 : 0);
        }}
      >
        <div className={styles.track} data-active={active}>
          <div className={styles.slide} role="group" aria-label={names[0]} aria-hidden={active !== 0} inert={active !== 0}>
            {children}
          </div>
          <div className={styles.slide} role="group" aria-label={names[1]} aria-hidden={active !== 1} inert={active !== 1}>
            <div className={styles.tea}>
              {visitedTea && (
                // eslint-disable-next-line @next/next/no-img-element -- Reuse existing responsive CDN variants without preloading.
                <img src={teaImage.src} srcSet={teaImage.srcSet}
                  sizes="(max-width: 639px) 100vw, 65vw" width={1600} height={538}
                  alt="" loading="lazy" decoding="async" fetchPriority="low" className={styles.art} />
              )}
              <div className={styles.shade} aria-hidden="true" />
              <div className={styles.copy}>
                <p className={styles.eyebrow}>{bn ? 'লাকি স্টোর · ১৯৪৭' : 'Lucky Store · Since 1947'}</p>
                <h2>{names[1]}</h2>
                <p>{bn ? 'বিস্কুট, চা, দুধ ও আরও অনেক কিছু' : 'Biscuits, tea, milk and more.'}</p>
                <Link className={styles.cta} href={withLocale('/category/tea-and-coffee', locale)}
                  tabIndex={active === 1 ? undefined : -1}>
                  {bn ? 'বাজার করুন' : 'Shop tea & coffee'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
