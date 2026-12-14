'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { withLocale, type Locale } from '../lib/i18n/config';
import { getDictionary } from '../lib/i18n/dictionaries';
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

export function CampaignHeroCarousel({ children, locale, enabled, searchFocused = false }: {
  children: ReactNode;
  locale: Locale;
  enabled: boolean;
  searchFocused?: boolean;
}) {
  if (!enabled) return <>{children}</>;
  return <InteractiveHero locale={locale} searchFocused={searchFocused}/>;
}

function InteractiveHero({ locale, searchFocused }: { locale: Locale; searchFocused: boolean }) {
  const dict = getDictionary(locale);
  const copy = dict.campaign.carousel;
  const names = [copy.everyday, copy.evening];
  const [active, setActive] = useState(0);
  const [announcement, setAnnouncement] = useState('');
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
  const playing = canAuto && pageVisible && visible && !paused && !hovered && !searchFocused;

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
      setAnnouncement('');
      setActive(1 - active);
    }, DWELL_MS);
    return () => window.clearTimeout(timeout);
  }, [active, playing]);

  function select(index: number) {
    setPaused(true);
    if (index !== active) setHasRotated(true);
    setActive(index);
    setAnnouncement(copy.selected.replace('{name}', names[index]));
  }


  return (
    <div
      className={styles.carousel}
      role="group"
      aria-label={copy.label}
      aria-roledescription={copy.role}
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
          <span className={styles.srOnly}>{paused || !canAuto ? copy.play : copy.pause}</span>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
            {paused || !canAuto ? <path d="M4 2L14 8 4 14Z"/> : <path d="M3 2H6V14H3ZM10 2H13V14H10Z"/>}
          </svg>
        </button>
        {names.map((name, index) => (
          <button key={name} type="button" className={styles.control} aria-pressed={active === index} aria-label={copy.show.replace('{name}', name)}
            onClick={() => select(index)}><span className={styles.dot}/></button>
        ))}
      </div>
      <span className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
      <div
        ref={viewport}
        className={styles.viewport}
        onTouchStart={(event) => {
          touchStart.current = null;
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
              {/* eslint-disable-next-line @next/next/no-img-element -- Local responsive hero art preserves alpha and bypasses Next image optimization. */}
              <img className={styles.heroImage} src="/images/hero-everyday-800.webp" srcSet="/images/hero-everyday-400.webp 400w, /images/hero-everyday-600.webp 600w, /images/hero-everyday-800.webp 800w, /images/hero-everyday-1200.webp 1200w" sizes="(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 800px" width={1672} height={941} alt="" loading="eager" fetchPriority="high" decoding="async"/>
              <div className={styles.copy}>
                <h2>{dict.campaign.headline}</h2>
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
              {hasRotated ? (
                // eslint-disable-next-line @next/next/no-img-element -- Local responsive hero art is deferred until the evening slide is first selected.
                <img className={styles.heroImage} src="/images/hero-evening-800.webp" srcSet="/images/hero-evening-400.webp 400w, /images/hero-evening-600.webp 600w, /images/hero-evening-800.webp 800w, /images/hero-evening-1200.webp 1200w" sizes="(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 800px" width={1672} height={941} alt="" loading="eager" decoding="async"/>
              ) : <div className={styles.heroImagePlaceholder} aria-hidden="true"/>}
              <div className={styles.copy}>
                <h2>{copy.eveningHeadline}</h2>
                <p>{copy.eveningSubtitle}</p>
                <div className={styles.actions}>
                  <Link className={styles.cta} href={withLocale('/category', locale)} data-cro="hero-primary-cta" data-cro-slide="evening">{copy.eveningCta}</Link>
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
