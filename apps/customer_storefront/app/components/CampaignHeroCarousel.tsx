'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { withLocale, type Locale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
import { EverydayArtwork, EveningArtwork } from './CampaignHeroArtwork';
import styles from './CampaignHeroCarousel.module.css';

const AUTOPLAY_QUERY = '(prefers-reduced-motion: no-preference)';
const DWELL_MS = 7000;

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
  return <InteractiveHero locale={locale}/>;
}

function InteractiveHero({ locale }: { locale: Locale }) {
  const bn = locale === 'bn';
  const [active, setActive] = useState(0);
  const [hasRotated, setHasRotated] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  // Pointer intent is captured before focus pauses rotation; keyboard activation
  // uses the current paused state and can explicitly resume.
  const pointerPauseIntent = useRef<boolean | null>(null);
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
      setHasRotated(true);
      setActive(1 - active);
    }, DWELL_MS);
    return () => window.clearTimeout(timeout);
  }, [active, playing]);

  function select(index: number) {
    setPaused(true);
    if (index !== active) setHasRotated(true);
    setActive(index);
  }

  const dict = getDictionary(locale);
  const names = bn ? ['নিত্যদিনের বাজার', 'সন্ধ্যার বাজার'] : ['Everyday essentials', 'Evening delivery'];

  return (
    <div
      className={styles.carousel}
      role="group"
      aria-label={bn ? 'বিশেষ আয়োজন' : 'Featured campaigns'}
      aria-roledescription={bn ? 'ক্যারোসেল' : 'carousel'}
      onFocusCapture={() => setPaused(true)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className={styles.controls}>
        <button type="button" data-rotation-control className={styles.control}
          disabled={!canAuto}
          onPointerDown={() => { pointerPauseIntent.current = !paused; }}
          onPointerCancel={() => { pointerPauseIntent.current = null; }}
          onKeyDown={() => { pointerPauseIntent.current = null; }}
          onClick={() => {
            setPaused(pointerPauseIntent.current ?? !paused);
            pointerPauseIntent.current = null;
          }}>
          <span className={styles.srOnly}>{paused || !canAuto ? (bn ? 'চালু করুন' : 'Play') : (bn ? 'বিরতি' : 'Pause')}</span>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
            {paused || !canAuto ? <path d="M4 2L14 8 4 14Z"/> : <path d="M3 2H6V14H3ZM10 2H13V14H10Z"/>}
          </svg>
        </button>
        {names.map((name, index) => (
          <button key={name} type="button" className={styles.control} aria-pressed={active === index} aria-label={bn ? `দেখুন: ${name}` : `Show ${name}`}
            onClick={() => select(index)}><span className={styles.dot}/></button>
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
        <div className={styles.track} data-active={active} data-rotated={hasRotated}>
          <div className={styles.slide} role="group" aria-label={names[0]} aria-hidden={active !== 0} inert={active !== 0}>
            <div className={styles.day + ' ' + styles.scene + ' campaign-feature'}>
              <EverydayArtwork/>
              <div className={styles.copy}>
                <p className={styles.eyebrow}>{bn ? 'লাকি স্টোর · ১৯৪৭' : 'Your neighborhood grocer · Est. 1947'}</p>
                <h1 id="campaign-hero-title">{dict.campaign.headline}</h1>
                <p>{dict.campaign.subtitleShort}</p>
                <div className={styles.actions}>
                  <Link className={styles.cta} href={withLocale('/category', locale)} data-cro="hero-primary-cta" data-cro-slide="everyday">{dict.campaign.primaryCta}</Link>
                  <Link className={styles.secondary} href={withLocale('/delivery', locale)} data-cro="hero-delivery-eligibility" data-cro-slide="everyday">{dict.campaign.deliveryCta} <span aria-hidden="true">↗</span></Link>
                </div>
              </div>
            </div>
          </div>
          <div className={styles.slide} role="group" aria-label={names[1]} aria-hidden={active !== 1} inert={active !== 1}>
            <div className={styles.night + ' ' + styles.scene}>
              {hasRotated && <EveningArtwork/>}
              <div className={styles.copy}>
                <p className={styles.eyebrow}>{bn ? 'লাকি স্টোর · ১৯৪৭' : 'Lucky Store · Since 1947'}</p>
                <h2>{bn ? 'সন্ধ্যার বাজার, আপনার দরজায়।' : 'Your evening. Delivered.'}</h2>
                <p>{bn ? 'ঘরের প্রয়োজনীয় পণ্য, আপনার কাছেই।' : 'Everyday essentials, closer to home.'}</p>
                <div className={styles.actions}>
                  <Link className={styles.cta} href={withLocale('/category', locale)} data-cro="hero-primary-cta" data-cro-slide="evening">{bn ? 'বাজার করুন' : 'Explore groceries'}</Link>
                  <Link className={styles.secondary} href={withLocale('/delivery', locale)} data-cro="hero-delivery-eligibility" data-cro-slide="evening">{dict.campaign.deliveryCta} <span aria-hidden="true">↗</span></Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
