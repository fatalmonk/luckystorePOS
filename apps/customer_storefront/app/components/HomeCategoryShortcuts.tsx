import Link from 'next/link';
import { getCategoryIcon } from './icons/CategoryIcons';
import { BENGALI_CATEGORY_NAMES, CATEGORY_GROUPS, getCanonicalCategorySlug, type CategoryGroup } from '../lib/types';
import { withLocale, type Locale } from '../lib/i18n/config';

export interface HomeCategoryShortcutsProps {
  locale?: Locale;
  groups?: readonly CategoryGroup[];
  limit?: number;
}

export function HomeCategoryShortcuts({ locale = 'en', groups, limit = 8 }: HomeCategoryShortcutsProps) {
  if (limit <= 0) return null;

  const isBn = locale === 'bn';
  const source = groups ?? CATEGORY_GROUPS;
  const seen = new Set<string>();
  const shortcuts: { slug: string; label: string }[] = [];

  for (const group of source) {
    const slug = getCanonicalCategorySlug(group.slug);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const label = isBn ? (BENGALI_CATEGORY_NAMES[slug] || group.label) : group.label;
    shortcuts.push({ slug, label });
    if (shortcuts.length >= limit) break;
  }

  if (shortcuts.length === 0) return null;

  const title = isBn ? 'ক্যাটাগরিতে বাজার' : 'Shop by Category';
  const viewAll = isBn ? 'সব দেখুন' : 'View All';

  return (
    <section aria-label={title} className="py-1 md:hidden">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-balance text-lg font-black leading-tight tracking-tight text-warm-fg sm:text-xl">
          {title}
        </h2>
        <Link
          href={withLocale('/category', locale)}
          prefetch={false}
          className="-my-3 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center px-1 text-xs font-extrabold text-warm-muted transition-colors hover:text-warm-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
        >
          {viewAll} →
        </Link>
      </div>

      <ul className="flex items-stretch gap-3 overflow-x-auto pb-2 scrollbar-hide">
        {shortcuts.map((item) => (
          <li key={item.slug} className="shrink-0">
            <Link
              href={withLocale(`/category/${item.slug}`, locale)}
              prefetch={false}
              className="group flex h-full w-24 flex-col items-center gap-1.5 rounded-warm-card border border-warm-border bg-warm-surface px-2 py-3 text-center transition-[border-color,background-color,transform] hover:border-warm-accent hover:bg-warm-bg motion-safe:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            >
              <span
                className="flex h-12 w-12 items-center justify-center rounded-full border border-warm-border bg-warm-image-well text-warm-fg transition-colors group-hover:border-warm-accent group-hover:bg-warm-accent group-hover:text-warm-accent-text"
                aria-hidden="true"
              >
                {getCategoryIcon(item.slug, 24)}
              </span>
              <span className="line-clamp-2 text-xs font-extrabold leading-tight text-warm-fg">
                {item.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
