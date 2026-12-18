import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const seedSource = fs.readFileSync(new URL('./seed_test_storefront.js', import.meta.url), 'utf8');
const sqlFixture = fs.readFileSync(new URL('../../supabase/seed/storefront_test_fixtures.sql', import.meta.url), 'utf8');
const seoResponseContract = fs.readFileSync(
  new URL('../../apps/customer_storefront/e2e/seo-response-contract.spec.ts', import.meta.url),
  'utf8',
);

test('service-role fallback includes the Polar Kheer test fixture and its category', () => {
  assert.match(seedSource, /id: 'c0000000-0000-0000-0000-000000000008'[^\n]+name: 'Frozen Desserts'[^\n]+slug: 'frozen-desserts'/);
  assert.match(seedSource, /id: '79e0ece1-0c5e-4e2f-a003-d2f37b73fafb'[^\n]+name: 'Polar Kheer 1\/2 Liter'[^\n]+brand: 'Polar'[^\n]+price: 190[^\n]+mrp: 200[^\n]+cost: 170/);
  assert.match(seedSource, /category_id: 'c0000000-0000-0000-0000-000000000008'[^\n]+sku: 'IC-POL-K1L'[^\n]+image_url: 'https:\/\/images\.luckystore1947\.com\/products\/polar\/kheer-500ml-1-2l\.webp'/);
  assert.match(sqlFixture, /'79e0ece1-0c5e-4e2f-a003-d2f37b73fafb',[\s\S]{0,400}'Polar Kheer 1\/2 Liter',[\s\S]{0,160}'Polar',[\s\S]{0,100}190\.00,[\s\S]{0,50}200\.00,[\s\S]{0,50}170\.00,[\s\S]{0,100}'c0000000-0000-0000-0000-000000000008',[\s\S]{0,80}'IC-POL-K1L',[\s\S]{0,140}'https:\/\/images\.luckystore1947\.com\/products\/polar\/kheer-500ml-1-2l\.webp'/);
  assert.match(sqlFixture, /\('4acf0fb2-f831-4205-b9f8-e1e8b4e6e8fd', '79e0ece1-0c5e-4e2f-a003-d2f37b73fafb', 50, 0, 0\)/);
});

test('service-role fallback creates stock rows for every product fixture', () => {
  assert.match(seedSource, /const stockLevels = products\.map\(\(p\) => \(\{[\s\S]*?item_id: p\.id,[\s\S]*?qty: p\.id ===[^\n]+\? 0 : 50/);
});

test('product fixtures use unique URL ID prefixes', () => {
  const productBlock = seedSource.match(/const products = \[([\s\S]*?)\n  \];/)?.[1] ?? '';
  const serviceIds = [...productBlock.matchAll(/id: '(a074[0-9a-f-]{32})'/g)].map(([, id]) => id);
  const itemBlock = sqlFixture.split('INSERT INTO public.items (')[1]?.split('ON CONFLICT (id) DO UPDATE SET')[0] ?? '';
  const sqlIds = [...itemBlock.matchAll(/^\s*'(a074[0-9a-f-]{32})',\s*$/gm)].map(([, id]) => id);
  const prefixes = (ids) => ids.map((id) => id.replaceAll('-', '').slice(0, 8));

  assert.ok(serviceIds.length > 0, 'service-role product fixtures should be present');
  assert.ok(sqlIds.length > 0, 'SQL product fixtures should be present');
  assert.equal(new Set(prefixes(serviceIds)).size, serviceIds.length);
  assert.equal(new Set(prefixes(sqlIds)).size, sqlIds.length);
});

test('SEO response fixture seeds only a Bengali draft in every seed path', () => {
  assert.match(
    seoResponseContract,
    /\/product\/aarong-dairy-pure-liquid-milk--a0740002/,
  );
  assert.match(
    sqlFixture,
    /INSERT INTO public\.item_translations[\s\S]*?'a0740002-0000-0000-0000-000000000002'[\s\S]*?'bn'[\s\S]*?'draft'/,
  );
  assert.match(
    seedSource,
    /const itemTranslations = \[[\s\S]*?item_id: 'a0740002-0000-0000-0000-000000000002'[\s\S]*?locale: 'bn'[\s\S]*?review_status: 'draft'/,
  );
  assert.match(
    seedSource,
    /supabase\s*\.from\('item_translations'\)\s*\.upsert\(itemTranslations, \{ onConflict: 'item_id,locale' \}\)/,
  );
});

test('visual bundle fixtures exist in both seed paths with stock', () => {
  for (const [number, name] of [
    [10, 'Black Tea'],
    [11, 'Butter Biscuits'],
    [12, 'Nazirshail (Rahman) Loose'],
    [13, 'Fortified Soybean Oil 2L'],
  ]) {
    const suffix = String(number).padStart(12, '0');
    const id = `a074${String(number).padStart(4, '0')}-0000-0000-0000-${suffix}`;
    assert.ok(seedSource.includes(`id: '${id}'`) && seedSource.includes(`name: '${name}'`));
    assert.ok(sqlFixture.includes(`'${id}'`) && sqlFixture.includes(`'${name}'`));
    assert.ok(sqlFixture.includes(`'${id}', 50, 0, 0`));
  }
});
