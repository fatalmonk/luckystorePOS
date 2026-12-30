// Chromium-only: multi-viewport full-page screenshots exceed Blood Browser 0.1.12 page memory limits.
import { expect, test } from 'bloodwright-core/test';

test.describe('Storefront commerce surfaces', () => {
  test('keeps card hierarchy, weekly-deal treatment, and themes consistent', async ({ page, context }, testInfo) => {
    await context.addInitScript(() => {
      localStorage.setItem('lucky-theme', 'light');
    });

    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });

    await page.goto('/');
    await page.getByRole('heading', { name: 'Popular Right Now' }).waitFor();

    const card = page.getByTestId('grid-product-card').first();
    const image = card.getByRole('link', { name: /^Quick view:/ });
    const name = card.locator('a').nth(1);
    const unit = card.locator('p').first();
    const price = card.locator('.font-mono').first();
    const add = card.getByRole('button', { name: /^Add / });

    const [imageBox, nameBox, unitBox, priceBox, addBox] = await Promise.all([
      image.boundingBox(),
      name.boundingBox(),
      unit.boundingBox(),
      price.boundingBox(),
      add.boundingBox(),
    ]);

    expect(imageBox).not.toBeNull();
    expect(nameBox!.y).toBeGreaterThan(imageBox!.y + imageBox!.height);
    expect(unitBox!.y).toBeGreaterThan(nameBox!.y);
    expect(priceBox!.y).toBeGreaterThan(unitBox!.y);
    expect(addBox!.y).toBeGreaterThan(priceBox!.y);
    expect(addBox!.height).toBeGreaterThanOrEqual(44);

    const weeklyDeal = page.locator('.deal-panel').first();
    await expect(weeklyDeal).toBeVisible();
    await expect(weeklyDeal).toHaveCSS('background-color', 'rgb(246, 243, 236)');
    await expect(weeklyDeal.getByRole('heading', { name: 'Deal of the Week' })).toBeVisible();
    expect(consoleErrors).toEqual([]);

    await page.screenshot({
      path: testInfo.outputPath('commerce-light.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'Switch to dark mode' }).dispatchEvent('click');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(card).toHaveCSS('background-color', 'rgba(17, 17, 20, 0.72)');
    await expect(weeklyDeal).toHaveCSS('background-color', 'rgb(11, 11, 13)');

    await page.screenshot({
      path: testInfo.outputPath('commerce-dark.png'),
      fullPage: true,
      animations: 'disabled',
    });
  });
});
