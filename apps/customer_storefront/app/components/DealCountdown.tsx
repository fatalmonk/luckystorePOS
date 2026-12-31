'use client';

import React, { useState, useEffect, useCallback } from 'react';

export interface DealTimeResponse {
  endTime: string;
  serverTime?: string;
  dealTitle?: string;
}

export interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

import type { Locale } from '../lib/i18n/config';
import { toBengaliNumerals } from '../lib/i18n/config';

export interface DealCountdownProps {
  workerUrl?: string;
  initialEndTime?: string;
  className?: string;
  onExpire?: () => void;
  locale?: Locale;
}

function isValidDealDate(value: string): boolean {
  return !Number.isNaN(new Date(value).getTime());
}

/**
 * Calculates time remaining until a given target date ISO string.
 */
function calculateTimeLeft(targetIsoString: string, timeSkewMs = 0): TimeLeft {
  const targetTime = new Date(targetIsoString).getTime();
  const now = Date.now() + timeSkewMs;
  const diff = targetTime - now;

  if (isNaN(targetTime) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return { days, hours, minutes, seconds, isExpired: false };
}

function getSegmentLabels(locale: Locale): string[] {
  return locale === 'bn'
    ? ['দিন', 'ঘণ্টা', 'মিনিট', 'সেকেন্ড']
    : ['Days', 'Hrs', 'Min', 'Sec'];
}

/**
 * Layout-only reservation shown while a worker-verified expiry is loading.
 * It matches the real countdown footprint but intentionally renders no
 * countdown values or semantic <time> element.
 */
function DealCountdownPlaceholder({ locale, className }: { locale: Locale; className: string }) {
  return (
    <div
      data-testid="deal-countdown-placeholder"
      aria-hidden="true"
      className={`deal-countdown invisible flex min-w-0 max-w-full items-center gap-2 rounded-warm-card border px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3 ${className}`}
    >
      <span className="hidden text-xs font-extrabold uppercase tracking-wider text-warm-muted sm:inline">
        {locale === 'bn' ? 'বাকি আছে' : 'Ends in'}
      </span>
      <span className="flex min-w-0 items-center gap-1 font-mono text-center sm:gap-1.5">
        {getSegmentLabels(locale).map((label, index) => (
          <React.Fragment key={label}>
            {index > 0 && <span className="mb-4 text-xs font-black text-warm-muted" aria-hidden="true">:</span>}
            <span className="flex flex-col items-center">
              <span className="deal-countdown-value flex min-w-[28px] items-center justify-center rounded-warm-control px-1.5 py-1 text-xs font-black sm:min-w-[32px] sm:px-2 sm:text-sm">
                <span className="block h-4 w-[2ch] sm:h-5" />
              </span>
              <span className="mt-0.5 text-xs font-semibold uppercase leading-4 text-warm-muted">
                {label}
              </span>
            </span>
          </React.Fragment>
        ))}
      </span>
    </div>
  );
}

export function DealCountdown({
  workerUrl,
  initialEndTime,
  className = '',
  onExpire,
  locale = 'en',
}: DealCountdownProps) {
  const endpoint = workerUrl || process.env.NEXT_PUBLIC_DEAL_TIMER_WORKER_URL;
  const [targetEndTime, setTargetEndTime] = useState<string | null>(
    initialEndTime && isValidDealDate(initialEndTime) ? initialEndTime : null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => !targetEndTime && Boolean(endpoint));
  const [timeSkewMs, setTimeSkewMs] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(() =>
    targetEndTime ? calculateTimeLeft(targetEndTime, 0) : null,
  );

  // Fetch accurate promotion end-time from Cloudflare Worker edge function
  const fetchEdgePromotionTime = useCallback(async () => {
    if (!endpoint) {
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });

      if (response.ok) {
        const data: DealTimeResponse = await response.json();
        if (typeof data.endTime === 'string' && isValidDealDate(data.endTime)) {
          let nextSkewMs = 0;
          if (data.serverTime) {
            const serverMs = new Date(data.serverTime).getTime();
            const clientMs = Date.now();
            if (!isNaN(serverMs)) {
              nextSkewMs = serverMs - clientMs;
              setTimeSkewMs(nextSkewMs);
            }
          }
          setTargetEndTime(data.endTime);
          setTimeLeft(calculateTimeLeft(data.endTime, nextSkewMs));
        }
      }
    } catch {
      // Ignore worker errors and render nothing unless a verified expiry exists.
    } finally {
      setIsLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    fetchEdgePromotionTime();
  }, [fetchEdgePromotionTime]);

  // Main tick timer loop (only when a verified expiry exists)
  useEffect(() => {
    if (!targetEndTime) return;
    const updateCountdown = () => {
      const remaining = calculateTimeLeft(targetEndTime, timeSkewMs);
      setTimeLeft(remaining);

      if (remaining.isExpired && onExpire) {
        onExpire();
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [targetEndTime, timeSkewMs, onExpire]);

  if (!targetEndTime) {
    return isLoading ? <DealCountdownPlaceholder locale={locale} className={className} /> : null;
  }

  const currentTime = timeLeft ?? calculateTimeLeft(targetEndTime, timeSkewMs);

  if (currentTime.isExpired) {
    return (
      <div className={`deal-countdown rounded-[18px] border p-4 text-center ${className}`}>
        <p className="text-xs font-black uppercase tracking-wider text-warm-fg">
          {locale === 'bn' ? 'অফার শেষ হয়েছে' : 'Deal ended'}
        </p>
        <p className="mt-1 text-xs font-medium text-warm-muted">
          {locale === 'bn' ? 'পরবর্তী সাপ্তাহিক অফারের জন্য অপেক্ষা করুন।' : 'Check back for the next weekly offer.'}
        </p>
      </div>
    );
  }

  const labels = getSegmentLabels(locale);
  const values = [currentTime.days, currentTime.hours, currentTime.minutes, currentTime.seconds]
    .map((value) => String(value).padStart(2, '0'))
    .map((value) => (locale === 'bn' ? toBengaliNumerals(value) : value));
  const timeSegments = labels.map((label, index) => [label, values[index]]);

  return (
    <div
      className={`deal-countdown flex min-w-0 max-w-full items-center gap-2 rounded-warm-card border px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3 ${className}`}
    >
      <span className="hidden text-xs font-extrabold uppercase tracking-wider text-warm-muted sm:inline">
        {locale === 'bn' ? 'বাকি আছে' : 'Ends in'}
      </span>
      <time
        dateTime={targetEndTime}
        aria-label={`${currentTime.days} days, ${currentTime.hours} hours, ${currentTime.minutes} minutes, ${currentTime.seconds} seconds remaining`}
        className="flex min-w-0 items-center gap-1 font-mono text-center sm:gap-1.5"
      >
        {timeSegments.map(([label, value], index) => (
          <React.Fragment key={String(label)}>
            {index > 0 && <span className="mb-4 text-xs font-black text-warm-muted" aria-hidden="true">:</span>}
            <span className="flex flex-col items-center">
              <span className="deal-countdown-value min-w-[28px] rounded-warm-control px-1.5 py-1 text-xs font-black sm:min-w-[32px] sm:px-2 sm:text-sm">
                {value}
              </span>
              <span className="mt-0.5 text-xs font-semibold uppercase leading-4 text-warm-muted">
                {label}
              </span>
            </span>
          </React.Fragment>
        ))}
      </time>
    </div>
  );
}
