import { expect, test } from 'bloodwright-core/test';

test.describe('Search suggestions and catalog filters', () => {
  test('search suggestions use a readable foreground and surface', async ({ page }) => {
    await page.goto('/category');

    const viewport = page.viewportSize();
    const header = page.getByRole('banner');
    const searchInput = header.getByRole('searchbox').filter({ visible: true });
    await searchInput.click();

    const suggestions = page.getByRole('region', { name: 'Search suggestions' });
    await expect(suggestions).toBeVisible();

    const popularSearch = suggestions.getByRole('button', { name: 'Eggs' });
    await expect(popularSearch).toBeVisible();

    const contrast = await popularSearch.evaluate((element) => {
      const foreground = getComputedStyle(element).color;
      const background = getComputedStyle(element.closest('[role="region"]')!).backgroundColor;

      const parseRgb = (value: string) => {
        const channels = value.match(/\d+(?:\.\d+)?/g)?.slice(0, 3).map(Number);
        if (!channels || channels.length !== 3) throw new Error(`Unsupported color: ${value}`);
        return channels;
      };
      const luminance = (channels: number[]) => {
        const linear = channels.map((channel) => {
          const normalized = channel / 255;
          return normalized <= 0.04045
            ? normalized / 12.92
            : ((normalized + 0.055) / 1.055) ** 2.4;
        });
        return (0.2126 * linear[0]) + (0.7152 * linear[1]) + (0.0722 * linear[2]);
      };

      const foregroundLuminance = luminance(parseRgb(foreground));
      const backgroundLuminance = luminance(parseRgb(background));
      return (
        (Math.max(foregroundLuminance, backgroundLuminance) + 0.05)
        / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
      );
    });

    expect(contrast).toBeGreaterThanOrEqual(4.5);
  });

  test('desktop price filter is visible and preserves unrelated query parameters', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 768, 'Desktop header filters are intentionally hidden on mobile');

    await page.goto('/category?q=milk&theme=deals');

    const priceFilter = page.getByRole('checkbox', { name: 'Under ৳100' });
    await expect(priceFilter).toBeVisible();
    await priceFilter.click();
    await expect(page).toHaveURL(/price=0-100/);
    await expect(priceFilter).toBeChecked();
    await expect(page).toHaveURL(/q=milk/);
    await expect(page).toHaveURL(/theme=deals/);
  });
});
