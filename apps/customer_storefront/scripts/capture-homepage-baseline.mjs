// Prerequisite: Playwright Chromium (`npx playwright install chromium`), or run
// via `npm run baseline:capture --workspace=customer_storefront`, which installs it first.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const baseUrl = process.env.BASELINE_BASE_URL || 'http://127.0.0.1:3000';
const environment = process.env.BASELINE_ENVIRONMENT || 'unspecified local capture; set BASELINE_ENVIRONMENT to the actual data source';
const headSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const shortSha = headSha.slice(0, 8);
const capturedAt = new Date().toISOString();
const outputRoot = join(homedir(), '.local/share/luckystore/visual-evidence/working/baseline-homepage');
const finalDir = join(outputRoot, shortSha);
await mkdir(outputRoot, { recursive: true });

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

async function waitForHomepageReady(page, scenario) {
  await page.waitForLoadState('load');
  const marker = page.locator('main#main-content #campaign-hero-title');
  try {
    await marker.waitFor({ state: 'visible', timeout: 30000 });
  } catch (error) {
    throw new Error(`[${scenario.id}] Homepage hero marker did not become visible at ${scenario.route}`, { cause: error });
  }

  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });

  // Wait for layout dimensions and layout-shift entries to stop changing so late
  // hydration or content settling is included in the recorded metrics.
  const deadline = Date.now() + 10000;
  const pollIntervalMs = 200;
  const requiredStablePolls = 3;
  let previous = null;
  let stablePolls = 0;
  while (Date.now() < deadline) {
    const state = await page.evaluate(() => ({
      layoutShiftCount: window.__homepageBaselineLayoutShifts?.length ?? 0,
      scrollHeight: document.documentElement.scrollHeight,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    if (
      previous
      && state.layoutShiftCount === previous.layoutShiftCount
      && state.scrollHeight === previous.scrollHeight
      && state.scrollWidth === previous.scrollWidth
    ) {
      stablePolls += 1;
    } else {
      stablePolls = 0;
    }
    if (stablePolls >= requiredStablePolls) return;
    previous = state;
    await page.waitForTimeout(pollIntervalMs);
  }
  throw new Error(`[${scenario.id}] Homepage layout did not stabilize within 10s at ${scenario.route}`);
}

function assertNoPageErrors(scenario, errors) {
  if (errors.length === 0) return;
  throw new Error(
    `[${scenario.id}] Unexpected page error(s) at ${scenario.route}:\n${errors.map((message) => `- ${message}`).join('\n')}`,
  );
}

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

const tempDir = await mkdtemp(join(outputRoot, `.${shortSha}-capture-`));
const backupPath = join(outputRoot, `.${shortSha}-backup-${process.pid}-${Date.now()}`);
let committed = false;
let backupDir = null;
const captures = [];

async function restorePreviousBaseline() {
  if (!backupDir) return;
  const source = backupDir;
  try {
    await rename(source, finalDir);
    backupDir = null;
  } catch (restoreError) {
    const reason = restoreError instanceof Error ? restoreError.message : String(restoreError);
    throw new Error(
      `Could not restore previous baseline from ${source} to ${finalDir}: ${reason}`,
      { cause: restoreError },
    );
  }
}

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
      window.__homepageBaselineLayoutShifts = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__homepageBaselineLcpMs = entry.startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__homepageBaselineLayoutShifts.push({
            startTime: entry.startTime,
            value: entry.value,
            hadRecentInput: entry.hadRecentInput,
          });
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    const url = new URL(scenario.route, baseUrl).href;
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (!response || !response.ok()) {
      const status = response ? response.status() : 'no response';
      await context.close();
      throw new Error(`[${scenario.id}] Homepage returned HTTP ${status} for ${url}`);
    }
    await waitForHomepageReady(page, scenario);
    assertNoPageErrors(scenario, errors);

    const metrics = await page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => r()));
      const nav = performance.getEntriesByType('navigation')[0];
      const paints = Object.fromEntries(performance.getEntriesByType('paint').map((p) => [p.name, Math.round(p.startTime)]));
      const clsEntries = (window.__homepageBaselineLayoutShifts ?? [])
        .filter((e) => !e.hadRecentInput && e.value > 0)
        .sort((a, b) => a.startTime - b.startTime);
      let maxSessionValue = 0;
      let sessionValue = 0;
      let sessionStart = 0;
      let lastEntryTime = 0;
      for (const entry of clsEntries) {
        if (
          sessionValue === 0
          || entry.startTime - lastEntryTime >= 1000
          || entry.startTime - sessionStart >= 5000
        ) {
          sessionValue = entry.value;
          sessionStart = entry.startTime;
        } else {
          sessionValue += entry.value;
        }
        lastEntryTime = entry.startTime;
        maxSessionValue = Math.max(maxSessionValue, sessionValue);
      }
      const longtasks = performance.getEntriesByType('longtask').length;
      return {
        fcpMs: paints['first-contentful-paint'] ?? null,
        lcpMs: typeof window.__homepageBaselineLcpMs === 'number'
          ? Math.round(window.__homepageBaselineLcpMs)
          : null,
        cls: Number(maxSessionValue.toFixed(4)),
        longtasks,
        ttfbMs: nav ? Math.round(nav.responseStart) : null,
        transferSize: nav?.transferSize ?? null,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });

    const file = `${scenario.id}.png`;
    const path = join(tempDir, file);
    await page.screenshot({ path, fullPage: false, animations: 'disabled' });
    assertNoPageErrors(scenario, errors);
    const meta = await sharp(path).metadata();
    captures.push({ ...scenario, file, sha256: '', width: meta.width, height: meta.height, errors, ...metrics });
    await context.close();
  }

  for (const c of captures) {
    c.sha256 = createHash('sha256').update(await readFile(join(tempDir, c.file))).digest('hex');
  }

  const manifest = { schemaVersion: 1, headSha, capturedAt, environment, baseUrl, captures };
  await writeFile(join(tempDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  const esc = (v) => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  const cards = captures.map((c) => `<section><h2>${esc(c.label)} — <code>${c.width}×${c.height}</code></h2><p><code>${esc(c.route)}</code> · LCP ${c.lcpMs}ms · CLS ${c.cls} · FCP ${c.fcpMs}ms</p><img src="${c.file}" alt="${esc(c.label)}" style="max-width:100%"></section>`).join('');
  await writeFile(join(tempDir, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Homepage baseline — ${shortSha}</title><style>body{margin:0 auto;max-width:1500px;padding:24px;font:16px/1.5 system-ui;background:#f5f2ea}section{margin-bottom:28px;padding:20px;border:1px solid #c9c0af;border-radius:16px;background:#fff}img{display:block;max-width:100%;height:auto;border:1px solid #aaa}</style></head><body><header><h1>Homepage baseline — ${shortSha}</h1><p>${capturedAt} · ${esc(environment)}</p></header>${cards}</body></html>`);

  // Swap the completed capture into place only after every file has been written.
  try {
    await rename(finalDir, backupPath);
    backupDir = backupPath;
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  await rename(tempDir, finalDir);
  committed = true;
  if (backupDir) {
    const staleBackup = backupDir;
    await rm(staleBackup, { recursive: true, force: true });
    backupDir = null;
  }
  console.log(finalDir);
} catch (error) {
  if (!committed && backupDir) {
    const pendingBackup = backupDir;
    try {
      await restorePreviousBaseline();
    } catch (restoreError) {
      throw new AggregateError(
        [error, restoreError],
        `Baseline capture failed and the previous baseline could not be restored. Previous baseline remains at ${pendingBackup}; original error: ${error instanceof Error ? error.message : String(error)}; restore error: ${restoreError instanceof Error ? restoreError.message : String(restoreError)}`,
      );
    }
  }
  throw error;
} finally {
  await browser.close();
  if (!committed) {
    await rm(tempDir, { recursive: true, force: true });
  }
}
