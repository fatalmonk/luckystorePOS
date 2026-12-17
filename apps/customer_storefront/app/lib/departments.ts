import { CATEGORY_RAIL_ITEMS, getParentGroup, normalizeCategorySlug } from './types';

interface Department {
  en: string;
  bn: string;
  slugs: string[];
}

export const departments: Department[] = [
  { en: 'Daily Bazaar & Staples', bn: 'নিত্যপণ্য ও বাজার', slugs: ['rice-and-grain', 'oil-and-ghee', 'spices', 'salt-and-sugar', 'premium-ingredients', 'baking-needs', 'condiments', 'soup', 'noodles'] },
  { en: 'Tea, Coffee & Breakfast', bn: 'চা, কফি ও নাশতা', slugs: ['tea-and-coffee', 'cereals', 'jam-spreads'] },
  { en: 'Dairy, Frozen & Drinks', bn: 'দুধ, হিমায়িত খাবার ও পানীয়', slugs: ['dairy-and-eggs', 'ice-cream', 'cold-beverages', 'energy-boosters'] },
  { en: 'Snacks & Confectionery', bn: 'স্ন্যাকস ও মিষ্টি', slugs: ['biscuits-and-cookies', 'chips-pretzels', 'chocolates-and-candies'] },
  { en: 'Personal Care & Grooming', bn: 'ব্যক্তিগত যত্ন', slugs: ['skin', 'hair', 'facial', 'oral-care', 'fragrance', 'grooming'] },
  { en: 'Home, Cleaning & Baby', bn: 'ঘর, পরিষ্কার ও শিশু', slugs: ['baby-care', 'cleaning-supplies', 'pest-control', 'air-freshner'] },
  { en: 'Electronics & Essentials', bn: 'ইলেকট্রনিক্স ও প্রয়োজনীয় পণ্য', slugs: ['electronics'] },
];

export function railSlug(category: string): string {
  const key = normalizeCategorySlug(category);
  const exactRailItem = CATEGORY_RAIL_ITEMS.find(
    item => item.slug === key || normalizeCategorySlug(item.label) === key,
  );
  if (exactRailItem) return exactRailItem.slug;

  const parentSlug = getParentGroup(key)?.slug;
  if (parentSlug && CATEGORY_RAIL_ITEMS.some(item => item.slug === parentSlug)) return parentSlug;

  if (key === 'rice' || key === 'rice-and-grains') return 'rice-and-grain';
  return key;
}

const aliases: Record<string, string> = {
  chal: 'rice', 'চাল': 'rice', ata: 'ata', 'আটা': 'ata', tel: 'oil', 'তেল': 'oil',
  dal: 'dal', 'ডাল': 'dal', 'চা': 'tea', 'দুধ': 'milk', 'চিনি': 'sugar', 'লবণ': 'salt',
};

export function catalogueQuery(term: string): string {
  return term.trim().split(/\s+/).map(word => Object.hasOwn(aliases, word.toLowerCase()) ? aliases[word.toLowerCase()] : word).join(' ');
}
