import React from 'react';
import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Bricolage_Grotesque, Manrope } from 'next/font/google';
import './globals.css';
import { PullToRefresh } from './components/PullToRefresh';
import { DeferredClientWidgets } from './components/DeferredClientWidgets';
import { WebMCPInit } from './components/WebMCPInit';
import { ShieldCheck } from '@phosphor-icons/react/dist/ssr/ShieldCheck';
import { ToastProvider } from './components/Toast';
import { CartProvider } from './components/CartProvider';
import { CartSheetProvider } from './components/providers/CartSheetProvider';
import { AuthProvider } from './components/providers/AuthProvider';
import { ThemeProvider } from './components/providers/ThemeProvider';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from '@vercel/analytics/next';
import { getDeliveryShippingServiceSchema, getMerchantReturnPolicies } from './lib/deliveryData';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-bricolage',
  display: 'swap',
  preload: true,
});

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
  preload: true,
});

export const metadata: Metadata = {
  title: {
    default: 'Lucky Store | Online Grocery & Daily Bazaar in Chattogram',
    template: '%s | Lucky Store',
  },
  description:
    'Order groceries and daily bazaar essentials online from Lucky Store in Chattogram. Free delivery on ৳500+ within our delivery area, with Cash on Delivery.',
  keywords: [
    'online grocery chattogram',
    'daily bazaar chattogram',
    'grocery store chawkbazar',
    'home delivery grocery bd',
    'cash on delivery grocery',
  ],
  authors: [{ name: 'Lucky Store' }],
  creator: 'Lucky Store',
  metadataBase: new URL('https://www.luckystore1947.com'),
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: '48x48' },
      { url: '/favicon-48x48.png?v=2', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-32x32.png?v=2', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192x192.png?v=2', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png?v=2', sizes: '512x512', type: 'image/png' },
      { url: '/favicon.svg?v=2', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png?v=2',
  },
  openGraph: {
    type: 'website',
    locale: 'en_BD',
    url: '/',
    siteName: 'Lucky Store',
    title: 'Lucky Store | Online Grocery & Daily Bazaar in Chattogram',
    description:
      'Order groceries and daily bazaar essentials online from Lucky Store in Chattogram. Free delivery on ৳500+ within our delivery area, with Cash on Delivery.',
    images: [
      {
        url: '/lucky-store-social-share-v2.png',
        width: 1200,
        height: 630,
        alt: 'Lucky Store online grocery and daily bazaar in Chattogram',
      },
    ],
  },
  category: 'grocery',
  classification: 'Business',
  referrer: 'origin-when-cross-origin',
  generator: 'Next.js',
  manifest: '/manifest.webmanifest',
  twitter: {
    card: 'summary_large_image',
    title: 'Lucky Store | Online Grocery & Daily Bazaar in Chattogram',
    description:
      'Order groceries and daily bazaar essentials online from Lucky Store in Chattogram. Free delivery on ৳500+ within our delivery area, with Cash on Delivery.',
    images: [
      {
        url: '/lucky-store-social-share-v2.png',
        alt: 'Lucky Store online grocery and daily bazaar in Chattogram',
      },
    ],
    creator: '@luckystore1947',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Lucky Store',
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    'fb:app_id': '842610775238413',
    'google-site-verification': '10811156927444855134',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0B0D' },
  ],
};

/** Wraps storefront pages with the HTML document, shared providers, metadata, and analytics scripts. */
export default function RootLayoutDocument({
  children,
  lang,
  extraClassName = '',
}: Readonly<{
  children: React.ReactNode;
  lang: 'en' | 'bn';
  extraClassName?: string;
}>) {
  return (
    <html lang={lang} suppressHydrationWarning data-scroll-behavior="smooth" className={`${bricolage.variable} ${manrope.variable} ${extraClassName}`.trim()}>
      <head>
        <link rel="dns-prefetch" href="https://images.luckystore1947.com" />
        {extraClassName.includes('font-bengali') ? (
          <link rel="preload" href="/fonts/noto-sans-bengali.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        ) : null}
        <meta name="theme-color" content="#0B0B0D" />
        <meta name="facebook-domain-verification" content="9jw1hn1oghfyjbs41ymolt13tkd7hi" />
        <script
          data-cfasync="false"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('lucky-theme');if(t==='dark'){document.documentElement.dataset.theme='dark';document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': ['Store', 'GroceryStore', 'Organization'],
              '@id': 'https://www.luckystore1947.com/#organization',
              name: 'Lucky Store',
              alternateName: ['Lucky Store 1947', 'Lucky Store Chattogram'],
              description: 'Lucky Store has served the Chattogram community since 1947. Visit our supermarket at 665 Percival Hill Road, Emdad Park, Chawkbazar for everyday groceries, pantry staples, snacks, drinks, and household essentials. Shop in store or order through our website for local delivery within our service area.',
              url: 'https://www.luckystore1947.com',
              logo: {
                '@type': 'ImageObject',
                url: 'https://www.luckystore1947.com/logo-main.png',
                width: '512',
                height: '512',
              },
              image: 'https://www.luckystore1947.com/lucky-store-social-share-v2.png',
              telephone: '+8801731944544',
              email: 'hello@luckystore1947.com',
              foundingDate: '1947',
              currenciesAccepted: 'BDT',
              knowsAbout: [
                'Grocery delivery in Chattogram',
                'Chawkbazar daily bazaar essentials',
                'Pantry staples and spices',
                'Edible oil and pure ghee',
                'Ispahani and packaged tea blends',
                'Aarong dairy and milk',
              ],
              hasMap: 'https://www.google.com/maps?cid=10553278394662472576',
              areaServed: {
                '@type': 'GeoCircle',
                geoMidpoint: {
                  '@type': 'GeoCoordinates',
                  latitude: '22.35500093723366',
                  longitude: '91.83628930715629',
                },
                geoRadius: '1000',
              },
              openingHoursSpecification: {
                '@type': 'OpeningHoursSpecification',
                dayOfWeek: [
                  'Monday',
                  'Tuesday',
                  'Wednesday',
                  'Thursday',
                  'Friday',
                  'Saturday',
                  'Sunday',
                ],
                opens: '09:00',
                closes: '00:30',
              },
              address: {
                '@type': 'PostalAddress',
                streetAddress: '665 Percival Hill Road, Emdad Park, Chawkbazar',
                addressLocality: 'Chattogram',
                addressRegion: 'Chattogram Division',
                postalCode: '4203',
                addressCountry: 'BD',
              },
              geo: {
                '@type': 'GeoCoordinates',
                latitude: '22.35500093723366',
                longitude: '91.83628930715629',
              },
              hasMerchantReturnPolicy: getMerchantReturnPolicies(),
              hasShippingService: getDeliveryShippingServiceSchema(),
              sameAs: [
                'https://facebook.com/luckystore1947',
                'https://instagram.com/luckystore1947',
                'https://wa.me/8801731944544',
                'https://www.google.com/maps?cid=10553278394662472576',
              ],
            }),
          }}
        />
      </head>
      <body className="antialiased font-body" suppressHydrationWarning>
        <a
          href="#main-content"
          className="fixed left-3 top-3 z-[100] inline-flex min-h-11 -translate-y-[calc(100%+0.75rem)] items-center rounded-warm-control bg-warm-accent px-4 py-2 text-sm font-bold text-black opacity-0 shadow-lg transition-transform focus:translate-y-0 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-warm-fg motion-reduce:transition-none"
        >
          {lang === 'bn' ? 'মূল বিষয়বস্তুতে যান' : 'Skip to main content'}
        </a>
        <Script id="google-consent-default" strategy="beforeInteractive" data-cfasync="false">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = gtag;
            gtag('consent', 'default', {
              ad_storage: 'denied',
              ad_user_data: 'denied',
              ad_personalization: 'denied',
              analytics_storage: 'denied',
              wait_for_update: 500
            });
            gtag('set', 'ads_data_redaction', true);

            try {
              if (localStorage.getItem('lucky-analytics-consent') === 'granted') {
                gtag('consent', 'update', {
                  ad_storage: 'denied',
                  ad_user_data: 'denied',
                  ad_personalization: 'denied',
                  analytics_storage: 'granted'
                });
              }
            } catch (error) {
              // Storage can be unavailable in privacy-restricted browsers.
            }
          `}
        </Script>
        {/* Google Analytics — consolidated with Cloudflare Zaraz to avoid redundant 173 KiB script when Zaraz is active */}
        <Script id="gtag-init" strategy="lazyOnload">
          {`
            var consentStorageKey = 'lucky-analytics-consent';
            var getAnalyticsChoice = function(){
              try { return localStorage.getItem(consentStorageKey); } catch (error) { return null; }
            };
            var loadGtag = function(){
              if (getAnalyticsChoice() !== 'granted') return;
              if (document.querySelector('script[data-lucky-gtag]')) return;
              if (window.zaraz || window.google_tag_manager || window.luckyGtmLoading || window.luckyGtmLoaded) {
                // Cloudflare Zaraz is active at edge; skip direct gtag.js download
                return;
              }
              var script = document.createElement('script');
              script.async = true;
              script.src = 'https://www.googletagmanager.com/gtag/js?id=G-K5JLJNSW6D';
              script.dataset.luckyGtag = 'true';
              script.setAttribute('data-cfasync', 'false');
              script.onload = function(){
                gtag('js', new Date());
                gtag('config', 'G-K5JLJNSW6D');
              };
              document.head.appendChild(script);
            };
            window.luckyLoadGoogleAnalytics = loadGtag;
            var scheduleGtag = function(){
              window.setTimeout(loadGtag, 3000);
            };
            if (getAnalyticsChoice() === 'granted' && 'requestIdleCallback' in window) {
              window.requestIdleCallback(scheduleGtag, { timeout: 5000 });
            } else if (getAnalyticsChoice() === 'granted') {
              scheduleGtag();
            }
          `}
        </Script>
        <button type="button" popoverTarget="lucky-consent-banner"
          className="home-privacy-toggle fixed bottom-4 left-1 z-[51] hidden min-h-14 w-16 flex-col items-center justify-center gap-1 rounded-xl bg-warm-surface text-xs font-semibold text-warm-fg hover:bg-warm-image-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-warm-fg">
          <ShieldCheck size={20} aria-hidden="true" />
          {lang === 'bn' ? 'গোপনীয়তা' : 'Privacy'}
        </button>
        <div
          id="lucky-consent-banner"
          role="region"
          aria-labelledby="lucky-consent-title"
          aria-describedby="lucky-consent-description"
          hidden
          className="fixed inset-x-3 bottom-20 z-[80] mx-auto max-w-xl rounded-[var(--radius-md)] border border-warm-border bg-warm-surface p-3 text-warm-fg sm:bottom-6 sm:p-4"
        >
          <p id="lucky-consent-title" className="sr-only">
            {lang === 'bn' ? 'গোপনীয়তা সংক্রান্ত পছন্দ' : 'Your privacy choices'}
          </p>
          <p id="lucky-consent-description" className="text-sm leading-5 text-warm-muted">
            {lang === 'bn'
              ? 'আপনার অনুমতি পেলে Google Analytics ও Meta Pixel দিয়ে সাইটের ব্যবহার বিশ্লেষণ করি। ব্যক্তিগত পছন্দ অনুযায়ী বিজ্ঞাপন বন্ধ থাকে।'
              : 'With your permission, we use Google Analytics and Meta Pixel to measure site traffic. Ad personalization stays off.'}
          </p>
          <div className="flex gap-4 text-sm font-semibold underline underline-offset-2">
            <a href="/privacy" className="inline-flex min-h-11 min-w-11 items-center justify-center">
              {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy policy'}
            </a>
            <a href={lang === 'bn' ? '/bn/terms' : '/terms'} className="inline-flex min-h-11 min-w-11 items-center justify-center">
              {lang === 'bn' ? 'শর্তাবলি' : 'Terms'}
            </a>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              id="lucky-consent-reject"
              type="button"
              className="min-h-11 rounded-full border border-warm-muted px-2 py-2 text-sm font-semibold hover:bg-warm-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-fg"
            >
              {lang === 'bn' ? 'অনুমতি দেব না' : 'Reject analytics'}
            </button>
            <button
              id="lucky-consent-accept"
              type="button"
              className="min-h-11 rounded-full border border-warm-muted px-2 py-2 text-sm font-semibold hover:bg-warm-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-fg"
            >
              {lang === 'bn' ? 'অনুমতি দিন' : 'Accept analytics'}
            </button>
          </div>
        </div>
        <Script id="google-consent-ui" strategy="afterInteractive">
          {`
            (function () {
              var storageKey = 'lucky-analytics-consent';
              var banner = document.getElementById('lucky-consent-banner');
              var accept = document.getElementById('lucky-consent-accept');
              var reject = document.getElementById('lucky-consent-reject');
              if (!banner || !accept || !reject) return;

              var readChoice = function () {
                try { return localStorage.getItem(storageKey); } catch (error) { return null; }
              };
              var saveChoice = function (value) {
                try { localStorage.setItem(storageKey, value); } catch (error) {}
              };
              var clearAnalyticsCookies = function () {
                var hostParts = location.hostname.split('.');
                var domains = ['', location.hostname];
                if (hostParts.length > 2) domains.push('.' + hostParts.slice(-2).join('.'));
                document.cookie.split(';').forEach(function (cookie) {
                  var name = cookie.split('=')[0].trim();
                  if (name === '_ga' || name.indexOf('_ga_') === 0 || name === '_fbp' || name === '_fbc') {
                    domains.forEach(function (domain) {
                      document.cookie = name + '=; Max-Age=0; path=/' + (domain ? '; domain=' + domain : '');
                    });
                  }
                });
              };
              var showBanner = function () {
                banner.hidden = false;
              };
              var hideBanner = function () {
                banner.hidden = true;
              };
              var pendingZarazConsent = null;
              var syncZarazConsent = function (analyticsStorage) {
                var consent = window.zaraz && window.zaraz.consent;
                if (consent && consent.APIReady) {
                  try {
                    consent.set({ onAw: analyticsStorage === 'granted' });
                    pendingZarazConsent = null;
                    return;
                  } catch (error) {}
                }
                pendingZarazConsent = analyticsStorage;
              };
              document.addEventListener('zarazConsentAPIReady', function () {
                if (pendingZarazConsent === null) return;
                var consent = window.zaraz && window.zaraz.consent;
                if (!consent) return;
                try {
                  consent.set({ onAw: pendingZarazConsent === 'granted' });
                  pendingZarazConsent = null;
                } catch (error) {}
              });
              var updateConsent = function (analyticsStorage) {
                window.gtag('consent', 'update', {
                  ad_storage: 'denied',
                  ad_user_data: 'denied',
                  ad_personalization: 'denied',
                  analytics_storage: analyticsStorage
                });
                syncZarazConsent(analyticsStorage);
              };
              var loadGoogleTagManager = function () {
                if (window.google_tag_manager || window.luckyGtmLoading || window.luckyGtmLoaded) return;
                window.luckyGtmLoading = true;
                window.dataLayer = window.dataLayer || [];
                window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
                var script = document.createElement('script');
                script.async = true;
                script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-PH4QHV3N';
                script.setAttribute('data-cfasync', 'false');
                script.onload = function () {
                  window.luckyGtmLoaded = true;
                  window.luckyGtmLoading = false;
                };
                script.onerror = function () {
                  window.luckyGtmLoading = false;
                };
                document.head.appendChild(script);
              };

              accept.addEventListener('click', function () {
                saveChoice('granted');
                updateConsent('granted');
                loadGoogleTagManager();
                if (window.luckyLoadGoogleAnalytics) window.luckyLoadGoogleAnalytics();
                if (window.luckyLoadMetaPixel) window.luckyLoadMetaPixel();
                hideBanner();
              });
              reject.addEventListener('click', function () {
                saveChoice('denied');
                updateConsent('denied');
                clearAnalyticsCookies();
                hideBanner();
              });

              var savedChoice = readChoice();
              if (savedChoice) hideBanner();
              else showBanner();
              if (savedChoice === 'granted' || savedChoice === 'denied') {
                updateConsent(savedChoice);
              }
              if (savedChoice === 'granted') {
                loadGoogleTagManager();
              }
              if (savedChoice === 'denied') clearAnalyticsCookies();
            })();
          `}
        </Script>
        <AuthProvider>
          <ThemeProvider>
            <CartProvider>
              <ToastProvider>
                <CartSheetProvider>
                  <PullToRefresh lang={lang} />
                  <div className="app-container">
                    {children}
                  </div>
                  <WebMCPInit />
                  <DeferredClientWidgets />
                </CartSheetProvider>
              </ToastProvider>
            </CartProvider>
          </ThemeProvider>
        </AuthProvider>
        {process.env.VERCEL === '1' ? <SpeedInsights /> : null}
        {process.env.VERCEL === '1' ? <Analytics /> : null}
      </body>
    </html>
  );
}
