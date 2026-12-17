import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const scenarios = [
  { id: 'desktop-en', label: 'Desktop (EN)', route: '/delivery', locale: 'en', width: 1440, height: 940 },
  { id: 'tablet-en', label: 'Tablet (EN)', route: '/delivery', locale: 'en', width: 820, height: 1180 },
  { id: 'mobile-en', label: 'Mobile (EN)', route: '/delivery', locale: 'en', width: 390, height: 844 },
  { id: 'small-bn', label: 'Bengali Small (BN)', route: '/bn/delivery', locale: 'bn', width: 320, height: 568 },
];

function argument(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function isDevelopmentHmrError(message, environment) {
  return environment.includes('development server')
    && message.includes("WebSocket connection to 'ws://127.0.0.1:3001/_next/hmr");
}

async function sha256(path) {
  return createHash('sha256').update(await readFile(path)).digest('hex');
}

const pr = argument('pr');
if (!pr || !/^\d+$/.test(pr)) throw new Error('Usage: npm run evidence:capture -- --pr <number> [--base-url <url>]');

const baseUrl = argument('base-url', 'http://127.0.0.1:3001');
const environment = argument('environment', 'local server');
const headSha = git('rev-parse', 'HEAD');
const shortSha = headSha.slice(0, 8);
const outputRoot = argument(
  'output-root',
  join(homedir(), '.local/share/luckystore/visual-evidence/working'),
);
const finalDir = join(outputRoot, `pr-${pr}`, shortSha);
const tempDir = `${finalDir}.tmp-${process.pid}`;
const capturedAt = new Date().toISOString();

await mkdir(dirname(finalDir), { recursive: true });
await mkdir(tempDir, { recursive: false });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const captures = [];

try {
  for (const scenario of scenarios) {
    const context = await browser.newContext({
      viewport: { width: scenario.width, height: scenario.height },
      deviceScaleFactor: 1,
      locale: scenario.locale === 'bn' ? 'bn-BD' : 'en-GB',
    });
    await context.addInitScript(() => {
      localStorage.removeItem('lucky-analytics-consent');
      localStorage.setItem('lucky-theme', 'light');
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && !isDevelopmentHmrError(message.text(), environment)) {
        errors.push(message.text());
      }
    });

    await page.goto(new URL(scenario.route, baseUrl).href, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
    await page.evaluate(() => {
      if (localStorage.getItem('lucky-analytics-consent') !== null) {
        throw new Error('Expected an undecided consent fixture');
      }
      const banner = document.querySelector('#lucky-consent-banner');
      if (!(banner instanceof HTMLElement)) throw new Error('Consent banner is missing');
      banner.hidden = false;
    });
    await page.locator('#lucky-consent-banner').waitFor({ state: 'visible' });
    await page.locator('#main-content').waitFor({ state: 'visible' });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

    const file = `${scenario.id}.png`;
    const path = join(tempDir, file);
    await page.screenshot({ path, fullPage: false, animations: 'disabled' });
    const metadata = await sharp(path).metadata();
    if (metadata.width !== scenario.width || metadata.height !== scenario.height) {
      throw new Error(`${file}: expected ${scenario.width}x${scenario.height}, received ${metadata.width}x${metadata.height}`);
    }

    const measurements = await page.evaluate(() => {
      const notice = document.querySelector('#lucky-consent-banner')?.getBoundingClientRect();
      const main = document.querySelector('#main-content')?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        consentBottom: notice?.bottom ?? null,
        mainTop: main?.top ?? null,
      };
    });
    if (measurements.scrollWidth !== measurements.clientWidth) {
      throw new Error(`${file}: horizontal overflow ${measurements.scrollWidth}px > ${measurements.clientWidth}px`);
    }
    if (measurements.consentBottom === null || measurements.mainTop === null || measurements.consentBottom > measurements.mainTop) {
      throw new Error(`${file}: consent notice overlaps main content`);
    }

    captures.push({
      ...scenario,
      file,
      sha256: await sha256(path),
      errors,
      ...measurements,
    });
    await context.close();
  }

  const manifest = {
    schemaVersion: 1,
    pr: Number(pr),
    sourceHeadSha: headSha,
    testedCommitSha: headSha,
    capturedAt,
    environment,
    dataStatus: 'runtime data; inspect captures before sharing',
    theme: 'light',
    consentState: 'deterministic undecided first-visit fixture',
    baseUrl,
    captures,
  };
  await writeFile(join(tempDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  const cards = captures.map(capture => `
    <section>
      <h2>${escapeHtml(capture.label)} — <code>${capture.width}×${capture.height}</code></h2>
      <p><code>${escapeHtml(capture.route)}</code> · SHA-256 <code>${capture.sha256}</code></p>
      <img src="${capture.file}" alt="${escapeHtml(capture.label)} delivery consent evidence" width="${capture.width}" height="${capture.height}">
    </section>`).join('');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PR ${pr} visual evidence — ${shortSha}</title>
<style>body{margin:0 auto;max-width:1500px;padding:24px;font:16px/1.5 system-ui;background:#f5f2ea;color:#241f18}header,section{margin-bottom:28px;padding:20px;border:1px solid #c9c0af;border-radius:16px;background:#fff}img{display:block;max-width:100%;height:auto;border:1px solid #aaa}code{overflow-wrap:anywhere}</style>
</head><body><header><h1>PR ${pr} visual evidence</h1><p>Commit: <code>${headSha}</code></p><p>Captured: ${capturedAt} · ${escapeHtml(environment)} · light theme · first-visit consent · delivery routes</p></header>${cards}</body></html>`;
  await writeFile(join(tempDir, 'index.html'), html);
  await rename(tempDir, finalDir);
  console.log(finalDir);
} catch (error) {
  await rm(tempDir, { recursive: true, force: true });
  throw error;
} finally {
  await browser.close();
}
