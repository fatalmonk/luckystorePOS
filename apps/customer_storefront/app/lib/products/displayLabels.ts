import { BENGALI_CATEGORY_NAMES, normalizeCategorySlug } from '../types';
import { toBengaliNumerals, type Locale } from '../i18n/config';

/** Translate known catalogue labels for display while preserving unknown values. */
export function localizeDisplayCategory(category: string, locale: Locale): string {
  if (locale !== 'bn') return category;
  return BENGALI_CATEGORY_NAMES[normalizeCategorySlug(category)] ?? category;
}

const UNIT_NAMES: Record<string, string> = {
  pc: 'টি', pcs: 'টি', piece: 'টি', pieces: 'টি',
  g: 'গ্রাম', gram: 'গ্রাম', grams: 'গ্রাম',
  kg: 'কেজি', kilogram: 'কেজি', kilograms: 'কেজি',
  ml: 'মিলি', millilitre: 'মিলি', milliliter: 'মিলি',
  l: 'লিটার', litre: 'লিটার', liter: 'লিটার', litres: 'লিটার', liters: 'লিটার',
};

export function localizeDisplayUnit(unit: string | undefined, locale: Locale): string | undefined {
  if (!unit || locale !== 'bn') return unit;
  const match = /^(?:(\d+\s+\d+\s*\/\s*\d+|\d+(?:\.\d+)?(?:\s*\/\s*\d+)?|[½¼¾])\s*)?([a-z]+)$/i.exec(unit.trim());
  if (!match) return unit;
  const translated = UNIT_NAMES[match[2].toLowerCase()];
  if (!translated) return unit;
  return match[1] ? `${toBengaliNumerals(match[1])} ${translated}` : translated;
}
