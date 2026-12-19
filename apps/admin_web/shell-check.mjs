import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const previewUrl = process.env.SHELL_PREVIEW_URL ?? 'http://localhost:5173/shell-preview.html';
const shots = 'shell-shots';
mkdirSync(shots, { recursive: true });

const results = {};
const browser = await chromium.launch({ channel: 'chrome' });

async function desktop() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(previewUrl);
  await page.waitForSelector('.top-header');
  const collapsed = await page.evaluate(() => {
    const rect = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    return {
      sidebar: rect('.sidebar'),
      main: rect('.main-content'),
      header: rect('.top-header'),
      search: rect('.search-container'),
      heading: rect('.dashboard-container h1'),
      sidebarWidth: getComputedStyle(document.querySelector('.sidebar')).width,
      gridColumns: getComputedStyle(document.querySelector('.app-container')).gridTemplateColumns,
    };
  });
  await page.screenshot({ path: `${shots}/desktop-collapsed.png` });

  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await page.waitForFunction(() =>
    Number.parseFloat(getComputedStyle(document.querySelector('.sidebar')).width) > 100,
  );
  const expanded = await page.evaluate(() => {
    const rect = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    return {
      sidebar: rect('.sidebar'),
      main: rect('.main-content'),
      header: rect('.top-header'),
      search: rect('.search-container'),
      heading: rect('.dashboard-container h1'),
      sidebarWidth: getComputedStyle(document.querySelector('.sidebar')).width,
      gridColumns: getComputedStyle(document.querySelector('.app-container')).gridTemplateColumns,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  await page.screenshot({ path: `${shots}/desktop-expanded.png` });
  await page.close();
  return { collapsed, expanded };
}

async function mobile(width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(previewUrl);
  await page.waitForSelector('.top-header');
  const closed = await page.evaluate(() => {
    const rect = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const nav = document.querySelector('.mobile-bottom-nav');
    const links = [...document.querySelectorAll('.mobile-bottom-nav__link')];
    return {
      header: rect('.top-header'),
      drawer: rect('.sidebar'),
      drawerHidden: document.querySelector('.sidebar')?.className,
      bottomNav: rect('.mobile-bottom-nav'),
      linkWidths: links.map((l) => l.getBoundingClientRect().width),
      linkHeights: links.map((l) => l.getBoundingClientRect().height),
      navOverflow: nav ? nav.scrollWidth > nav.clientWidth : null,
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
      searchTrigger: rect('.header-search-trigger'),
      searchText: document.querySelector('.header-search-trigger span')?.textContent,
    };
  });
  await page.screenshot({ path: `${shots}/mobile-${width}-closed.png` });

  await page.getByRole('button', { name: 'Show sidebar' }).click();
  await page.waitForTimeout(350);
  const open = await page.evaluate(() => {
    const rect = (sel) => document.querySelector(sel)?.getBoundingClientRect();
    const drawer = document.querySelector('.sidebar');
    const navScroll = document.querySelector('.sidebar-nav-container');
    const footer = document.querySelector('.sidebar > footer');
    const header = document.querySelector('.top-header');
    navScroll.scrollTop = navScroll.scrollHeight;
    return {
      header: rect('.top-header'),
      headerHiddenClass: header.className,
      drawer: rect('.sidebar'),
      backdrop: rect('.sidebar-backdrop'),
      footer: rect('.sidebar > footer'),
      bottomNav: rect('.mobile-bottom-nav'),
      navCanScroll: navScroll.scrollHeight > navScroll.clientHeight,
      navScrolledToBottom:
        Math.abs(navScroll.scrollTop + navScroll.clientHeight - navScroll.scrollHeight) < 2,
      footerVisible:
        footer.getBoundingClientRect().top >= 0 &&
        footer.getBoundingClientRect().bottom <= window.innerHeight,
      topHit: document.elementFromPoint(window.innerWidth / 2, 28)?.className,
      drawerTopAtHeaderBottom:
        Math.abs(drawer.getBoundingClientRect().top - header.getBoundingClientRect().bottom) < 1,
      drawerBottomAtNavTop:
        Math.abs(drawer.getBoundingClientRect().bottom - document.querySelector('.mobile-bottom-nav').getBoundingClientRect().top) < 1,
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  await page.screenshot({ path: `${shots}/mobile-${width}-open.png` });

  // Search open/focus/close keyboard path.
  const searchButton = page.getByRole('button', { name: 'Search' });
  await searchButton.click();
  await page.waitForSelector('[role="dialog"]');
  const searchOpen = await page.evaluate(() => {
    const active = document.activeElement;
    const dialog = document.querySelector('[role="dialog"]');
    const input = dialog?.querySelector('input');
    return {
      dialogVisible: !!dialog,
      activeLabel: active?.getAttribute('aria-label'),
      activeIsDialogInput: active === input,
      inputInViewport: input ? input.getBoundingClientRect().bottom <= window.innerHeight : null,
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  await page.screenshot({ path: `${shots}/mobile-${width}-search.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const searchClosed = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      dialogGone: !document.querySelector('[role="dialog"]'),
      activeLabel: active?.getAttribute('aria-label'),
      activeText: active?.textContent?.trim(),
    };
  });

  // Drawer close via header toggle returns focus to it.
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  await page.waitForTimeout(350);
  const drawerClosed = await page.evaluate(() => ({
    drawerTransform: getComputedStyle(document.querySelector('.sidebar')).transform,
    backdropGone: !document.querySelector('.sidebar-backdrop'),
    activeId: document.activeElement?.id,
    headerVisible: document.querySelector('.top-header')?.getBoundingClientRect().height > 0,
    pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
  }));

  await page.close();
  return { closed, open, searchOpen, searchClosed, drawerClosed };
}

results.desktop = await desktop();
results.mobile390 = await mobile(390, 844);
results.mobile320 = await mobile(320, 568);

await browser.close();
console.log(JSON.stringify(results, null, 2));
