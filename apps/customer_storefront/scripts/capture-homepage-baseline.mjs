// Prerequisite: Playwright Chromium (`npx playwright install chromium`), or run
// via `npm run baseline:capture --workspace=customer_storefront`, which installs it first.
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const baseUrl = process.env.BASELINE_BASE_URL || 'http://127.0.0.1:3000';
const environment = process.env.BASELINE_ENVIRONMENT || 'local dev server; NEXT_PUBLIC_SUPABASE_URL unwired (catalogue fallback)';
const headSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const shortSha = headSha.slice(0, 8);
const capturedAt = new Date().toISOString();
const outputRoot = join(homedir(), '.local/share/luckystore/visual-evidence/working/baseline-homepage');
const finalDir = join(outputRoot, shortSha);
await mkdir(finalDir, { recursive: true });

const scenarios = [
  { id: 'mobile-en-light', label: 'Mobile EN Light', route: '/', locale: 'en', theme: 'light', width: 412, height: 915 },
  { id: 'mobile-en-dark', label: 'Mobile EN Dark', route: '/', locale: 'en', theme: 'dark', width: 412, height: 915 },
  { id: 'mobile-bn-light', label: 'Mobile BN Light', route: '/bn', locale: 'bn', theme: 'light', width: 412, height: 915 },
  { id: 'mobile-bn-dark', label: 'Mobile BN Dark', route: '/bn', locale: 'bn', theme: 'dark', width: 412, height: 915 },
  { id: 'desktop-en-light', label: 'Desktop EN Light', route: '/', locale: 'en', theme: 'light', width: 1440, height: 900 },
  { id: 'desktop-en-dark', label: 'Desktop EN Dark', route: '/', locale: 'en', theme: 'dark', width: 1440, height: 900 },
  { id: 'desktop-bn-light', label: 'Desktop BN Light', route: '/bn', locale: 'bn', theme: 'light', width: 1440, height: 900 },
  { id: 'desktop-bn-dark', label: 'Desktop BN Dark', route: '/bn', locale: 'bn', theme: 'dark', width: 1440, height: 900 },
];

let browser;
try {
  browser = await chromium.launch({ headless: true });
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("Executable doesn't exist") || message.includes('Please run the following command')) {
    throw new Error(
      'Playwright Chromium is not installed. Run `npm run baseline:capture --workspace=customer_storefront` or `npx playwright install chromium` and retry.',
      { cause: error },
    );
  }
  throw error;
}
const captures = [];

try {
  for (const scenario of scenarios) {
    const context = await browser.newContext({
      viewport: { width: scenario.width, height: scenario.height },
      deviceScaleFactor: scenario.width < 600 ? 2.625 : 1,
      locale: scenario.locale === 'bn' ? 'bn-BD' : 'en-GB',
    });
    await context.addInitScript((theme) => {
      localStorage.setItem('lucky-theme', theme);
    }, scenario.theme);
    await context.addInitScript(() => {
      window.__homepageBaselineLcpMs = null;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__homepageBaselineLcpMs = entry.startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(new URL(scenario.route, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2500);

    const metrics = await page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => r()));
      const nav = performance.getEntriesByType('navigation')[0];
      const paints = Object.fromEntries(performance.getEntriesByType('paint').map((p) => [p.name, Math.round(p.startTime)]));
      const clsEntries = performance.getEntriesByType('layout-shift').filter((e) => !e.hadRecentInput);
      const cls = clsEntries.reduce((sum, e) => sum + e.value, 0);
      const longtasks = performance.getEntriesByType('longtask').length;
      return {
        fcpMs: paints['first-contentful-paint'] ?? null,
        lcpMs: typeof window.__homepageBaselineLcpMs === 'number'
          ? Math.round(window.__homepageBaselineLcpMs)
          : null,
        cls: Number(cls.toFixed(4)),
        longtasks,
        ttfbMs: nav ? Math.round(nav.responseStart) : null,
        transferSize: nav?.transferSize ?? null,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });

    const file = `${scenario.id}.png`;
    const path = join(finalDir, file);
    await page.screenshot({ path, fullPage: false, animations: 'disabled' });
    const meta = await sharp(path).metadata();
    captures.push({ ...scenario, file, sha256: '', width: meta.width, height: meta.height, errors, ...metrics });
    await context.close();
  }

  const { createHash } = await import('node:crypto');
  const { readFile } = await import('node:fs/promises');
  for (const c of captures) {
    c.sha256 = createHash('sha256').update(await readFile(join(finalDir, c.file))).digest('hex');
  }

  const manifest = { schemaVersion: 1, headSha, capturedAt, environment, baseUrl, captures };
  await writeFile(join(finalDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  const esc = (v) => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const cards = captures.map((c) => `<section><h2>${esc(c.label)} — <code>${c.width}×${c.height}</code></h2><p><code>${esc(c.route)}</code> · LCP ${c.lcpMs}ms · CLS ${c.cls} · FCP ${c.fcpMs}ms</p><img src="${c.file}" alt="${esc(c.label)}" style="max-width:100%"></section>`).join('');
  await writeFile(join(finalDir, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Homepage baseline — ${shortSha}</title><style>body{margin:0 auto;max-width:1500px;padding:24px;font:16px/1.5 system-ui;background:#f5f2ea}section{margin-bottom:28px;padding:20px;border:1px solid #c9c0af;border-radius:16px;background:#fff}img{display:block;max-width:100%;height:auto;border:1px solid #aaa}</style></head><body><header><h1>Homepage baseline — ${shortSha}</h1><p>${capturedAt} · ${esc(environment)}</p></header>${cards}</body></html>`);
  console.log(finalDir);
} finally {
  await browser.close();
}
