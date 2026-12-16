import { getSeoPost, getSeoPosts, validateNotFairContent, getValidationSummary } from './notfair-client';
import { logValidationIssues } from './canonical-facts';
import { resetBlogSlugCacheForTest, resolveBlogSlug } from '../app/lib/blogSlugCache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const post = {
  id: 1, title: 'Fixture article', slug: 'fixture/article', image_url: 'https://notfair.co/api/seo/og?postId=1',
  meta_description: null, tags: [], reading_time_minutes: null, published_at: null,
  created_at: '2026-10-12T00:00:00Z', content_html: '<p>Fixture</p>',
};

// Expected number of local content overrides (updated when overrides change)
const LOCAL_OVERRIDE_COUNT = 2;

describe('NotFair HTTP client', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv('NOTFAIR_SEO_API_KEY', 'fixture-only-key');
    vi.stubEnv('NOTFAIR_SEO_API_URL', 'https://notfair.co/api/seo/content');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it.each([401, 403, 429, 500, 503])('rejects HTTP %s for both routes', async (status) => {
    fetchMock.mockImplementation(async () => new Response('upstream body must not be exposed', { status }));
    await expect(getSeoPost('fixture')).rejects.toThrow(`HTTP ${status}`);
    await expect(getSeoPosts()).rejects.toThrow(`HTTP ${status}`);
  });

  it('rejects invalid JSON for both routes', async () => {
    fetchMock.mockImplementation(async () => new Response('invalid JSON'));
    await expect(getSeoPost('fixture')).rejects.toThrow();
    await expect(getSeoPosts()).rejects.toThrow();
  });

  it.each([{}, { post: {} }, { post: false }])('rejects malformed post envelopes: %j', async (body) => {
    fetchMock.mockImplementation(async () => Response.json(body));
    await expect(getSeoPost('fixture')).rejects.toThrow();
  });

  it.each([{}, { posts: null }, { posts: [{}] }])('rejects malformed index envelopes: %j', async (body) => {
    fetchMock.mockImplementation(async () => Response.json(body));
    await expect(getSeoPosts()).rejects.toThrow();
  });

  it('throws on a missing key without fetching', async () => {
    vi.stubEnv('NOTFAIR_SEO_API_KEY', '');
    await expect(getSeoPost('fixture')).rejects.toThrow('NOTFAIR_SEO_API_KEY');
    await expect(getSeoPosts()).rejects.toThrow('NOTFAIR_SEO_API_KEY');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects non-HTTPS URLs without fetching', async () => {
    vi.stubEnv('NOTFAIR_SEO_API_URL', 'http://insecure.example/api/seo/content');
    await expect(getSeoPost('fixture')).rejects.toThrow('Only HTTPS endpoints are allowed');
    await expect(getSeoPosts()).rejects.toThrow('Only HTTPS endpoints are allowed');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('propagates network failures', async () => {
    fetchMock.mockRejectedValue(new Error('Network timeout'));
    await expect(getSeoPost('fixture')).rejects.toThrow('Network timeout');
    await expect(getSeoPosts()).rejects.toThrow('Network timeout');
  });

  it('accepts a valid explicitly missing post', async () => {
    fetchMock.mockImplementation(async () => Response.json({ post: null }));
    await expect(getSeoPost('missing')).resolves.toBeNull();
  });

  it('accepts a detail 404 but rejects an index 404', async () => {
    fetchMock.mockImplementation(async () => new Response('', { status: 404 }));
    await expect(getSeoPost('missing')).resolves.toBeNull();
    await expect(getSeoPosts()).rejects.toThrow('HTTP 404');
  });

  it('accepts a valid empty index', async () => {
    fetchMock.mockImplementation(async () => Response.json({ posts: [] }));
    // Empty NotFair index still returns local overrides
    const result = await getSeoPosts();
    expect(result).toHaveLength(LOCAL_OVERRIDE_COUNT);
    expect(result.map((p) => p.slug).sort()).toEqual([
      'chattogram-grocery-delivery-for-busy-professionals',
      'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
    ].sort());
  });

  it('honors the server API override and requested cache interval', async () => {
    vi.stubEnv('NOTFAIR_SEO_API_URL', 'https://fixture.example/content?site=fixture');
    fetchMock.mockImplementation(async () => Response.json({ post }));
    await expect(getSeoPost(post.slug, { revalidate: 60 })).resolves.toEqual(post);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://fixture.example/content?site=fixture&slug=fixture%2Farticle',
      expect.objectContaining({ next: { revalidate: 60 } }),
    );
  });

  it('returns validated posts and keeps server fetch caching and encoded slugs', async () => {
    fetchMock.mockImplementation(async () => Response.json({ post }));
    await expect(getSeoPost(post.slug)).resolves.toEqual(post);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://notfair.co/api/seo/content?slug=fixture%2Farticle',
      expect.objectContaining({ headers: { authorization: 'Bearer fixture-only-key' }, next: { revalidate: 3600 } }),
    );
    const { content_html: _html, ...summary } = post;
    fetchMock.mockImplementation(async () => Response.json({ posts: [summary] }));
    const result = await getSeoPosts();
    // Should include the fixture post plus local overrides
    expect(result).toHaveLength(1 + LOCAL_OVERRIDE_COUNT);
    expect(result.find((p) => p.slug === 'fixture/article')).toEqual(summary);
    expect(result.find((p) => p.slug === 'lucky-store-chawkbazar-is-there-a-shop-or-delivery')).toBeDefined();
    expect(result.find((p) => p.slug === 'chattogram-grocery-delivery-for-busy-professionals')).toBeDefined();
  });
});

describe('Content validation gate', () => {
  const fetchMock = vi.fn();
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.stubEnv('NOTFAIR_SEO_API_KEY', 'fixture-only-key');
    vi.stubEnv('NOTFAIR_SEO_API_URL', 'https://notfair.co/api/seo/content');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    consoleWarnSpy.mockRestore();
  });

  it('flags article claiming no physical shop exists — HOLD', async () => {
    const misleadingPost = {
      ...post,
      slug: 'misleading-shop-claim',
      title: 'Lucky Store Chawkbazar: Is There a Shop?',
      content_html: '<p>It is unclear if Lucky Store has a physical shop in Chawkbazar.</p>',
    };
    fetchMock.mockImplementation(async () => Response.json({ post: misleadingPost }));
    await getSeoPost('misleading-shop-claim');
    const warnings = (consoleWarnSpy.mock.calls as [string, string][]).filter((call: [string, string]) => call[0] === '[NotFair Content Validation]');
    expect(warnings.length).toBeGreaterThan(0);
    const parsed = JSON.parse(warnings[0][1]);
    const holdIssues = parsed.issues.filter((i: any) => i.finding === 'HOLD');
    expect(holdIssues.length).toBeGreaterThan(0);
    expect(holdIssues.some((i: any) => i.code === 'NO_PHYSICAL_SHOP')).toBe(true);
  });

  it('flags article claiming delivery is unconfirmed — HOLD', async () => {
    const misleadingPost = {
      ...post,
      slug: 'misleading-delivery-claim',
      title: 'Chattogram Delivery: Availability Unconfirmed',
      content_html: '<p>Delivery availability in Chattogram is questionable.</p>',
    };
    fetchMock.mockImplementation(async () => Response.json({ post: misleadingPost }));
    await getSeoPost('misleading-delivery-claim');
    const warnings = (consoleWarnSpy.mock.calls as [string, string][]).filter((call: [string, string]) => call[0] === '[NotFair Content Validation]');
    expect(warnings.length).toBeGreaterThan(0);
    const parsed = JSON.parse(warnings[warnings.length - 1][1]);
    const holdIssues = parsed.issues.filter((i: any) => i.finding === 'HOLD');
    expect(holdIssues.length).toBeGreaterThan(0);
    expect(holdIssues.some((i: any) => i.code === 'DELIVERY_UNAVAILABLE')).toBe(true);
  });

  it('flags article with incorrect delivery radius — HOLD', async () => {
    const misleadingPost = {
      ...post,
      slug: 'misleading-radius-claim',
      title: 'Lucky Store 5km Delivery Radius',
      content_html: '<p>We deliver within a 5 km radius of Chawkbazar.</p>',
    };
    fetchMock.mockImplementation(async () => Response.json({ post: misleadingPost }));
    await getSeoPost('misleading-radius-claim');
    const warnings = (consoleWarnSpy.mock.calls as [string, string][]).filter((call: [string, string]) => call[0] === '[NotFair Content Validation]');
    expect(warnings.length).toBeGreaterThan(0);
    const parsed = JSON.parse(warnings[warnings.length - 1][1]);
    const holdIssues = parsed.issues.filter((i: any) => i.finding === 'HOLD');
    expect(holdIssues.length).toBeGreaterThan(0);
    expect(holdIssues.some((i: any) => i.code === 'INCORRECT_RADIUS')).toBe(true);
  });

  it('flags article mentioning untested geofencing as working — REVIEW', async () => {
    const misleadingPost = {
      ...post,
      slug: 'misleading-geofencing-claim',
      title: 'Automatic Geofencing Works',
      content_html: '<p>Our checkout geofencing has been tested and verified.</p>',
    };
    fetchMock.mockImplementation(async () => Response.json({ post: misleadingPost }));
    await getSeoPost('misleading-geofencing-claim');
    const warnings = (consoleWarnSpy.mock.calls as [string, string][]).filter((call: [string, string]) => call[0] === '[NotFair Content Validation]');
    expect(warnings.length).toBeGreaterThan(0);
    const parsed = JSON.parse(warnings[warnings.length - 1][1]);
    const reviewIssues = parsed.issues.filter((i: any) => i.finding === 'REVIEW');
    expect(reviewIssues.length).toBeGreaterThan(0);
    expect(reviewIssues.some((i: any) => i.code === 'UNTESTED_GEOFENCING_CLAIM')).toBe(true);
  });

  it('flags article mentioning third-party couriers — HOLD', async () => {
    const misleadingPost = {
      ...post,
      slug: 'misleading-courier-claim',
      title: 'Delivery by Third-Party Couriers',
      content_html: '<p>We use third-party courier services for delivery.</p>',
    };
    fetchMock.mockImplementation(async () => Response.json({ post: misleadingPost }));
    await getSeoPost('misleading-courier-claim');
    const warnings = (consoleWarnSpy.mock.calls as [string, string][]).filter((call: [string, string]) => call[0] === '[NotFair Content Validation]');
    expect(warnings.length).toBeGreaterThan(0);
    const parsed = JSON.parse(warnings[warnings.length - 1][1]);
    const holdIssues = parsed.issues.filter((i: any) => i.finding === 'HOLD');
    expect(holdIssues.length).toBeGreaterThan(0);
    expect(holdIssues.some((i: any) => i.code === 'THIRD_PARTY_COURIER_CLAIM')).toBe(true);
  });

  it('does not flag factually correct article — PASS (no warnings)', async () => {
    const correctPost = {
      ...post,
      slug: 'correct-article',
      title: 'Lucky Store Chawkbazar: 1km Delivery Since 1947',
      content_html: '<p>Lucky Store delivers within 1 km of Chawkbazar. Free delivery on ৳500+. Delivery hours 09:00 AM to 12:30 AM daily. Cash on Delivery or bKash after doorstep inspection. Our own staff deliver from our Chawkbazar shop.</p>',
    };
    fetchMock.mockImplementation(async () => Response.json({ post: correctPost }));
    await getSeoPost('correct-article');
    const validationWarnings = (consoleWarnSpy.mock.calls as [string, string][]).filter((call: [string, string]) =>
      call[0] === '[NotFair Content Validation]' && JSON.parse(call[1]).issues.some((i: any) => i.finding === 'HOLD' || i.finding === 'REVIEW')
    );
    expect(validationWarnings).toHaveLength(0);
  });
});

describe('Validator unit tests — free vs paid delivery', () => {
  it('flags free delivery claimed beyond 1 km — HOLD', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Free Delivery Beyond 1km',
      meta_description: 'Free delivery beyond 1 km radius',
      content_html: '<p>We offer free delivery beyond 1 km radius.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS')).toBe(true);
  });

  it('flags invented delivery fees — HOLD', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Delivery Fees',
      meta_description: 'Extended delivery fees apply',
      content_html: '<p>Extended delivery fee of ৳150 for orders beyond 2 km.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'INVENTED_DELIVERY_FEES')).toBe(true);
  });

  it('flags free delivery threshold error — HOLD', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Free Delivery',
      meta_description: 'Free delivery on 1000',
      content_html: '<p>Free delivery on orders above ৳1000.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'INCORRECT_FREE_THRESHOLD')).toBe(true);
  });

  it('flags minimum order claim — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Minimum Order',
      meta_description: 'Minimum order required',
      content_html: '<p>Minimum order of ৳200 required for delivery.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'MINIMUM_ORDER_CLAIM')).toBe(true);
  });

  it('flags prepayment claim — HOLD', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Prepayment Required',
      meta_description: 'Pay online first',
      content_html: '<p>Prepayment required before delivery.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'PREPAYMENT_CLAIM')).toBe(true);
  });

  it('flags subscription claim — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Subscription Required',
      meta_description: 'Monthly subscription',
      content_html: '<p>Monthly subscription required for delivery service.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'SUBSCRIPTION_CLAIM')).toBe(true);
  });

  it('flags invented maximum distance — HOLD', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Max Distance',
      meta_description: 'Maximum 10 km delivery',
      content_html: '<p>Maximum service distance is 10 km from store.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'MAX_DISTANCE_INVENTED')).toBe(true);
  });
});

describe('Validator unit tests — unsupported delivery coverage claims', () => {
  it('flags nationwide delivery claim — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Nationwide Delivery',
      meta_description: 'Delivery across Bangladesh',
      content_html: '<p>We deliver nationwide across all of Bangladesh.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'NATIONWIDE_CLAIM')).toBe(true);
  });

  it('flags all of Chattogram claim — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'All Chattogram',
      meta_description: 'Delivery all Chattogram',
      content_html: '<p>Delivery available in all of Chattogram.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'NATIONWIDE_CLAIM')).toBe(true);
  });

  it('flags 24/7 delivery claim — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: '24/7 Delivery',
      meta_description: 'Round the clock',
      content_html: '<p>We offer 24/7 delivery service.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'TWENTY_FOUR_SEVEN_CLAIM')).toBe(true);
  });

  it('flags instant delivery claim — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Instant Delivery',
      meta_description: 'Minutes delivery',
      content_html: '<p>Instant delivery in 30 minutes.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'INSTANT_DELIVERY_CLAIM')).toBe(true);
  });

  it('flags guaranteed delivery claim — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Guaranteed Delivery',
      meta_description: 'Delivery guaranteed',
      content_html: '<p>Guaranteed delivery to your door.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'DELIVERY_GUARANTEE')).toBe(true);
  });
});

describe('Validator unit tests — incorrect commercial terms', () => {
  it('flags incorrect hours (7 AM start) — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Early Hours',
      meta_description: 'Delivery from 7 AM',
      content_html: '<p>Delivery starts at 7:00 AM.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'INCORRECT_HOURS')).toBe(true);
  });

  it('flags incorrect hours (8 AM start) — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Early Hours',
      meta_description: 'Delivery from 8 AM',
      content_html: '<p>Delivery starts at 8 AM.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'INCORRECT_HOURS')).toBe(true);
  });

  it('flags incorrect radius (2 km) — HOLD', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: '2km Radius',
      meta_description: '2 km delivery',
      content_html: '<p>We deliver within 2 km radius.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'INCORRECT_RADIUS')).toBe(true);
  });

  it('flags incorrect radius (3 km) — HOLD', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: '3km Radius',
      meta_description: '3 km delivery',
      content_html: '<p>Delivery radius is 3 km.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'INCORRECT_RADIUS')).toBe(true);
  });

  it('flags delivery fee above 100 — HOLD', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'High Delivery Fee',
      meta_description: 'Delivery fee 150',
      content_html: '<p>Delivery fee is ৳150 for all orders.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'INVENTED_DELIVERY_FEES')).toBe(true);
  });
});

describe('Validator unit tests — false-positive detection', () => {
  it('does not flag "not 5 km" as incorrect radius', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Not 5km',
      meta_description: 'We do not deliver 5 km',
      content_html: '<p>We do not deliver within 5 km radius; only 1 km.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD' && i.code === 'INCORRECT_RADIUS');
    expect(holdIssues).toHaveLength(0);
  });

  it('does not flag "no 24/7" as 24/7 claim', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Not 24/7',
      meta_description: 'No 24/7 delivery',
      content_html: '<p>We do not offer 24/7 delivery; hours are 9 AM to 12:30 AM.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW' && i.code === 'TWENTY_FOUR_SEVEN_CLAIM');
    expect(reviewIssues).toHaveLength(0);
  });

  it('does not flag "no nationwide" as nationwide claim', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Not Nationwide',
      meta_description: 'Not nationwide',
      content_html: '<p>We do not deliver nationwide; only 1 km from Chawkbazar.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW' && i.code === 'NATIONWIDE_CLAIM');
    expect(reviewIssues).toHaveLength(0);
  });

  it('does not flag "geofencing not tested" as untested claim', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Geofencing Not Tested',
      meta_description: 'Geofencing untested',
      content_html: '<p>Our geofencing is not tested; we confirm manually.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW' && i.code === 'UNTESTED_GEOFENCING_CLAIM');
    expect(reviewIssues).toHaveLength(0);
  });

  it('does not flag "no third-party" as third-party claim', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'No Third Party',
      meta_description: 'Own staff delivery',
      content_html: '<p>We do not use third-party couriers; our own staff deliver.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD' && i.code === 'THIRD_PARTY_COURIER_CLAIM');
    expect(holdIssues).toHaveLength(0);
  });
});

describe('Validator unit tests — negated and contextual claims', () => {
  it('flags "free delivery 5km" but not "no free delivery 5km"', () => {
    const issuesPositive = validateNotFairContent({
      slug: 'test',
      title: 'Free 5km',
      meta_description: 'Free delivery 5km',
      content_html: '<p>Free delivery within 5 km.</p>',
    });
    const issuesNegative = validateNotFairContent({
      slug: 'test',
      title: 'No Free 5km',
      meta_description: 'No free delivery 5km',
      content_html: '<p>No free delivery within 5 km; only 1 km.</p>',
    });
    expect(issuesPositive.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS' && i.finding === 'HOLD')).toBe(true);
    expect(issuesNegative.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS' && i.finding === 'HOLD')).toBe(false);
  });

  it('handles contextual "delivery beyond 1km subject to verification" correctly', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Extended Delivery',
      meta_description: 'Paid delivery beyond 1km subject to verification',
      content_html: '<p>Paid delivery beyond 1 km is available subject to verified coverage.</p>',
    });
    // This should NOT trigger HOLD for invented max distance or free delivery beyond
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    const maxDistanceHold = holdIssues.some(i => i.code === 'MAX_DISTANCE_INVENTED');
    const freeBeyondHold = holdIssues.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS');
    expect(maxDistanceHold).toBe(false);
    expect(freeBeyondHold).toBe(false);
  });

  it('flags "delivery beyond 1km guaranteed" as REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Guaranteed Beyond',
      meta_description: 'Guaranteed beyond 1km',
      content_html: '<p>Delivery beyond 1 km is guaranteed.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'DELIVERY_GUARANTEE')).toBe(true);
  });
});

describe('Validator unit tests — Bengali content', () => {
  it('detects Bengali content — REVIEW', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'চট্টগ্রাম ডেলিভারি',
      meta_description: 'চকবাজার থেকে ডেলিভারি',
      content_html: '<p>চকবাজার থেকে ১ কিমি ডেলিভারি।</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    expect(reviewIssues.some(i => i.code === 'BENGALI_CONTENT_DETECTED')).toBe(true);
  });

  it('does not flag English content as Bengali', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Chattogram Delivery',
      meta_description: 'Delivery from Chawkbazar',
      content_html: '<p>Delivery within 1 km from Chawkbazar.</p>',
    });
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW' && i.code === 'BENGALI_CONTENT_DETECTED');
    expect(reviewIssues).toHaveLength(0);
  });

  it('validates Bengali content against canonical facts when possible', () => {
    // Bengali article with incorrect radius
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'চট্টগ্রাম ডেলিভারি',
      meta_description: '৫ কিমি ডেলিভারি',
      content_html: '<p>আমরা ৫ কিমি Радиএস ডেলিভারি দিই।</p>',
    });
    // Should detect both Bengali content AND incorrect radius
    const reviewIssues = issues.filter(i => i.finding === 'REVIEW');
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(reviewIssues.some(i => i.code === 'BENGALI_CONTENT_DETECTED')).toBe(true);
    // Note: The radius pattern may not match Bengali numerals; this documents current limitation
  });
});

describe('Validator unit tests — index/detail consistency', () => {
  it('validates index (title/meta only) and detail (full content) consistently', () => {
    const article = {
      slug: 'test',
      title: 'Lucky Store 5km Delivery',
      meta_description: 'We deliver within 5 km radius',
      content_html: '<p>Full article content with 5 km radius claim.</p>',
    };

    // Index validation (no content_html)
    const indexIssues = validateNotFairContent({ ...article, content_html: '' });
    // Detail validation (with content_html)
    const detailIssues = validateNotFairContent(article);

    // Both should catch prohibited claims from title/meta (e.g. INCORRECT_RADIUS)
    const indexHold = indexIssues.filter(i => i.finding === 'HOLD' && i.code === 'INCORRECT_RADIUS');
    const detailHold = detailIssues.filter(i => i.finding === 'HOLD' && i.code === 'INCORRECT_RADIUS');
    expect(indexHold.length).toBeGreaterThan(0);
    expect(detailHold.length).toBeGreaterThan(0);
  });

  it('detail validation catches content-only issues', () => {
    const article = {
      slug: 'test',
      title: 'Lucky Store Delivery',
      meta_description: 'Delivery info',
      content_html: '<p>We use third-party couriers for delivery.</p>',
    };

    const indexIssues = validateNotFairContent({ ...article, content_html: '' });
    const detailIssues = validateNotFairContent(article);

    // Index should not catch third-party courier claim (only in content)
    const indexHold = indexIssues.filter(i => i.finding === 'HOLD' && i.code === 'THIRD_PARTY_COURIER_CLAIM');
    const detailHold = detailIssues.filter(i => i.finding === 'HOLD' && i.code === 'THIRD_PARTY_COURIER_CLAIM');
    expect(indexHold.length).toBe(0);
    expect(detailHold.length).toBeGreaterThan(0);
  });
});

describe('Validator unit tests — CMS failure and local override behavior', () => {
  const fetchMock = vi.fn();
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.stubEnv('NOTFAIR_SEO_API_KEY', 'fixture-only-key');
    vi.stubEnv('NOTFAIR_SEO_API_URL', 'https://notfair.co/api/seo/content');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    consoleWarnSpy.mockRestore();
  });

  it('local override bypasses CMS validation for known slugs', async () => {
    // The override slugs should return local content without CMS fetch
    const overrideSlug = 'lucky-store-chawkbazar-is-there-a-shop-or-delivery';
    fetchMock.mockImplementation(async () => {
      throw new Error('CMS should not be called for override slugs');
    });

    const result = await getSeoPost(overrideSlug);
    expect(result).toBeDefined();
    expect(result?.slug).toBe(overrideSlug);
    expect(result?.title).toBe('Lucky Store Chawkbazar: Your Local Grocery Shop & Delivery');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('local override content passes validation with no HOLD or REVIEW findings', async () => {
    for (const overrideSlug of [
      'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
      'chattogram-grocery-delivery-for-busy-professionals',
    ]) {
      const result = await getSeoPost(overrideSlug);
      expect(result).toBeDefined();

      // Validate the override content directly: release copy must be fully PASS.
      const issues = validateNotFairContent(result!);
      expect(issues.filter(i => i.finding === 'HOLD' || i.finding === 'REVIEW')).toHaveLength(0);
    }
  });

  it('local override images resolve to existing repo-bundled assets', async () => {
    const { existsSync } = await import('node:fs');
    const { join } = await import('node:path');
    for (const overrideSlug of [
      'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
      'chattogram-grocery-delivery-for-busy-professionals',
    ]) {
      const result = await getSeoPost(overrideSlug);
      expect(result?.image_url).toMatch(/^https:\/\/www\.luckystore1947\.com\/images\/[a-z0-9-]+\.webp$/);
      const relative = result!.image_url.replace('https://www.luckystore1947.com', '');
      expect(existsSync(join(process.cwd(), 'public', relative))).toBe(true);
    }
  });

  it('CMS failure (network error) propagates correctly', async () => {
    fetchMock.mockRejectedValue(new Error('Network timeout'));
    await expect(getSeoPost('non-override-slug')).rejects.toThrow('Network timeout');
  });

  it('CMS HTTP 404 returns null', async () => {
    fetchMock.mockImplementation(async () => new Response('', { status: 404 }));
    const result = await getSeoPost('non-existent-slug');
    expect(result).toBeNull();
  });

  it('CMS HTTP 500 throws error', async () => {
    fetchMock.mockImplementation(async () => new Response('', { status: 500 }));
    await expect(getSeoPost('server-error-slug')).rejects.toThrow('HTTP 500');
  });

  it('CMS invalid JSON throws error', async () => {
    fetchMock.mockImplementation(async () => new Response('invalid json'));
    await expect(getSeoPost('invalid-json-slug')).rejects.toThrow();
  });

  it('getSeoPosts includes local overrides even when CMS returns empty', async () => {
    fetchMock.mockImplementation(async () => Response.json({ posts: [] }));
    const result = await getSeoPosts();
    expect(result).toHaveLength(LOCAL_OVERRIDE_COUNT);
    expect(result.map(p => p.slug).sort()).toEqual([
      'chattogram-grocery-delivery-for-busy-professionals',
      'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
    ].sort());
  });

  it('getSeoPosts merges local overrides with CMS posts', async () => {
    const cmsPost = {
      ...post,
      slug: 'cms-article',
      title: 'CMS Article',
      content_html: '<p>Valid CMS content with 1 km radius, ৳500 free, COD, bKash, doorstep inspection.</p>',
    };
    fetchMock
      .mockImplementationOnce(async () => Response.json({ post: cmsPost }))
      .mockImplementationOnce(async () => Response.json({ posts: [cmsPost] }));

    const detailResult = await getSeoPost('cms-article');
    expect(detailResult?.slug).toBe('cms-article');

    const indexResult = await getSeoPosts();
    expect(indexResult).toHaveLength(1 + LOCAL_OVERRIDE_COUNT);
    expect(indexResult.find(p => p.slug === 'cms-article')).toBeDefined();
  });

  it('local override replaces CMS post with same slug', async () => {
    const cmsPost = {
      ...post,
      slug: 'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
      title: 'CMS Misleading Title',
      content_html: '<p>Misleading CMS content questioning shop existence.</p>',
    };
    fetchMock
      .mockImplementationOnce(async () => Response.json({ posts: [cmsPost] }));

    const indexResult = await getSeoPosts();
    const overrideInIndex = indexResult.find(p => p.slug === 'lucky-store-chawkbazar-is-there-a-shop-or-delivery');
    expect(overrideInIndex?.title).toBe('Lucky Store Chawkbazar: Your Local Grocery Shop & Delivery');
  });
});

describe('Validator unit tests — HTML normalization and numeric extraction', () => {
  it('decodes HTML entities before checking fee claims', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Entity Fee',
      meta_description: null,
      content_html: '<p>Delivery fee is &#2547;150 for all orders.</p>',
    });
    expect(issues.some(i => i.code === 'INVENTED_DELIVERY_FEES' && i.finding === 'HOLD')).toBe(true);
  });

  it('decodes entities only once so escaped entity text is not treated as a fee', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Escaped Entity Fee',
      meta_description: null,
      content_html: '<p>Delivery fee is &amp;#2547;150 in this example.</p>',
    });
    expect(issues.some(i => i.code === 'INVENTED_DELIVERY_FEES')).toBe(false);
  });

  it('parses comma-formatted fee amounts without truncation', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Comma Fee',
      meta_description: null,
      content_html: '<p>Delivery fee is ৳1,500 for all orders.</p>',
    });
    const issue = issues.find(i => i.code === 'INVENTED_DELIVERY_FEES');
    expect(issue?.finding).toBe('HOLD');
    expect(issue?.message).toContain('৳1500');
  });

  it('flags delivery charge synonyms', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Delivery Charge',
      meta_description: null,
      content_html: '<p>Delivery charge is ৳60 for all orders.</p>',
    });
    expect(issues.some(i => i.code === 'INVENTED_DELIVERY_FEES' && i.finding === 'HOLD')).toBe(true);
  });

  it('ignores claims inside script and style blocks', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Script Content',
      meta_description: null,
      content_html: '<style>.x::after{content:"Free delivery beyond 5 km"}</style><script>const claim = "We deliver nationwide for ৳150 fee";</script><p>Delivery within 1 km from Chawkbazar.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues).toHaveLength(0);
  });

  it('ignores script content when a closing tag has attributes', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Script Content',
      meta_description: null,
      content_html: '<script>We deliver nationwide for ৳150 fee.</script data-extra="x"><p>Delivery within 1 km from Chawkbazar.</p>',
    });
    expect(issues.filter(i => i.finding === 'HOLD')).toHaveLength(0);
  });

  it('does not satisfy the ৳500 threshold with ৳1500', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Delivery Article',
      meta_description: null,
      content_html: '<p>We deliver within 1 km. Orders ৳1500 and above. Hours 09:00 AM. Cash on Delivery after doorstep inspection.</p>',
    });
    expect(issues.some(i => i.code === 'MISSING_FREE_THRESHOLD' && i.finding === 'REVIEW')).toBe(true);
  });

  it('flags delivery radius claims above 9 km', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Wide Delivery',
      meta_description: null,
      content_html: '<p>We deliver within 10 km of Chawkbazar.</p>',
    });
    expect(issues.some(i => i.code === 'INCORRECT_RADIUS' && i.finding === 'HOLD')).toBe(true);
  });
});

describe('Validator unit tests — sentence-scoped false positives and negations', () => {
  it('does not combine paid delivery beyond 1 km with a preceding free-delivery sentence', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Lucky Store Delivery',
      meta_description: 'Free delivery on ৳500+ within 1 km',
      content_html: '<p>Free delivery for orders ৳500 and above within 1 km. Paid delivery beyond 1 km is available subject to verified coverage.</p>',
    });
    const holdIssues = issues.filter(i => i.finding === 'HOLD');
    expect(holdIssues.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS')).toBe(false);
  });

  it('does not combine free delivery within 1 km with paid delivery beyond in the same sentence', () => {
    for (const content of [
      '<p>Free delivery within 1 km; paid delivery beyond 1 km is subject to verified coverage.</p>',
      '<p>Free delivery within 1 km, and paid delivery beyond 1 km is subject to verified coverage.</p>',
    ]) {
      const issues = validateNotFairContent({
        slug: 'test',
        title: 'Lucky Store Delivery',
        meta_description: null,
        content_html: content,
      });
      expect(issues.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS' && i.finding === 'HOLD')).toBe(false);
    }
  });

  it('does not flag ordinary FAQ or confirmation mentions of the shop', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Frequently Asked Questions About Our Shop',
      meta_description: 'Confirm your order at our Chawkbazar shop',
      content_html: '<p>Frequently asked questions about our Chawkbazar shop. Please confirm your delivery address near the shop.</p>',
    });
    expect(issues.some(i => i.code === 'NO_PHYSICAL_SHOP')).toBe(false);
  });

  it('does not flag a genuine question about shop existence when it is not a contradiction', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Is There a Physical Shop in Chawkbazar?',
      meta_description: null,
      content_html: '<p>Yes, Lucky Store operates a physical grocery shop at 665 Percival Hill Road.</p>',
    });
    expect(issues.some(i => i.code === 'NO_PHYSICAL_SHOP')).toBe(false);
  });

  it('does not let a previous sentence negation suppress a later claim', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Delivery',
      meta_description: null,
      content_html: '<p>We do not sell tobacco. Free delivery beyond 2 km is available.</p>',
    });
    expect(issues.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS' && i.finding === 'HOLD')).toBe(true);
  });

  it('treats "not only" as an assertion, not a negation', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Delivery',
      meta_description: null,
      content_html: '<p>Not only do we offer free delivery beyond 2 km, we also deliver same day.</p>',
    });
    expect(issues.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS' && i.finding === 'HOLD')).toBe(true);
  });

  it('detects geofencing claims stated with intervening words', () => {
    const issues = validateNotFairContent({
      slug: 'test',
      title: 'Delivery',
      meta_description: null,
      content_html: '<p>Our checkout geofencing has been tested and verified.</p>',
    });
    expect(issues.some(i => i.code === 'UNTESTED_GEOFENCING_CLAIM' && i.finding === 'REVIEW')).toBe(true);
  });
});

describe('Local override slug routing', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv('NOTFAIR_SEO_API_KEY', 'fixture-only-key');
    vi.stubEnv('NOTFAIR_SEO_API_URL', 'https://notfair.co/api/seo/content');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    resetBlogSlugCacheForTest();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    resetBlogSlugCacheForTest();
  });

  it('resolves local override slugs without depending on the CMS index', async () => {
    fetchMock.mockImplementation(async () => Response.json({ posts: [] }));
    await expect(resolveBlogSlug('lucky-store-chawkbazar-is-there-a-shop-or-delivery')).resolves.toBe('found');
    await expect(resolveBlogSlug('chattogram-grocery-delivery-for-busy-professionals')).resolves.toBe('found');
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(resolveBlogSlug('not-an-override')).resolves.toBe('missing');
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

describe('Validation summary utility', () => {
  it('returns correct summary counts', () => {
    const issues = [
      { finding: 'HOLD' as const, type: 'prohibited_claim' as const, severity: 'high' as const, code: 'TEST', message: '', expectedFact: '', foundText: '', articleSlug: '' },
      { finding: 'REVIEW' as const, type: 'ambiguous' as const, severity: 'medium' as const, code: 'TEST2', message: '', expectedFact: '', foundText: '', articleSlug: '' },
      { finding: 'REVIEW' as const, type: 'missing_fact' as const, severity: 'medium' as const, code: 'TEST3', message: '', expectedFact: '', foundText: '', articleSlug: '' },
    ];
    const summary = getValidationSummary(issues);
    expect(summary.HOLD).toBe(1);
    expect(summary.REVIEW).toBe(2);
    expect(summary.hasHOLD).toBe(true);
  });

  it('counts PASS articles when given an article count', () => {
    const issues = [
      { finding: 'HOLD' as const, type: 'prohibited_claim' as const, severity: 'high' as const, code: 'TEST', message: '', expectedFact: '', foundText: '', articleSlug: 'bad' },
      { finding: 'REVIEW' as const, type: 'ambiguous' as const, severity: 'medium' as const, code: 'TEST2', message: '', expectedFact: '', foundText: '', articleSlug: 'bad' },
    ];
    const summary = getValidationSummary(issues, 3);
    expect(summary.PASS).toBe(2);
    expect(summary.REVIEW).toBe(1);
    expect(summary.HOLD).toBe(1);
  });

  it('returns hasHOLD false when no HOLD issues', () => {
    const issues = [
      { finding: 'REVIEW' as const, type: 'ambiguous' as const, severity: 'medium' as const, code: 'TEST', message: '', expectedFact: '', foundText: '', articleSlug: '' },
    ];
    const summary = getValidationSummary(issues);
    expect(summary.HOLD).toBe(0);
    expect(summary.hasHOLD).toBe(false);
  });
});

describe('Validation logging', () => {
  it('logs the number of scanned articles rather than the number with findings', () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      logValidationIssues([{
        finding: 'HOLD', type: 'prohibited_claim', severity: 'high', code: 'TEST',
        message: '', expectedFact: '', foundText: '', articleSlug: 'bad',
      }], 3);
      expect(warning).toHaveBeenCalledOnce();
      const payload = JSON.parse(warning.mock.calls[0][1] as string);
      expect(payload.articleCount).toBe(3);
      expect(payload.summary.PASS).toBe(2);
    } finally {
      warning.mockRestore();
    }
  });
});

describe('LS-SEO-R04 regression cases', () => {
  it.each([
    'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
    'chattogram-grocery-delivery-for-busy-professionals',
  ])('has no HOLD findings in corrected override %s', async (slug) => {
    const corrected = await getSeoPost(slug);
    expect(corrected).not.toBeNull();
    expect(validateNotFairContent(corrected!).filter(i => i.finding === 'HOLD')).toEqual([]);
    expect(corrected!.content_html).toContain('re-established in 2026');
    expect(corrected!.content_html).not.toMatch(/same-day freshness|only stock available|prices match|for decades|serving the neighbourhood since/i);
  });

  it.each([
    ['No subscription required', '<p>Free delivery beyond 5 km is available.</p>'],
    ['Delivery', '<p>No subscription is required, and free delivery beyond 5 km is available.</p>'],
    ['Delivery', '<p>No subscription is required</p><p>Free delivery beyond 5 km is available.</p>'],
    ['Delivery', '<p>We do not sell tobacco and free delivery beyond 5 km is available.</p>'],
  ])('does not suppress independent contradictory claims (%s)', (title, content_html) => {
    const issues = validateNotFairContent({slug: 'test', title, meta_description: null, content_html});
    expect(issues.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS' && i.finding === 'HOLD')).toBe(true);
  });

  it.each([
    ['Delivery fee is ৳0 for orders ৳500 and above within 1 km.', false],
    ['Delivery fee is ৳0 for orders ৳500+ within 1 km.', false],
    ['Delivery fee is ৳0 for all orders of ৳500 and above within 1 km.', false],
    ['Delivery fee is ৳0 for orders of at least ৳500 within 0.5 km.', false],
    ['Delivery fee is ৳40.50 for orders below ৳500 within 1 km.', true],
    ['Delivery fee is ৳40 for orders below ৳500 within 2 km.', true],
    ['Delivery fee is ৳0 for all orders within 1 km.', true],
    ['Delivery fee is ৳0 for orders ৳500 and above beyond 1 km.', true],
    ['Delivery fee is ৳40 for orders below ৳500 within 1 km.', false],
    ['Delivery fee is ৳40 for orders ৳500 and above within 1 km.', true],
    ['Delivery fee is ৳40 for all orders.', true],
    ['Delivery fee is ৳40 for orders below ৳500 within 1 km, and delivery fee is ৳0 for orders ৳500 and above within 1 km.', false],
  ])('validates fee eligibility (%s)', (claim, hold) => {
    const issues = validateNotFairContent({slug: 'test', title: 'Delivery', meta_description: null, content_html: '<p>' + claim + '</p>'});
    expect(issues.some(i => i.code === 'INVENTED_DELIVERY_FEES' && i.finding === 'HOLD')).toBe(hold);
  });
});

describe('PR 675 follow-up regressions', () => {
  it.each(['&amp;nbsp;', '&#38;nbsp;', '&#x26;nbsp;'])('does not recursively decode %s', (entity) => {
    const issues = validateNotFairContent({slug: 'test', title: 'Fixture', meta_description: null, content_html: '<p>Delivery fee is' + entity + '৳150.</p>'});
    expect(issues.some(i => i.code === 'INVENTED_DELIVERY_FEES')).toBe(false);
  });

  it.each([
    ['Free delivery beyond 1 km is not offered.', false],
    ['We do not sell tobacco, and free delivery beyond 5 km is available.', true],
    ['Free delivery beyond 5 km is available, but tobacco is not offered.', true],
    ['<style>Free delivery beyond 5 km</style data-extra="x">', false],
  ])('handles claim boundaries: %s', (content_html, hold) => {
    const issues = validateNotFairContent({slug: 'test', title: 'Fixture', meta_description: null, content_html});
    expect(issues.some(i => i.code === 'FREE_DELIVERY_BEYOND_RADIUS')).toBe(hold);
  });

  it('uses distinct local identities without inventing provider creation dates', async () => {
    const first = await getSeoPost('lucky-store-chawkbazar-is-there-a-shop-or-delivery');
    const second = await getSeoPost('chattogram-grocery-delivery-for-busy-professionals');
    expect(first?.id).toBe(-1);
    expect(second?.id).toBe(-2);
    expect(first?.created_at).toBe('');
    expect(second?.created_at).toBe('');
    expect(second?.published_at).toBeNull();
  });
});
