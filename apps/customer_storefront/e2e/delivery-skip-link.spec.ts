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
