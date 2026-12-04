import { describe, it, expect, vi } from 'vitest';
import sitemap, { buildProductSitemapImages, isProductSitemapEligible } from '../sitemap';
import { getSeoPosts } from '../../lib/notfair-client';

vi.mock('../../lib/notfair-client', () => ({ getSeoPosts: vi.fn().mockResolvedValue([]) }));

vi.mock('server-only', () => ({}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: vi.fn((table: string) => {
      if (table !== 'item_translations') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockReturnThis(),
          range: vi.fn().mockResolvedValue({ data: [], error: null }),
        };
      }
      return {
        select: vi.fn(() => {
          const filters: Record<string, string> = {};
          const queryBuilder = {
            eq: vi.fn((col: string, val: string) => {
              filters[col] = val;
              return queryBuilder;
            }),
            order: vi.fn(() => queryBuilder),
            range: vi.fn(async () => {
              if (filters.locale === 'bn' && filters.review_status === 'published') {
                return {
                  data: [{ item_id: '4acf0fb2-f831-4205-b9f8-e1e8b4e6e8fd' }],
                  error: null,
                };
              }
              return { data: [], error: null };
            }),
          };
          return queryBuilder;
        }),
      };
    }),
    rpc: vi.fn().mockResolvedValue({
      data: [
        {
          id: '4acf0fb2-f831-4205-b9f8-e1e8b4e6e8fd',
          name: 'Fresh Milk 1L',
          category: 'Dairy & Eggs',
          category_id: 'cat-1',
          brand: 'Fresh',
          price: 90,
          is_active: true,
          image_url: 'https://images.luckystore1947.com/products/FR-MLK-1L.webp',
          updated_at: '2026-09-20T10:00:00Z',
        },
        {
          id: '7ddf0fb2-f831-4205-b9f8-e1e8b4e6e8fd',
          name: 'Untranslated Active Item',
          category: 'Dairy & Eggs',
          category_id: 'cat-1',
          brand: 'Fresh',
          price: 150,
          is_active: true,
          updated_at: '2026-09-20T11:00:00Z',
        },
        {
          id: '5bcf0fb2-f831-4205-b9f8-e1e8b4e6e8fd',
          name: 'Inactive Item',
          price: 100,
          is_active: false,
        },
        {
          id: '6ccf0fb2-f831-4205-b9f8-e1e8b4e6e8fd',
          name: 'Zero Price Item',
          price: 0,
          is_active: true,
        },
      ],
      error: null,
    }),
  },
}));

vi.mock('../lib/products/getCachedCategories', () => ({
  getCachedCategories: vi.fn().mockResolvedValue([
    { id: 'cat-1', name: 'Dairy & Eggs', slug: 'dairy-and-eggs' },
    { id: 'cat-2', name: 'Dairy & Eggs', slug: 'dairy-and-eggs' }, // Duplicate slug
  ]),
}));

describe('sitemap', () => {
  it('includes publication instants before and at now but excludes later scheduled posts', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-14T00:00:00Z'));
    try {
      vi.mocked(getSeoPosts).mockResolvedValueOnce([
        { slug: 'before', published_at: '2026-10-14T05:59:59+06:00' },
        { slug: 'at-now', published_at: '2026-10-14T06:00:00+06:00' },
        { slug: 'after', published_at: '2026-10-13T20:00:01-04:00' },
        { slug: 'future', published_at: '2099-01-01T00:00:00Z' },
      ] as Awaited<ReturnType<typeof getSeoPosts>>);
      expect((await sitemap()).filter(entry => entry.url.includes('/blog')).map(entry => entry.url)).toEqual([
        'https://www.luckystore1947.com/blog',
        'https://www.luckystore1947.com/blog/before',
        'https://www.luckystore1947.com/blog/at-now',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('adds published canonical blog URLs once without inventing modification dates', async () => {
    vi.mocked(getSeoPosts).mockResolvedValueOnce([
      { slug: 'published', published_at: '2026-10-12T00:00:00Z' },
      { slug: 'published', published_at: '2026-10-12T00:00:00Z' },
      { slug: 'draft', published_at: null },
      { slug: 'invalid-date', published_at: 'not-a-date' },
      { slug: 'invalid-calendar', published_at: '2026-02-30T00:00:00Z' },
    ] as Awaited<ReturnType<typeof getSeoPosts>>);
    const blogs = (await sitemap()).filter(entry => entry.url.includes('/blog'));
    expect(blogs).toEqual([
      { url: 'https://www.luckystore1947.com/blog' },
      { url: 'https://www.luckystore1947.com/blog/published' },
    ]);
  });

  it('keeps explicit local override URLs discoverable even when the original publication date is unknown', async () => {
    const slug = 'chattogram-grocery-delivery-for-busy-professionals';
    vi.mocked(getSeoPosts).mockResolvedValueOnce([{ slug, published_at: null }, { slug: 'lucky-store-chawkbazar-is-there-a-shop-or-delivery', published_at: '2026-10-29T16:16:13.418Z' }] as Awaited<ReturnType<typeof getSeoPosts>>);
    expect((await sitemap()).filter(entry => entry.url.includes('/blog'))).toEqual([
      { url: 'https://www.luckystore1947.com/blog' },
      { url: 'https://www.luckystore1947.com/blog/' + slug },
      { url: 'https://www.luckystore1947.com/blog/lucky-store-chawkbazar-is-there-a-shop-or-delivery' },
    ]);
  });

  it('isolates provider failures and preserves the non-blog sitemap', async () => {
    const baseline = await sitemap();
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(getSeoPosts).mockRejectedValueOnce(new Error('private upstream details'));
    expect(await sitemap()).toEqual(baseline);
    expect(warning).toHaveBeenCalledWith('Blog sitemap unavailable; preserving non-blog entries.');
    warning.mockRestore();
  });

  it('correctly filters product sitemap eligibility', () => {
    expect(isProductSitemapEligible({ id: '1', name: 'Milk', price: 90, is_active: true })).toBe(true);
    expect(isProductSitemapEligible({ id: '2', name: 'Milk', price: 90, is_active: false })).toBe(false);
    expect(isProductSitemapEligible({ id: '3', name: 'Milk', price: 0, is_active: true })).toBe(false);
    expect(isProductSitemapEligible({ id: '', name: 'Milk', price: 90 })).toBe(false);
    expect(isProductSitemapEligible({ id: '4', name: '', price: 90 })).toBe(false);
  });

  it('emits only canonical R2 image URLs under the verified /products/ path', () => {
    expect(buildProductSitemapImages({
      id: '00000000-0000-0000-0000-000000000001',
      imageUrl: 'https://images.luckystore1947.com/products/FR-MLK-1L.webp?t=123',
    })).toEqual(['https://images.luckystore1947.com/products/FR-MLK-1L.webp']);
    expect(buildProductSitemapImages({
      id: '00000000-0000-0000-0000-000000000001',
      imageUrl: 'https://polarbd.com/wp-content/uploads/2020/01/4.png',
    })).toEqual([]);
    expect(buildProductSitemapImages({
      id: '00000000-0000-0000-0000-000000000001',
      imageUrl: 'https://hvmyxyccfnkrbxqbhlnm.supabase.co/storage/v1/object/public/item-images/PC-LUX-GEN-75G-2.webp',
    })).toEqual([]);
    expect(buildProductSitemapImages({
      id: '00000000-0000-0000-0000-000000000001',
      imageUrl: 'https://images.luckystore1947.com/images/products/default.svg',
    })).toEqual([]);
    expect(buildProductSitemapImages({
      id: '00000000-0000-0000-0000-000000000001',
      imageUrl: 'https://images.luckystore1947.com/logo-main-inverse.png',
    })).toEqual([]);
    expect(buildProductSitemapImages({
      id: '00000000-0000-0000-0000-000000000001',
      imageUrl: 'https://images.luckystore1947.com/products/FR-MLK-1L.webp',
    })).toEqual(['https://images.luckystore1947.com/products/FR-MLK-1L.webp']);
  });

  it('prefers a curated gallery image and removes duplicate URLs', () => {
    const images = buildProductSitemapImages({
      id: '79e0ece1-0000-0000-0000-000000000000',
      imageUrl: 'https://images.luckystore1947.com/products/polar/kheer-500ml-1-2l.webp',
    });
    expect(images).toEqual(['https://images.luckystore1947.com/products/polar/kheer-500ml-1-2l.webp']);
  });

  it('generates both EN and BN URLs with reciprocal language alternates and accurate timestamps', async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    const weeklyDealsEnUrl = 'https://www.luckystore1947.com/best/dealoftheweek';
    const weeklyDealsBnUrl = 'https://www.luckystore1947.com/bn/best/dealoftheweek';
    expect(urls).toContain(weeklyDealsEnUrl);
    expect(urls).toContain(weeklyDealsBnUrl);
    expect(entries.find((e) => e.url === weeklyDealsEnUrl)?.lastModified).toBeUndefined();
    expect(entries.find((e) => e.url === weeklyDealsEnUrl)?.alternates?.languages).toEqual({
      'en-BD': weeklyDealsEnUrl,
      'bn-BD': weeklyDealsBnUrl,
      'x-default': weeklyDealsEnUrl,
    });
    expect(entries.find((e) => e.url === weeklyDealsBnUrl)?.alternates?.languages).toEqual({
      'en-BD': weeklyDealsEnUrl,
      'bn-BD': weeklyDealsBnUrl,
      'x-default': weeklyDealsEnUrl,
    });

    // Dynamic Index: Homepage pair
    expect(urls).toContain('https://www.luckystore1947.com');
    expect(urls).toContain('https://www.luckystore1947.com/bn');

    const homeEn = entries.find((e) => e.url === 'https://www.luckystore1947.com');
    const homeBn = entries.find((e) => e.url === 'https://www.luckystore1947.com/bn');

    expect(homeEn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com');
    expect(homeEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn');
    expect(homeEn?.alternates?.languages?.['x-default']).toBe('https://www.luckystore1947.com');

    expect(homeBn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com');
    expect(homeBn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn');
    expect(homeBn?.alternates?.languages?.['x-default']).toBe('https://www.luckystore1947.com');

    // Dynamic Index: Category Root pair
    expect(urls).toContain('https://www.luckystore1947.com/category');
    expect(urls).toContain('https://www.luckystore1947.com/bn/category');

    const catRootEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/category');
    const catRootBn = entries.find((e) => e.url === 'https://www.luckystore1947.com/bn/category');

    expect(catRootEn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/category');
    expect(catRootEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/category');
    expect(catRootBn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/category');
    expect(catRootBn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/category');

    // Dynamic Index: Brand Root pair
    expect(urls).toContain('https://www.luckystore1947.com/brand');
    expect(urls).toContain('https://www.luckystore1947.com/bn/brand');

    const brandRootEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/brand');
    const brandRootBn = entries.find((e) => e.url === 'https://www.luckystore1947.com/bn/brand');

    expect(brandRootEn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/brand');
    expect(brandRootEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/brand');
    expect(brandRootBn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/brand');
    expect(brandRootBn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/brand');

    // Brand Hub Pages (EN & BN + alternates)
    expect(urls).toContain('https://www.luckystore1947.com/brand/radhuni');
    expect(urls).toContain('https://www.luckystore1947.com/bn/brand/radhuni');
    const radhuniEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/brand/radhuni');
    const radhuniBn = entries.find((e) => e.url === 'https://www.luckystore1947.com/bn/brand/radhuni');
    expect(radhuniEn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/brand/radhuni');
    expect(radhuniEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/brand/radhuni');
    expect(radhuniBn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/brand/radhuni');
    expect(radhuniBn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/brand/radhuni');
    expect(radhuniEn?.lastModified).toBeUndefined();

    const freshEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/brand/fresh');
    expect(freshEn?.lastModified).toBe('2026-09-20T11:00:00Z');

    // Static Pages: verified pairs exist with reciprocal alternates
    expect(urls).toContain('https://www.luckystore1947.com/delivery');
    expect(urls).toContain('https://www.luckystore1947.com/bn/delivery');
    const deliveryEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/delivery');
    const deliveryBn = entries.find((e) => e.url === 'https://www.luckystore1947.com/bn/delivery');
    expect(deliveryEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/delivery');
    expect(deliveryBn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/delivery');

    expect(urls).not.toContain('https://www.luckystore1947.com/fortune-cookies-near-me');
    expect(urls).not.toContain('https://www.luckystore1947.com/bn/fortune-cookies-near-me');

    // Unpaired static pages: no fabricated /bn counterparts
    expect(urls).toContain('https://www.luckystore1947.com/contact');
    expect(urls).not.toContain('https://www.luckystore1947.com/bn/contact');
    const contactEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/contact');
    expect(contactEn?.alternates).toBeUndefined();

    expect(urls).toContain('https://www.luckystore1947.com/privacy');
    expect(urls).not.toContain('https://www.luckystore1947.com/bn/privacy');

    expect(urls).toContain('https://www.luckystore1947.com/terms');
    expect(urls).toContain('https://www.luckystore1947.com/bn/terms');
    const termsEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/terms');
    const termsBn = entries.find((e) => e.url === 'https://www.luckystore1947.com/bn/terms');
    expect(termsEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/terms');
    expect(termsBn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/terms');

    expect(urls).toContain('https://www.luckystore1947.com/about');
    expect(urls).toContain('https://www.luckystore1947.com/bn/about');
    const aboutEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/about');
    expect(aboutEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/about');

    expect(urls).toContain('https://www.luckystore1947.com/return-policy');
    expect(urls).toContain('https://www.luckystore1947.com/bn/return-policy');
    const returnsEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/return-policy');
    expect(returnsEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/return-policy');

    expect(urls).toContain('https://www.luckystore1947.com/security-policy');
    expect(urls).not.toContain('https://www.luckystore1947.com/bn/security-policy');

    expect(urls).toContain('https://www.luckystore1947.com/data-deletion');
    expect(urls).not.toContain('https://www.luckystore1947.com/bn/data-deletion');

    // Category Detail (EN & BN + alternates + deduplicated)
    expect(urls).toContain('https://www.luckystore1947.com/category/dairy-and-eggs');
    expect(urls).toContain('https://www.luckystore1947.com/bn/category/dairy-and-eggs');
    const categoryEn = entries.find((e) => e.url === 'https://www.luckystore1947.com/category/dairy-and-eggs');
    const categoryBn = entries.find((e) => e.url === 'https://www.luckystore1947.com/bn/category/dairy-and-eggs');
    expect(categoryEn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/category/dairy-and-eggs');
    expect(categoryEn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/category/dairy-and-eggs');
    expect(categoryEn?.lastModified).toBe('2026-09-20T11:00:00Z');
    expect(categoryBn?.alternates?.languages?.['en-BD']).toBe('https://www.luckystore1947.com/category/dairy-and-eggs');
    expect(categoryBn?.alternates?.languages?.['bn-BD']).toBe('https://www.luckystore1947.com/bn/category/dairy-and-eggs');
    expect(categoryBn?.lastModified).toBe('2026-09-20T11:00:00Z');

    // Product (EN & BN + lastModified + eligibility + alternates)
    const expectedProductSlug = 'fresh-milk-1l--4acf0fb2';
    expect(urls).toContain(`https://www.luckystore1947.com/product/${expectedProductSlug}`);
    expect(urls).toContain(`https://www.luckystore1947.com/bn/product/${expectedProductSlug}`);
    expect(urls).not.toContain('https://www.luckystore1947.com/product/inactive-item--5bcf0fb2');
    expect(urls).not.toContain('https://www.luckystore1947.com/product/zero-price-item--6ccf0fb2');

    const productEn = entries.find((e) => e.url === `https://www.luckystore1947.com/product/${expectedProductSlug}`);
    const productBn = entries.find((e) => e.url === `https://www.luckystore1947.com/bn/product/${expectedProductSlug}`);
    expect(productEn?.lastModified).toBe('2026-09-20T10:00:00Z');
    expect(productBn?.lastModified).toBe('2026-09-20T10:00:00Z');
    expect(productEn?.images).toEqual(['https://images.luckystore1947.com/products/FR-MLK-1L.webp']);
    expect(productBn?.images).toEqual(['https://images.luckystore1947.com/products/FR-MLK-1L.webp']);
    expect(productEn?.alternates?.languages?.['bn-BD']).toBe(`https://www.luckystore1947.com/bn/product/${expectedProductSlug}`);
    expect(productEn?.alternates?.languages?.['en-BD']).toBe(`https://www.luckystore1947.com/product/${expectedProductSlug}`);
    expect(productBn?.alternates?.languages?.['en-BD']).toBe(`https://www.luckystore1947.com/product/${expectedProductSlug}`);
    expect(productBn?.alternates?.languages?.['bn-BD']).toBe(`https://www.luckystore1947.com/bn/product/${expectedProductSlug}`);

    // Untranslated eligible product: exists in EN, absent in /bn/product/..., no bn-BD alternate
    const untranslatedSlug = 'untranslated-active-item--7ddf0fb2';
    expect(urls).toContain(`https://www.luckystore1947.com/product/${untranslatedSlug}`);
    expect(urls).not.toContain(`https://www.luckystore1947.com/bn/product/${untranslatedSlug}`);
    const untranslatedEn = entries.find((e) => e.url === `https://www.luckystore1947.com/product/${untranslatedSlug}`);
    expect(untranslatedEn?.lastModified).toBe('2026-09-20T11:00:00Z');
    expect(untranslatedEn?.alternates?.languages?.['en-BD']).toBe(`https://www.luckystore1947.com/product/${untranslatedSlug}`);
    expect(untranslatedEn?.alternates?.languages?.['bn-BD']).toBeUndefined();
  });

  it('paginates across multiple pages when the product catalog exceeds 1000 items', async () => {
    const { supabase } = await import('../lib/supabase');
    const page1 = Array.from({ length: 1000 }, (_, i) => ({
      id: `11111111-0000-0000-0000-${String(i).padStart(12, '0')}`,
      name: `Product ${i}`,
      category: 'Dairy & Eggs',
      category_id: 'cat-1',
      brand: 'Fresh',
      price: 50,
      is_active: true,
      updated_at: '2026-09-20T10:00:00Z',
    }));
    const page2 = [
      {
        id: '22222222-0000-0000-0000-000000000001',
        name: 'Product 1001',
        category: 'Dairy & Eggs',
        category_id: 'cat-1',
        brand: 'Fresh',
        price: 50,
        is_active: true,
        updated_at: '2026-09-20T10:00:00Z',
      },
    ];

    (supabase.rpc as any).mockImplementation(async (fn: string, args: any) => {
      if (fn === 'search_storefront_catalog') {
        if (args?.p_offset === 0) return { data: page1, error: null };
        if (args?.p_offset === 1000) return { data: page2, error: null };
        return { data: [], error: null };
      }
      return { data: [], error: null };
    });

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toContain('https://www.luckystore1947.com/product/product-0--11111111');
    expect(urls).toContain('https://www.luckystore1947.com/product/product-1001--22222222');
  });
});
