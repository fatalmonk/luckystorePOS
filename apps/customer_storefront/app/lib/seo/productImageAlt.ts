/**
 * Product image alt text builder.
 *
 * Alt text must describe the image using only attributes already verified for
 * the product record (catalog name, brand, verified net quantity, published
 * translation). It never invents variants, pack sizes, packaging words, claims,
 * or sensory details that the image is not known to show.
 *
 * Fallback precedence (applied by the calling components):
 *   1. Curated registry alt — human-verified image descriptions from
 *      `productGalleryRegistry` / enrichment `galleryImages` (most accurate,
 *      used verbatim, including on Bengali pages).
 *   2. `buildProductImageAlt` output — derived from verified catalog attributes.
 *   3. Empty string — only when no verified name exists; the component then
 *      renders its non-image fallback UI.
 */

export type ProductImageAltLocale = 'en' | 'bn';

export interface ProductImageAltInput {
  /** Canonical or localized product name. */
  name: string;
  /** Verified brand from the enrichment registry or catalog record. */
  brand?: string | null;
  /**
   * Verified net package quantity from the enrichment registry, e.g. "100g".
   * This is the printed package size — NOT the inventory sale unit (kg, pc),
   * which describes how the product is sold, not what the image shows.
   */
  netQuantity?: string | null;
  /** Published Bengali product name, when available. */
  bengaliName?: string | null;
  locale?: ProductImageAltLocale;
  /** Gallery position; 0 is the primary packshot. */
  index?: number;
}

/** Maximum alt length in graphemes, including any truncation ellipsis. */
export const PRODUCT_IMAGE_ALT_MAX_GRAPHEMES = 180;

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

/** Unit table normalized to { base: 'g' | 'ml', factor }. Only net-quantity units. */
const QUANTITY_UNITS: Record<string, { base: 'g' | 'ml'; factor: number }> = {
  g: { base: 'g', factor: 1 },
  gm: { base: 'g', factor: 1 },
  kg: { base: 'g', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  l: { base: 'ml', factor: 1000 },
  ltr: { base: 'ml', factor: 1000 },
  litre: { base: 'ml', factor: 1000 },
  liter: { base: 'ml', factor: 1000 },
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toBengaliDigits(value: string): string {
  return value.replace(/\d/g, (digit) => BN_DIGITS[Number(digit)]);
}

function isBengaliScript(value: string): boolean {
  return /[\u0980-\u09FF]/u.test(value);
}

function isLatinOnly(value: string): boolean {
  return /^[\p{Script=Latin}\p{N}\s.&'’()-]+$/u.test(value);
}

function containsBrand(name: string, brand: string): boolean {
  const normalizedBrand = brand.trim();
  if (!normalizedBrand) return false;
  // Latin brand names get a trailing boundary so "Lux" does not match "Deluxe".
  const pattern = isLatinOnly(normalizedBrand)
    ? new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(normalizedBrand)}(?![\\p{L}\\p{N}])`, 'iu')
    : new RegExp(escapeRegExp(normalizedBrand), 'iu');
  return pattern.test(name);
}

/** Parse strings like "100g", "100 g", "1L", "1.5 kg" into normalized (base, value). */
function parseQuantity(value: string): { base: 'g' | 'ml'; amount: number } | null {
  const match = value.match(/(\d+(?:\.\d+)?)\s*(g|gm|kg|ml|l|ltr|litre|liter)\b/i);
  if (!match) return null;
  const unit = QUANTITY_UNITS[match[2].toLowerCase()];
  const amount = Number.parseFloat(match[1]);
  if (!Number.isFinite(amount)) return null;
  return { base: unit.base, amount: amount * unit.factor };
}

/**
 * True when `text` already states the same verified quantity, using bounded
 * numeric comparison over normalized units — never a substring check.
 *
 * - "50g" is NOT matched inside "150g" (50 ≠ 150).
 * - "100 g" matches "100g" (whitespace-insensitive).
 * - "1L" matches "1000ml" (l → 1000 ml).
 */
export function statesQuantity(text: string, quantity: string): boolean {
  const target = parseQuantity(quantity);
  if (!target) return false;
  const regex = /(\d+(?:\.\d+)?)\s*(g|gm|kg|ml|l|ltr|litre|liter)\b/gi;
  for (const match of text.matchAll(regex)) {
    const unit = QUANTITY_UNITS[match[2].toLowerCase()];
    const amount = Number.parseFloat(match[1]) * unit.factor;
    if (unit.base === target.base && Math.abs(amount - target.amount) < 1e-6) return true;
  }
  return false;
}

/** True when `text` states any net-quantity figure at all. */
function statesAnyQuantity(text: string): boolean {
  return /(\d+(?:\.\d+)?)\s*(g|gm|kg|ml|l|ltr|litre|liter)\b/i.test(text);
}

/** Grapheme-safe segmentation with a code-point fallback for older runtimes. */
function graphemes(value: string): string[] {
  const SegmenterCtor = (globalThis as { Intl?: { Segmenter?: typeof Intl.Segmenter } }).Intl?.Segmenter;
  if (SegmenterCtor) {
    const segmenter = new SegmenterCtor('en', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(value), (segment) => segment.segment);
  }
  return Array.from(value);
}

function clampAlt(value: string, maxGraphemes = PRODUCT_IMAGE_ALT_MAX_GRAPHEMES): string {
  const parts = graphemes(value);
  if (parts.length <= maxGraphemes) return value;

  // Reserve one grapheme for the ellipsis; cut on a word boundary when possible.
  const keep = maxGraphemes - 1;
  const head = parts.slice(0, keep + 2).join('');
  const lastSpace = head.lastIndexOf(' ');
  const cut = lastSpace > keep / 2 ? head.slice(0, lastSpace) : parts.slice(0, keep).join('');
  return `${cut.trimEnd()}…`;
}

/**
 * Builds concise, descriptive alt text for a product image.
 *
 * Examples (English):
 * - "Radhuni Biryani Masala 40g" (quantity already verified in the name)
 * - "Kazifarms Chicken Sticks -1 50g" (verified quantity appended when absent)
 *
 * Examples (Bengali):
 * - "রাধুনী বিরিয়ানি মসলা ৪০ গ্রাম" — brand is not re-prepended in Latin
 *   script when the published Bengali name already carries the brand context.
 */
export function buildProductImageAlt({
  name,
  brand,
  netQuantity,
  bengaliName,
  locale = 'en',
  index = 0,
}: ProductImageAltInput): string {
  const canonicalName = name.trim();
  const localizedName = locale === 'bn' ? bengaliName?.trim() : undefined;
  let alt = localizedName || canonicalName;

  if (!alt) return '';

  const trimmedBrand = brand?.trim();
  if (trimmedBrand && !containsBrand(alt, trimmedBrand)) {
    // Cross-script guard: a Latin brand cannot be verified as absent from a
    // Bengali name (the Bengali brand form may already be present), so it is
    // not prepended on Bengali pages.
    const crossScript = locale === 'bn' && isLatinOnly(trimmedBrand) && isBengaliScript(alt);
    if (!crossScript) {
      alt = `${trimmedBrand} ${alt}`;
    }
  }

  const quantity = netQuantity?.trim();
  if (quantity && !statesAnyQuantity(alt)) {
    // Append the verified net package quantity only when the name states no
    // quantity at all. Two intentional no-ops remain:
    // - name states the verified quantity (statesQuantity === true): appending
    //   would duplicate the figure;
    // - name states a DIFFERENT quantity: appending would publish contradictory
    //   figures; the mismatch is a catalog data defect, not alt-text content.
    alt = `${alt} ${quantity}`;
  }

  if (index > 0) {
    const position = locale === 'bn' ? toBengaliDigits(String(index + 1)) : String(index + 1);
    alt = locale === 'bn' ? `${alt} — ছবি ${position}` : `${alt} — image ${position}`;
  }

  return clampAlt(alt.replace(/\s+/g, ' ').trim());
}
