'use strict';

const PRODUCT_ID = '3d7c76cf-0b13-423e-be2f-c472982f6cfd';
const publishedTranslation = {
  item_id: PRODUCT_ID,
  locale: 'bn',
  name: 'আরং স্ট্যান্ডার্ডাইজড মিল্ক ৫০০ মিলি',
  description: null,
  origin: null,
  search_terms: [],
  details: null,
  review_status: 'published',
};

const originalFetch = globalThis.fetch;
if (typeof originalFetch !== 'function') {
  throw new Error('The deterministic Supabase fixture requires Node.js global fetch.');
}

// WHATWG URL serializes IPv6 loopback hostnames with brackets (`[::1]`).
const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]']);
const LOCAL_SUPABASE_API_PORT = '54321';
let configuredLocalSupabaseOrigin = null;
{
  const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  if (configuredUrl) {
    try {
      const parsed = new URL(configuredUrl);
      if (LOOPBACK_HOSTNAMES.has(parsed.hostname)) configuredLocalSupabaseOrigin = parsed.origin;
    } catch {
      // Ignore malformed optional configuration; the default local API port still applies.
    }
  }
}

function isLocalSupabaseApiRequest(url) {
  if (!LOOPBACK_HOSTNAMES.has(url.hostname)) return false;
  return url.port === LOCAL_SUPABASE_API_PORT || url.origin === configuredLocalSupabaseOrigin;
}

globalThis.fetch = async function fixtureSupabaseFetch(input, init) {
  let url;
  try {
    url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  } catch {
    return originalFetch(input, init);
  }

  if (url.hostname === 'notfair-fixture.invalid' && url.pathname === '/api/seo/content') {
    return new Response(JSON.stringify({ posts: [] }), {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }

  if (url.hostname.endsWith('.supabase.co') && !url.pathname.startsWith('/rest/v1/')) {
    return new Response(JSON.stringify({
      code: 'PGRST000',
      details: null,
      hint: null,
      message: 'Deterministic storefront fixture: unsupported Supabase service request.',
    }), {
      status: 400,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }

  if (isLocalSupabaseApiRequest(url) && !url.pathname.startsWith('/rest/v1/')) {
    return new Response(JSON.stringify({
      code: 'PGRST000',
      details: null,
      hint: null,
      message: 'Deterministic storefront fixture: unsupported local service request.',
    }), {
      status: 400,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }

  if (!url.pathname.startsWith('/rest/v1/')) {
    return originalFetch(input, init);
  }

  if (url.pathname === '/rest/v1/item_translations') {
    const itemFilter = url.searchParams.get('item_id') || '';
    const localeFilter = url.searchParams.get('locale');
    const reviewFilter = url.searchParams.get('review_status');
    const isRequestedPublishedFixture = itemFilter.includes(PRODUCT_ID)
      && localeFilter === 'eq.bn'
      && reviewFilter === 'eq.published';

    return new Response(JSON.stringify(isRequestedPublishedFixture ? [publishedTranslation] : []), {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'content-range': isRequestedPublishedFixture ? '0-0/1' : '*/0',
        'cache-control': 'no-store',
      },
    });
  }

  return new Response(JSON.stringify({
    code: 'PGRST000',
    details: null,
    hint: null,
    message: 'Deterministic storefront fixture: unsupported Supabase REST request.',
  }), {
    status: 400,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
};
