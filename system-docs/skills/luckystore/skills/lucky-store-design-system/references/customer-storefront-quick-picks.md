# Customer Storefront — ThemedShortcuts (Quick Picks)

## Pattern: Data-Driven from CATEGORY_GROUPS

When the user asks to add more categories to quick picks, switch from hardcoded theme shortcuts to data-driven rendering from `CATEGORY_GROUPS` in `types.ts`.

### Before (hardcoded themes)
```tsx
const SHORTCUTS = [
  { label: 'Summer Fruits', theme: 'summer', icon: Sun },
  { label: 'Weekend Deals', theme: 'weekend', icon: CalendarCheck },
  // ... manually maintained
];
```

### After (data-driven)
```tsx
import { CATEGORY_GROUPS } from '../lib/types';

export function ThemedShortcuts() {
  return (
    <section>
      <h2 className="text-lg font-extrabold tracking-tight text-warm-fg">Quick Picks</h2>
      <div className="flex gap-2.5 overflow-x-auto scrollbar-hide scroll-edge-mask py-1">
        {CATEGORY_GROUPS.map((group) => (
          <Link
            key={group.slug}
            href={`/category/${group.slug}`}
            className="group flex-shrink-0 flex flex-col items-center justify-center w-[96px] h-[84px] rounded-[16px] border border-warm-border/50 bg-warm-surface hover:bg-warm-fg hover:border-warm-fg hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] shadow-warm-sm hover:shadow-warm-md"
          >
            <span className="text-2xl mb-1 group-hover:scale-110 transition-transform duration-200">
              {group.emoji}
            </span>
            <span className="text-[10px] leading-tight text-center px-1 font-semibold text-warm-muted group-hover:text-warm-accent transition-colors duration-200">
              {group.label}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
```

## Why This Pattern

- `CATEGORY_GROUPS` is the single source of truth for category groupings
- Quick picks automatically stay in sync when categories are added/removed — no manual maintenance
- Each card links to `/category/{slug}` (the group page with swimlanes)
- Emoji comes from the group definition, not Phosphor icons — simpler and more expressive for grocery categories
- Removes the Phosphor Icons import dependency for this component

## Card Specs

| Property | Value |
|----------|-------|
| Width | `w-[96px]` |
| Height | `h-[84px]` |
| Border radius | `rounded-[16px]` |
| Emoji size | `text-2xl` |
| Label size | `text-[10px]` |
| Hover bg | `hover:bg-warm-fg` (inverts to dark) |
| Hover text | `group-hover:text-warm-accent` (saffron) |

## Pitfalls

- **DON'T hardcode shortcuts** — use `CATEGORY_GROUPS` from `types.ts` so they stay in sync
- **DON'T use Phosphor icons for category shortcuts** — emojis from the group definition are more expressive
- **DON'T link to `/category?theme=X`** — use `/category/{slug}` for the group page with swimlanes
