// Optional local Playwright check. No network requests or image generation.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');

(async () => {
  const executablePath = process.env.CHROME_PATH;
  const browser = await chromium.launch({ executablePath, headless: true,
    args: ['--disable-background-networking'] });
  try {
    const context = await browser.newContext({ acceptDownloads: true });
    await context.route(/^https?:/, route => route.abort());
    await context.addInitScript(() => {
      // Exercise the export handler with a local stand-in for the CDN dependency.
      window.html2canvas = async (element, options) => {
        if (!element || options.scale !== 2) throw new Error('Invalid export options');
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 2;
        return canvas;
      };
    });
    const base = path.join(__dirname, '../skills/lucky-store-design-system/templates');
    for (const [file, action] of [
      ['weekly-deals-flyer.html', 'exportPNG()'],
      ['ice-cream-campaign-flyer.html', 'exportPNG()'],
      ['social-media-kit.html', "downloadTemplate('igFeed','fixture',1080,1350)"]
    ]) {
      const page = await context.newPage();
      await page.goto(pathToFileURL(path.join(base, file)).href, { waitUntil: 'load' });
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 10000 }),
        page.evaluate(action)
      ]);
      const bytes = await fs.readFile(await download.path());
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      console.log('PASS', file, download.suggestedFilename());
      await page.close();
    }
    console.log('CDN html2canvas rendering and remote fonts: NOT_RUN (network blocked)');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
