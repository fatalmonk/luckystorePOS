import { expect, test } from 'bloodwright-core/test';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const viewports = [
  { id: 'desktop-en', width: 1440, height: 940, locale: 'en' },
  { id: 'tablet-en', width: 820, height: 1180, locale: 'en' },
  { id: 'mobile-en', width: 390, height: 844, locale: 'en' },
  { id: 'small-bn', width: 320, height: 568, locale: 'bn' },
] as const;

test.describe('Responsive storefront review evidence', () => {
  test.skip(!process.env.STOREFRONT_CAPTURE_EVIDENCE, 'Run explicitly in the evidence workflow');

  for (const viewport of viewports) {
    for (const theme of ['light', 'dark'] as const) {
      test(`${viewport.id} ${theme}`, async ({ page, context }, testInfo) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await context.addInitScript((selectedTheme) => {
          localStorage.setItem('lucky-theme', selectedTheme);
          if (location.pathname.endsWith('/delivery')) localStorage.removeItem('lucky-analytics-consent');
          else localStorage.setItem('lucky-analytics-consent', 'denied');
        }, theme);
        const directory = join(process.cwd(), 'test-results', 'storefront-evidence', `${viewport.id}-${theme}`);
        await mkdir(directory, { recursive: true });
        const captures: Array<{ file: string; route: string; sha256: string }> = [];

        async function capture(name: string, route: string) {
          const file = `${name}.png`;
          const path = join(directory, file);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(overflow).toBeLessThanOrEqual(0);
          await page.screenshot({ path, animations: 'disabled' });
          const sha256 = createHash('sha256').update(await readFile(path)).digest('hex');
          captures.push({ file, route, sha256 });
        }

        const home = viewport.locale === 'bn' ? '/bn' : '/';
        const delivery = viewport.locale === 'bn' ? '/bn/delivery' : '/delivery';
        await page.goto(home, { waitUntil: 'networkidle' });
        if (theme === 'dark') await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        else await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
        await expect(page.locator('main')).toBeVisible();
        await capture('homepage', home);

        const bundles = page.locator('.bundle-grid');
        await expect(bundles).toBeVisible();
        const hasBundles = await bundles.isVisible();
        if (hasBundles) {
          await bundles.scrollIntoViewIfNeeded();
          await capture('bundles', home);
        }

        // Delivery starts with an undecided consent state.
        await page.goto(delivery, { waitUntil: 'networkidle' });
        await expect(page.locator('#lucky-consent-banner')).toBeVisible();
        if (theme === 'dark') await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        else await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
        await capture('delivery-consent', delivery);

        await writeFile(join(directory, 'manifest.json'), JSON.stringify({
          sourceHeadSha: process.env.EVIDENCE_SOURCE_SHA ?? 'local',
          testedCommitSha: process.env.GITHUB_SHA ?? 'local',
          capturedAt: new Date().toISOString(),
          environment: process.env.CI ? 'CI test Supabase catalogue' : 'local',
          browser: testInfo.project.name,
          viewport,
          theme,
          bundleAvailable: hasBundles,
          captures,
        }, null, 2) + '\n');
      });
    }
  }
});
