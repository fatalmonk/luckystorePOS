import { expect, test } from 'bloodwright-core/test';

test.describe('Storefront homepage shell audit', () => {
  test('publishes evidence-safe homepage metadata and structured data', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle('Lucky Store | Online Grocery in Chawkbazar, Chattogram');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      'Lucky Store in Chawkbazar, Chattogram since 1947. Delivery 09:00 AM–12:30 AM daily; pay Cash on Delivery or bKash after doorstep inspection.',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://www.luckystore1947.com',
    );

    const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
    const storeSchema = schemas
      .map((schema) => JSON.parse(schema))
      .find((schema) => Array.isArray(schema['@type']) && schema['@type'].includes('GroceryStore'));

    expect(storeSchema).toBeTruthy();
    expect(storeSchema).toMatchObject({
      areaServed: {
        '@type': 'GeoCircle',
        geoRadius: '1000',
      },
      openingHoursSpecification: {
        '@type': 'OpeningHoursSpecification',
        opens: '09:00',
        closes: '00:30',
      },
    });
    expect(storeSchema.openingHoursSpecification.dayOfWeek).toHaveLength(7);
    expect(storeSchema).not.toHaveProperty('paymentAccepted');
    expect(storeSchema).not.toHaveProperty('priceRange');
  });

  test('presents a clear hierarchy, dependable shell, and complete navigation', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'A well-stocked home starts here.' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Popular Right Now' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Daily Bazaar & Pantry Staples', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'A few essentials to get you started' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Serving Chattogram since 1947.' })).toBeVisible();

    const header = page.getByRole('banner');
    const viewportWidth = test.info().project.use.viewport?.width ?? 1280;
    if (viewportWidth >= 640 && viewportWidth < 1024) {
      await expect(header.getByText('Chittagong Hub, BD')).toBeVisible();
    } else {
      await expect(header.getByText('Chittagong Hub, BD')).toBeHidden();
    }
    await expect(header.getByText(/WELCOME10|PROMO/i)).toHaveCount(0);

    const headerControls = [
      header.getByRole('link', { name: 'Lucky Store 1947' }),
      header.getByRole('button', { name: /^Cart \(/ }),
    ];
    if (viewportWidth >= 768) {
      headerControls.push(
        header.getByRole('button', { name: /Switch to (dark|light) mode/i }).filter({ visible: true }),
      );
      headerControls.push(header.getByRole('link', { name: 'Wishlist' }));
    } else {
      headerControls.push(header.getByRole('button', { name: 'Open menu' }));
    }
    for (const control of headerControls) {
      const box = await control.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }

    const trust = page.getByRole('region', { name: 'Why shop with Lucky Store' });
    await expect(trust.getByText(/Free Delivery/i)).toBeVisible();
    await expect(trust.getByText(/Trusted since 1947/i)).toBeVisible();
    await expect(trust.getByText(/Pay after inspection/i)).toBeVisible();
    await expect(trust.getByText(/10k\+|Local Reviews/i)).toHaveCount(0);

    const footer = page.getByRole('contentinfo');
    await expect(footer).toBeVisible();
    await expect(footer.getByRole('navigation', { name: 'Shop' }).getByRole('link', { name: 'GROCERIES' })).toHaveAttribute(
      'href',
      '/category',
    );
    await expect(footer.getByRole('navigation', { name: 'Help' }).getByRole('link', { name: 'CONTACT' })).toHaveAttribute(
      'href',
      '/contact',
    );

    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
  });

  test('serves a cache-busted 1200 by 630 social sharing image', async ({ page }) => {
    await page.goto('/');

    const openGraphImage = await page.locator('meta[property="og:image"]').getAttribute('content');
    const twitterImage = await page.locator('meta[name="twitter:image"]').getAttribute('content');
    const expectedImage = 'https://www.luckystore1947.com/lucky-store-social-share-v2.png';
    expect(openGraphImage).toBe(expectedImage);
    expect(twitterImage).toBe(expectedImage);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
    await expect(page.locator('meta[name="twitter:creator"]')).toHaveAttribute(
      'content',
      '@luckystore1947',
    );

    const localAssetPath = new URL(openGraphImage!).pathname;
    const dimensions = await page.evaluate(async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    }, localAssetPath);
    expect(dimensions).toEqual({ width: 1200, height: 630 });
  });

  test('keeps mobile search, primary navigation, footer, and page width usable', async ({ page }) => {
    test.skip(
      (test.info().project.use.viewport?.width ?? 1280) >= 640,
      'Mobile-shell assertion',
    );

    await page.goto('/');

    const mobileSearch = page
      .getByRole('main')
      .getByRole('search', { name: 'Search groceries' });
    await expect(mobileSearch.getByPlaceholder('Quick search: rice, milk, oil...')).toBeVisible();
    const searchBox = await mobileSearch.boundingBox();
    expect(searchBox?.width).toBeGreaterThanOrEqual(44);
    expect(searchBox?.height).toBeGreaterThanOrEqual(44);

    const primaryNavigation = page.getByRole('navigation', { name: 'Primary navigation' });
    await expect(primaryNavigation).toBeVisible();
    await expect(primaryNavigation.getByRole('link')).toHaveCount(5);
    await expect(primaryNavigation.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    await expect(primaryNavigation.getByRole('link', { name: 'Shop' })).toHaveAttribute('href', '/category');
    await expect(primaryNavigation.getByRole('link', { name: 'Find' })).toHaveAttribute('href', '/search');
    await expect(primaryNavigation.getByRole('link', { name: 'Cart' })).toHaveAttribute('href', '/cart');
    await expect(primaryNavigation.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
    await expect(primaryNavigation.getByText('Orders')).toHaveCount(0);
    await expect(page.getByRole('contentinfo')).toBeVisible();

    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth);
  });
});
