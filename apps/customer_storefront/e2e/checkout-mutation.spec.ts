// Chromium-only: real order mutation flow against the isolated Supabase test project is not yet qualified on Blood Browser.
import { test, expect, Page } from '@playwright/test';
import { getMutationSafety } from './support/mutationSafety';

const mutationSafety = getMutationSafety();
const canMutatePreview = mutationSafety.allowed;

async function openFirstProduct(page: Page) {
  await page.goto('/');
  const firstProduct = page.getByTestId('grid-product-card').first();
  await expect(firstProduct).toBeVisible({ timeout: 10000 });
  await firstProduct.getByRole('link', { name: /^Quick view:/ }).click();
  const preview = page.getByRole('dialog');
  await expect(preview).toBeVisible();
  await preview.getByRole('link', { name: 'Full product details' }).click();
  await page.waitForURL(/\/product\//);
  await expect(page.locator('h1')).toBeVisible();
}

async function getFirstProductStockStatus(page: Page): Promise<'in-stock' | 'out-of-stock'> {
  const addButton = page.getByRole('button', { name: 'Add to Cart', exact: true }).first();
  const outOfStockButton = page.getByRole('button', { name: 'Out of stock', exact: true }).first();
  const alreadyInCart = page.getByRole('button', { name: 'Increase quantity' }).first();

  try {
    return await Promise.race([
      addButton.waitFor({ state: 'visible', timeout: 10000 }).then(() => 'in-stock' as const),
      alreadyInCart.waitFor({ state: 'visible', timeout: 10000 }).then(() => 'in-stock' as const),
      outOfStockButton.waitFor({ state: 'visible', timeout: 10000 }).then(() => 'out-of-stock' as const),
    ]);
  } catch {
    throw new Error('Product page did not render Add to Cart or Out of stock within 10s');
  }
}

async function addFirstInStockProductToCart(page: Page): Promise<boolean> {
  await openFirstProduct(page);
  const status = await getFirstProductStockStatus(page);
  if (status === 'out-of-stock') {
    return false;
  }

  const addButton = page.getByRole('button', { name: 'Add to Cart', exact: true }).first();
  if (await addButton.isVisible()) {
    await addButton.click();
  }
  await page
    .getByRole('button', { name: /Cart \(\d+ items?/ })
    .waitFor({ state: 'visible', timeout: 5000 });
  // Ensure cart state has flushed to localStorage before full-page navigation to /checkout.
  await page.waitForFunction(() => {
    try {
      const raw = localStorage.getItem('lucky-cart');
      const items = raw ? JSON.parse(raw) : [];
      return Array.isArray(items) && items.length > 0;
    } catch {
      return false;
    }
  }, undefined, { timeout: 5000 });
  return true;
}

test.describe('Isolated Supabase order integration', () => {
  test.setTimeout(120000);

  test('creates one real order only on an approved test project', async ({ page }) => {
    test.skip(!canMutatePreview, mutationSafety.reason);

    const added = await addFirstInStockProductToCart(page);
    if (!added) {
      test.skip(true, 'First product is out of stock, skipping checkout integration test');
      return;
    }

    await page.goto('/checkout');
    await page.fill('[data-testid="checkout-name-input"]', 'Isolated Test Order');
    await page.fill('[data-testid="checkout-phone-input"]', '01712345678');
    await page.fill('[data-testid="checkout-address-input"]', 'Approved Supabase test project only');
    await page.click('[data-testid="checkout-review-btn"]');
    const checkoutResponsePromise = page.waitForResponse(
      (response) => response.url().endsWith('/api/checkout') && response.request().method() === 'POST',
    );
    const [checkoutResponse] = await Promise.all([
      checkoutResponsePromise,
      page.click('[data-testid="checkout-place-order-btn"]'),
    ]);
    let checkoutError = '';
    if (!checkoutResponse.ok()) {
      const payload = await checkoutResponse.json().catch(() => null);
      checkoutError = typeof payload?.error === 'string' ? payload.error : 'No safe error detail returned';
    }
    expect(checkoutResponse.status(), checkoutError).toBe(200);

    await page.waitForURL(/\/order/);
    await expect(page.locator('[data-testid="order-confirmed-heading"]')).toBeVisible();
  });
});
