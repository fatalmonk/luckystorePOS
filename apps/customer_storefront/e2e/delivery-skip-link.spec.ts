// Chromium-only: Blood Browser 0.1.12 does not focus #main-content after skip-link activation.
import { expect, test } from '@playwright/test';

for (const [path, label, home] of [
  ['/delivery', 'Skip to main content', '/'],
  ['/bn/delivery', 'মূল বিষয়বস্তুতে যান', '/bn'],
]) {
  test(`keyboard navigation bypasses the header on ${path}`, async ({ page }) => {
    await page.goto(path);
    const skip = page.getByRole('link', { name: label, exact: true });
    const main = page.getByRole('main');
    await expect(page.locator('#main-content')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(main).toBeFocused();
    await expect(main).toHaveAttribute('id', 'main-content');
    await page.keyboard.press('Tab');
    const firstLink = main.getByRole('link').first();
    await expect(firstLink).toBeFocused();
    await expect(firstLink).toHaveAttribute('href', home);
    await expect(firstLink).toBeInViewport();
  });
}

for (const path of ['/delivery', '/bn/delivery']) {
  test(`first visit keeps privacy choices clear of delivery details on ${path}`, async ({ page }) => {
    await page.goto(path);
    const notice = page.locator('#lucky-consent-banner');
    await expect(notice).toBeVisible();
    const main = page.getByRole('main');
    const table = main.getByRole('table');
    const home = main.getByRole('link').first();
    for (const [width, height] of [[320, 568], [1363, 936]]) {
      await page.setViewportSize({ width, height });
      const box = await notice.boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual((await main.boundingBox())!.y);
      expect(box!.y + box!.height).toBeLessThanOrEqual((await table.boundingBox())!.y);
      expect((await home.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const choices = notice.getByRole('button');
      await expect(choices).toHaveCount(2);
      await expect(choices.first()).toHaveClass((await choices.last().getAttribute('class'))!);
    }
    if (path === '/bn/delivery') {
      const coverage = main.getByRole('link', { name: 'ডেলিভারি এলাকার তথ্য' });
      expect((await coverage.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await coverage.click();
      await expect(page.locator('#areas-heading')).toBeInViewport();
    }
  });
}
