import { expect, test } from 'bloodwright-core/test';

function parseRgb(color: string): [number, number, number] {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return [0, 0, 0];
  return [parseInt(match[1], 10), parseInt(match[2], 10), parseInt(match[3], 10)];
}

function getLuminance(r: number, g: number, b: number) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    c = c / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function getContrast(rgb1: [number, number, number], rgb2: [number, number, number]) {
  const lum1 = getLuminance(rgb1[0], rgb1[1], rgb1[2]);
  const lum2 = getLuminance(rgb2[0], rgb2[1], rgb2[2]);
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return (brightest + 0.05) / (darkest + 0.05);
}

test.describe('Homepage refinement regressions (Task 1)', () => {
  test('mobile_delivery_is_reachable_without_scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const rejectBtn = page.locator('#lucky-consent-reject');
    if (await rejectBtn.isVisible()) {
      await rejectBtn.click();
    }

    const primaryCta = page.locator('[data-cro="hero-primary-cta"]');
    const deliveryCta = page.locator('[data-cro="hero-delivery-eligibility"]');

    await expect(primaryCta).toBeVisible();
    await expect(deliveryCta).toBeVisible();

    const primaryBox = await primaryCta.boundingBox();
    const deliveryBox = await deliveryCta.boundingBox();

    expect(primaryBox).not.toBeNull();
    expect(deliveryBox).not.toBeNull();

    // Verify both are reachable without scroll (within 844px screen height)
    expect(primaryBox!.y + primaryBox!.height).toBeLessThanOrEqual(844);
    expect(deliveryBox!.y + deliveryBox!.height).toBeLessThanOrEqual(844);
  });

  test('shortcut_icons_have_contrast_in_both_themes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const theme of ['light', 'dark'] as const) {
      await page.goto('/');
      const rejectBtn = page.locator('#lucky-consent-reject');
      if (await rejectBtn.isVisible()) {
        await rejectBtn.click();
      }

      // Start each theme away from the previous shortcut's hover target.
      await page.mouse.move(0, 0);
      await page.evaluate((t) => {
        if (t === 'dark') {
          document.documentElement.setAttribute('data-theme', 'dark');
        } else {
          document.documentElement.removeAttribute('data-theme');
        }
      }, theme);

      const shortcutLink = page
        .getByRole('region', { name: 'Shop by Category' })
        .locator('a.group')
        .first();
      await expect(shortcutLink).toBeVisible();

      const iconWell = shortcutLink.locator('span.rounded-full').first();
      await expect(iconWell).toBeVisible();

      expect(await shortcutLink.evaluate((el) => el.matches(':hover'))).toBe(false);
      // Check resting contrast
      const restingColors = await iconWell.evaluate((el) => {
        const style = window.getComputedStyle(el);
        return { color: style.color, bg: style.backgroundColor };
      });

      const restingContrast = getContrast(parseRgb(restingColors.color), parseRgb(restingColors.bg));
      expect(restingContrast, `Resting contrast in ${theme} should be >= 3:1`).toBeGreaterThanOrEqual(3.0);

      // Check hover state
      await shortcutLink.hover();
      await expect.poll(async () => {
        const hoverColors = await iconWell.evaluate((el) => {
          const style = window.getComputedStyle(el);
          return { color: style.color, bg: style.backgroundColor };
        });
        return getContrast(parseRgb(hoverColors.color), parseRgb(hoverColors.bg));
      }, {
        message: `Hover contrast in ${theme} should be >= 3:1`,
      }).toBeGreaterThanOrEqual(3.0);
    }
  });

  test('actions_fit_at_320_and_meet_touch_target_and_contrast_minimums', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/');

    const rejectBtn = page.locator('#lucky-consent-reject');
    if (await rejectBtn.isVisible()) {
      await rejectBtn.click();
    }

    const primaryCta = page.locator('[data-cro="hero-primary-cta"]');
    const deliveryCta = page.locator('[data-cro="hero-delivery-eligibility"]');

    await expect(primaryCta).toBeVisible();
    await expect(deliveryCta).toBeVisible();

    const primaryBox = await primaryCta.boundingBox();
    const deliveryBox = await deliveryCta.boundingBox();

    expect(primaryBox).not.toBeNull();
    expect(deliveryBox).not.toBeNull();

    // Verify touch targets >= 44x44px
    expect(primaryBox!.width).toBeGreaterThanOrEqual(44);
    expect(primaryBox!.height).toBeGreaterThanOrEqual(44);
    expect(deliveryBox!.width).toBeGreaterThanOrEqual(44);
    expect(deliveryBox!.height).toBeGreaterThanOrEqual(44);

    const viewAll = page.getByRole('link', { name: /View All/i });
    const viewAllBox = await viewAll.boundingBox();
    expect(viewAllBox!.width).toBeGreaterThanOrEqual(44);
    expect(viewAllBox!.height).toBeGreaterThanOrEqual(44);

    const factTextSizes = await page
      .locator('.grocer-facts li strong, .grocer-facts li div span')
      .evaluateAll((elements) =>
        elements.map((element) => Number.parseFloat(getComputedStyle(element).fontSize)),
      );
    expect(factTextSizes.length).toBeGreaterThan(0);
    expect(factTextSizes.every((size) => size >= 11)).toBe(true);

    // Verify normal text contrast >= 4.5:1
    const deliveryColors = await deliveryCta.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return { color: style.color, bg: style.backgroundColor };
    });
    const deliveryContrast = getContrast(parseRgb(deliveryColors.color), parseRgb(deliveryColors.bg));
    expect(deliveryContrast, 'Delivery link normal text contrast should be >= 4.5:1').toBeGreaterThanOrEqual(4.5);
  });
});

for (const path of ['/', '/bn']) {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1280, 720], [1280, 768], [1024, 600]]) {
    test(`first visit keeps search clear of privacy choices at ${width}x${height} on ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      const banner = page.locator('.home-consent-slot #lucky-consent-banner');
      const toggle = page.locator('.home-privacy-toggle');
      const search = width < 768 ? page.locator('.campaign-hero form input[name="q"]') : page.locator('header input[type="search"]:visible');
      const suggestedGroup = page.getByRole('group', {
        name: path === '/' ? 'Suggested grocery searches' : 'কেনাকাটার জন্য জনপ্রিয় অনুসন্ধান',
      });
      const categoryShortcuts = page
        .getByRole('region', { name: path === '/' ? 'Shop by Category' : 'ক্যাটাগরিতে বাজার' })
        .getByRole('link');
      const shortcuts = width >= 768 ? suggestedGroup.getByRole('link') : categoryShortcuts;
      await expect(shortcuts.first()).toBeVisible();
      if (width < 768) {
        await expect(suggestedGroup).toBeHidden();
      }
      await expect(toggle).toHaveCount(1);
      await expect(page.locator('#lucky-consent-banner')).toHaveCount(1);
      const desktop = width >= 768 && height >= 700;
      if (desktop) {
        await expect(toggle).toBeVisible();
        await expect(banner).toBeHidden();
        expect((await toggle.boundingBox())!.x + (await toggle.boundingBox())!.width).toBeLessThanOrEqual(72);
        // Discovery is below the bundle cards; verify shortcuts are present and usable after scroll.
        if (width === 1280) {
          expect(await shortcuts.count()).toBeGreaterThanOrEqual(4);
          for (const link of (await shortcuts.all()).slice(0, 4)) {
            await link.scrollIntoViewIfNeeded();
            await link.click({ trial: true });
          }
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        await toggle.click();
        await expect(banner).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(banner).toBeHidden();
        await expect(toggle).toBeVisible();
        await toggle.click();
      } else {
        await expect(toggle).toBeHidden();
      }
      await expect(banner).toBeVisible();
      const notice = await banner.boundingBox();
      const field = await search.boundingBox();
      expect(field!.y + field!.height).toBeLessThanOrEqual(notice!.y);
      if (desktop) {
        await expect(banner).toHaveCSS('position', 'fixed');
        expect(notice!.x).toBeLessThan(100);
        expect(height - notice!.y - notice!.height).toBeCloseTo(16, 0);
      } else {
        await expect(banner).toHaveCSS('position', 'static');
        const hero = await page.locator('.campaign-hero').boundingBox();
        expect(notice!.y).toBeGreaterThanOrEqual(hero!.y + hero!.height);
      }
      expect(field!.y + field!.height).toBeLessThanOrEqual(height - (width < 768 ? 60 : 0));
      for (const choice of ['reject', 'accept']) {
        const button = banner.locator(`#lucky-consent-${choice}`);
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await button.click({ trial: true });
      }
      await banner.locator('#lucky-consent-reject').click();
      await expect(banner).toBeHidden();
      await expect(toggle).toBeHidden();
      await search.click({ trial: true });
    });
  }
}

for (const path of ['/', '/bn']) {
  test(`homepage FAQ supports keyboard navigation and collapse on ${path}`, async ({ page }) => {
    await page.goto(path);
    const faq = page.locator('section[aria-labelledby="home-faq"]');
    const questions = faq.getByRole('button');
    await expect(questions).toHaveCount(6);
    await expect(faq.locator('[data-slot="accordion-content"] p')).toHaveCount(6);
    await expect(faq.getByRole('region')).toHaveCount(0);
    await questions.first().press('Enter');
    await expect(questions.first()).toHaveAttribute('aria-expanded', 'true');
    await questions.first().press('ArrowDown');
    await expect(questions.nth(1)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(questions.first()).toHaveAttribute('aria-expanded', 'false');
    await expect(faq.getByRole('region')).toHaveCount(1);
    await expect(faq.getByRole('region')).toContainText(path === '/' ? '৳500' : '৳৫০০');
    await questions.nth(1).press('Enter');
    await expect(faq.getByRole('region')).toHaveCount(0);
  });
}

for (const path of ['/', '/bn']) {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    test(`FAQ arrow receives the tap instead of chat at ${width}px on ${path}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      const chat = page.locator('a.fixed[href^="https://wa.me/"]');
      const banner = page.locator('.home-consent-slot #lucky-consent-banner');
      await expect(banner).toBeVisible();
      await banner.scrollIntoViewIfNeeded();
      await expect(chat).toBeHidden();
      await banner.locator('#lucky-consent-reject').click();
      await expect(banner).toBeHidden();
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      // A populated bundle grid can also reserve the floating chat position.
      const questions = page.locator('section[aria-labelledby="home-faq"]').getByRole('button');
      await questions.nth(1).click();
      await expect(questions.nth(1)).toHaveAttribute('aria-expanded', 'true');
      const fourth = questions.nth(3);
      const arrow = fourth.locator('svg');
      await arrow.evaluate((el, y) => {
        const box = el.getBoundingClientRect();
        window.scrollBy({ top: box.y + box.height / 2 - y, behavior: 'instant' });
      }, height - 76 - 24);
      await expect(chat).toBeHidden();
      const box = await arrow.boundingBox();
      const x = box!.x + box!.width / 2;
      const y = box!.y + box!.height / 2;
      expect(Math.abs(y - (height - 76 - 24))).toBeLessThan(2);
      await expect.poll(() => fourth.evaluate((el, point) =>
        el.contains(document.elementFromPoint(point.x, point.y)), { x, y })).toBe(true);
      await page.mouse.click(x, y);
      await expect(fourth).toHaveAttribute('aria-expanded', 'true');
      await page.evaluate(() => window.scrollTo(0, 0));
      const avoidInViewport = await page
        .locator('section[aria-labelledby="home-faq"], [data-whatsapp-avoid], .bundle-grid')
        .evaluateAll((elements) =>
          elements.some((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0;
          }),
        );
      if (avoidInViewport) await expect(chat).toBeHidden();
      else await expect(chat).toBeVisible();
    });
  }
}
