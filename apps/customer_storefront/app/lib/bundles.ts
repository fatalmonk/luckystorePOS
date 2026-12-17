import type { Product } from './types';
import { railSlug } from './departments';

export interface Bundle {
  image: 'tea-time' | 'category-pantry';
  en: string;
  bn: string;
  items: Product[];
  quantities?: Record<string, number>;
}

export function selectBundles(products: Product[]): Bundle[] {
  const pick = (category: string, pattern: RegExp): Product | undefined =>
    products.find(product => product.stock >= 1 && !product.availabilityUnknown &&
      railSlug(product.category) === category && pattern.test(product.originalName ?? product.name));
  const tea = pick('tea-and-coffee', /\btea\b/i);
  const biscuits = pick('biscuits-and-cookies', /\b(?:biscuits?|cookies?)\b/i);
  const rice = products.find(product => product.stock >= 5 && !product.availabilityUnknown &&
    railSlug(product.category) === 'rice-and-grain' &&
    /^Nazirshail \(Rahman\) Loose$/i.test((product.originalName ?? product.name).trim()));
  const oil = pick('oil-and-ghee', /\boil\b/i);
  const bundles: Bundle[] = [];
  if (tea && biscuits) bundles.push({ image: 'tea-time', en: 'Morning Tea & Biscuits', bn: 'সকালের চা ও বিস্কুট', items: [tea, biscuits] });
  if (rice && oil) bundles.push({ image: 'category-pantry', en: 'Rice & Cooking Oil', bn: 'চাল ও রান্নার তেল', items: [rice, oil], quantities: { [rice.id]: 5 } });
  return bundles;
}
