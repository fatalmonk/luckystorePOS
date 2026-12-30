import { describe, expect, it } from 'vitest';
import { PRODUCT_IMAGE_ALT_MAX_GRAPHEMES, buildProductImageAlt, statesQuantity } from './productImageAlt';

describe('buildProductImageAlt', () => {
  it('returns the verified catalog name unchanged when it is already descriptive', () => {
    expect(buildProductImageAlt({ name: 'Aarong Pasteurized Liquid Milk 1000ml (Pouch)', brand: 'Aarong' }))
      .toBe('Aarong Pasteurized Liquid Milk 1000ml (Pouch)');
    expect(buildProductImageAlt({ name: 'Polar Kheer Ice Cream Tub 1L', brand: 'Polar' }))
      .toBe('Polar Kheer Ice Cream Tub 1L');
  });

  it('adds the verified brand when the catalog name omits it', () => {
    expect(buildProductImageAlt({ name: 'Chicken Sticks -1', brand: 'Kazifarms' }))
      .toBe('Kazifarms Chicken Sticks -1');
  });

  it('does not treat a brand substring as a brand mention', () => {
    expect(buildProductImageAlt({ name: 'Deluxe Soap Bar', brand: 'Lux' }))
      .toBe('Lux Deluxe Soap Bar');
  });

  it('appends the verified net quantity only when the name states none', () => {
    expect(buildProductImageAlt({ name: 'Radhuni Holud Gura', netQuantity: '100g' }))
      .toBe('Radhuni Holud Gura 100g');
    expect(buildProductImageAlt({ name: 'Radhuni Holud Gura 100 g', netQuantity: '100g' }))
      .toBe('Radhuni Holud Gura 100 g');
    expect(buildProductImageAlt({ name: 'Aarong Milk 1L', netQuantity: '1000ml' }))
      .toBe('Aarong Milk 1L');
  });

  it('never appends inferred packaging words', () => {
    const alt = buildProductImageAlt({ name: 'Radhuni Holud Gura 100g', netQuantity: '100g' });
    expect(alt).not.toMatch(/\bpack\b/);
    expect(alt).not.toContain('প্যাক');
    expect(alt).toBe('Radhuni Holud Gura 100g');
  });

  it('ignores the inventory sale unit entirely (no unit parameter exists)', () => {
    // `ProductImageAltInput` deliberately has no `unit` field: the sale unit
    // describes purchasing, not the image. Enforced by tsc; asserted here via
    // behavior with quantities only.
    expect(buildProductImageAlt({ name: 'Loose Miniket Rice', netQuantity: null }))
      .toBe('Loose Miniket Rice');
  });

  it('does not prepend a Latin brand to a published Bengali name (no cross-script duplication)', () => {
    expect(buildProductImageAlt({
      name: 'Radhuni Biryani Masala 40g',
      bengaliName: 'রাধুনী বিরিয়ানি মসলা ৪০ গ্রাম',
      brand: 'Radhuni',
      locale: 'bn',
    })).toBe('রাধুনী বিরিয়ানি মসলা ৪০ গ্রাম');
  });

  it('detects Bengali-script packaging words already present in the name without adding any', () => {
    expect(buildProductImageAlt({
      name: 'চা প্যাকেট',
      bengaliName: 'চা প্যাকেট',
      brand: 'Ispahani',
      locale: 'bn',
    })).toBe('চা প্যাকেট');
  });

  it('marks additional gallery images positionally without inventing visual details', () => {
    expect(buildProductImageAlt({ name: 'Polar Coffee Ice Cream Tub 1L', index: 1 }))
      .toBe('Polar Coffee Ice Cream Tub 1L — image 2');
    expect(buildProductImageAlt({ name: 'চা', locale: 'bn', index: 1 }))
      .toBe('চা — ছবি ২');
  });

  it('returns an empty string when no verified name is available', () => {
    expect(buildProductImageAlt({ name: '  ' })).toBe('');
  });

  it('clamps to the 180-grapheme maximum without splitting surrogate pairs', () => {
    const emoji = '🏅';
    const alt = buildProductImageAlt({ name: `${emoji.repeat(20)} ${'Very long product name '.repeat(12)}40g` });
    const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
    const count = Array.from(segmenter.segment(alt)).length;
    expect(count).toBeLessThanOrEqual(PRODUCT_IMAGE_ALT_MAX_GRAPHEMES);
    expect(alt.endsWith('…')).toBe(true);
    // No half-emoji: every surrogate pair survives intact.
    expect(alt.includes('\uFFFD')).toBe(false);
  });
});

describe('statesQuantity (bounded quantity matching)', () => {
  it('does not match a bounded substring of a larger figure', () => {
    expect(statesQuantity('Boost Standard Jar 150g', '50g')).toBe(false);
  });

  it('matches across whitespace differences', () => {
    expect(statesQuantity('Radhuni Holud Gura 100 g', '100g')).toBe(true);
    expect(statesQuantity('Radhuni Holud Gura 100g', '100 g')).toBe(true);
  });

  it('matches equivalent units', () => {
    expect(statesQuantity('Aarong Milk 1L', '1000ml')).toBe(true);
    expect(statesQuantity('Aarong Milk 1000ml', '1 l')).toBe(true);
    expect(statesQuantity('Rice 1kg', '1000g')).toBe(true);
  });

  it('rejects different figures and different unit bases', () => {
    expect(statesQuantity('Soap 100g', '150g')).toBe(false);
    expect(statesQuantity('Soap 100ml', '100g')).toBe(false);
    expect(statesQuantity('Soap 100g', '')).toBe(false);
  });
});
