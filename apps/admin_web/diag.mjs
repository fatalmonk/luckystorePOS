import { chromium } from '@playwright/test';
const previewUrl = process.env.SHELL_PREVIEW_URL ?? 'http://localhost:5173/shell-preview.html';
const browser = await chromium.launch({ channel: 'chrome' });
for (const width of [390, 320]) {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 844 } });
  await page.goto(previewUrl);
  await page.waitForSelector('.top-header');
  const info = await page.evaluate(() => {
    const h = document.querySelector('.top-header');
    const r = (el) => el && { x: el.getBoundingClientRect().x, w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, cls: el.className };
    const kids = [...h.children].map((el) => ({ tag: el.tagName, ...r(el) }));
    const rightKids = [...document.querySelector('.header-right').children].map((el) => ({ label: el.getAttribute('aria-label'), ...r(el) }));
    const cs = getComputedStyle(document.querySelector('.header-right'));
    const center = getComputedStyle(document.querySelector('.header-center'));
    const trigger = document.querySelector('.header-search-trigger');
    return {
      kids,
      rightKids,
      rightStyle: { flex: cs.flex, gap: cs.gap, width: cs.width },
      centerStyle: { flex: center.flex, width: center.width, minWidth: center.minWidth },
      trigger: { ...r(trigger), style: { width: getComputedStyle(trigger).width, minWidth: getComputedStyle(trigger).minWidth } },
      mq: matchMedia('(max-width: 767.98px)').matches,
    };
  });
  console.log(width, JSON.stringify(info, null, 2));
  await page.close();
}
await browser.close();
