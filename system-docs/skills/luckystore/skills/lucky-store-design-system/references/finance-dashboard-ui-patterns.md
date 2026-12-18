# Finance Dashboard UI Patterns

> Session: 2026-07-13 | Refactoring Expenses + Daily Sales into unified Finance hub under `/finance`
> Skill parent: `lucky-store-design-system`

## Context

The finance dashboard (`src/features/finance/`) consolidates three previously standalone pages into a tabbed workspace:
- **Profit & Loss** (`ProfitAndLossTab.tsx`) — new
- **Daily Sales** (`DailySalesTab.tsx`) — migrated from `DailySalesPage.tsx`
- **Expenses** (`ExpensesTab.tsx`) — migrated from `ExpensesPage.tsx`

Parent shell: `FinanceDashboardPage.tsx` with shared date filter bar and tab navigation.

## Visual Treatment: Deep Night + Saffron Overlay

This is NOT a full dark-mode conversion. The finance dashboard sits on top of the existing semantic token system (`bg-surface`, `text-text-primary`) but introduces a "dark accent" overlay treatment for premium feel.

### Brand Lock (from AGENTS.md)
- **Deep Night**: `#0B0B0D` (RGB: 11, 11, 13) — dark enclosure backgrounds
- **Saffron**: `#f0c444` (RGB: 240, 196, 68) — accent, active states, icon badges

### When to Use
| Element | Treatment |
|---------|-----------|
| Date filter bar | Floating pill strip: `bg-[#0B0B0D]/80 backdrop-blur-md border border-white/10 rounded-full` |
| Tab navigation | Centered pill group, active: `bg-[#f0c444] text-[#0B0B0D] rounded-full`, inactive: `bg-white/5 text-white/60` |
| Metric cards | Double-bezel enclosure (see below) |
| Chart containers | Double-bezel with subtle inner highlight |
| Table enclosures | Double-bezel with sticky header strip |
| Inline edit border | `2px solid #f0c444` (saffron) instead of broken `var(--color-primary)` |
| Empty state icons | `text-white/20` inside dark enclosures |

### When NOT to Use
- Don't replace base text/body tokens — keep `text-text-primary` for body text
- Don't replace card padding system — keep `p-6`, `p-4` from semantic system
- Don't replace grid gaps — keep `gap-6`, `gap-4`
- Don't replace the app's font stack

## Double-Bezel (Doppelrand) for Data-Dense Dashboards

Adapted from the high-end visual design skill, but simplified for admin tool context:

```tsx
// Outer shell
<div className="bg-[#0B0B0D] rounded-[1.25rem] p-1.5 border border-white/10 hover:border-[#f0c444]/30 transition-all duration-500">
  // Inner core
  <div className="bg-[#111113] rounded-[calc(1.25rem-0.375rem)] p-5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)]">
    {/* Content here */}
  </div>
</div>
```

Key values for this project:
- Outer radius: `rounded-[1.25rem]` (20px)
- Inner radius: `rounded-[calc(1.25rem-0.375rem)]` (~14.75px)
- Padding delta: `p-1.5` (6px)
- Inner bg: `#111113` (slightly lighter than Deep Night)
- Border: `border-white/10` hairline
- Hover accent: `hover:border-[#f0c444]/30`
- Transition: `duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]`

## Tab Content Animation

When switching tabs, add a subtle fade-up to prevent jarring content swaps:

```css
/* Add to global CSS or a style block */
@keyframes tabEnter {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}

.finance-tab-enter {
  animation: tabEnter 400ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
}
```

```tsx
// In FinanceDashboardPage.tsx
<div className="px-6 finance-tab-enter" key={activeTab}>
  {activeTab === 'pnl' && <ProfitAndLossTab ... />}
  {activeTab === 'sales' && <DailySalesTab ... />}
  {activeTab === 'expenses' && <ExpensesTab ... />}
</div>
```

## Chart Tooltip Safety

Recharts tooltips MUST use hardcoded hex values, NOT CSS custom properties:

```tsx
<Tooltip
  contentStyle={{
    backgroundColor: '#0B0B0D',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '12px',
    color: '#fff',
  }}
  labelStyle={{ color: 'rgba(255,255,255,0.6)' }}
  itemStyle={{ color: '#fff' }}
/>
```

Grid lines: `stroke="rgba(255,255,255,0.05)"`
Axis text: `tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}`

## Mobile Collapse Rules

| Breakpoint | Behavior |
|---|---|
| < 768px | Date filter: vertical stack; Tabs: horizontal scroll; Cards: single column |
| >= 768px | Date filter: flex row; Tabs: centered pill group; Cards: 2-col grid |
| >= 1024px | Charts side-by-side; Tables full width |

## FinanceMetricCard Component

Create `src/components/data-display/FinanceMetricCard.tsx` as a dedicated component rather than trying to mutate the global `MetricCard`. It reuses `clsx` and `lucide-react` but with dark-context color mappings.

Color mappings for dark enclosures:
```ts
const COLOR_MAP = {
  primary:   { icon: 'bg-[#f0c444]/10 text-[#f0c444]',   value: 'text-[#f0c444]' },
  success:   { icon: 'bg-[#5ec98a]/10 text-[#5ec98a]',   value: 'text-[#5ec98a]' },
  danger:    { icon: 'bg-[#f47c7a]/10 text-[#f47c7a]',   value: 'text-[#f47c7a]' },
  warning:   { icon: 'bg-[#f5b84e]/10 text-[#f5b84e]',   value: 'text-[#f5b84e]' },
  info:      { icon: 'bg-[#3b82f6]/10 text-[#3b82f6]',   value: 'text-[#3b82f6]' },
  neutral:   { icon: 'bg-white/5 text-white/60',           value: 'text-white' },
};
```

Note: Do NOT use `text-success-dark` or `text-warning-dark` — those are light-mode semantic tokens that won't contrast well on `#111113`.

## Table Enclosure Details

When wrapping a table in double-bezel:

```tsx
<div className="bg-[#0B0B0D] rounded-[1.25rem] p-1.5 border border-white/10 overflow-hidden">
  <div className="bg-[#111113] rounded-[calc(1.25rem-0.375rem)] overflow-hidden">
    <table className="w-full">
      <thead className="sticky top-0 z-10">
        <tr>
          <th className="bg-[#111113]">...</th>
          {/* Every th needs explicit bg-[#111113] to stay opaque over scrolled rows */}
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.id} className="hover:bg-white/[0.03]">
            ...
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</div>
```

Key points:
- `overflow-hidden` on BOTH outer and inner bezels so rounded corners clip the table
- Each `<th>` needs explicit `bg-[#111113]` — `sticky` headers become transparent over scrolled content otherwise
- Row hover: `hover:bg-white/[0.03]` instead of `hover:bg-surface-secondary` (which is for light mode)

## Inline Edit Border Fix

When inline-editing table cells in a dark finance context:

```tsx
// ❌ Broken — var(--color-primary) resolves inconsistently, blue fallback is wrong
td style={{ border: '2px solid var(--color-primary)', backgroundColor: 'var(--color-primary-subtle, rgba(59, 130, 246, 0.1))' }}

// ✅ Fixed — hardcoded saffron
td style={{ border: '2px solid #f0c444', backgroundColor: 'rgba(240, 196, 68, 0.12)' }}
```

Same for temp row highlighting:
```tsx
// ✅ Fixed
tr style={{ backgroundColor: isTemp ? 'rgba(240, 196, 68, 0.12)' : undefined }}
```

## Async Quick-Select Pattern

When a quick-select button needs to fetch data (e.g., "All Time" fetching first sale date):

```tsx
const quickSelects = [
  { label: 'This Month', getRange: () => ({ start: ..., end: ... }) },
  {
    label: 'All Time',
    getRange: async () => {
      const firstDate = await api.dailySales.getFirstSaleDate(storeId);
      return { start: firstDate || '2000-01-01', end: today };
    },
  },
];

const handleQuickSelect = async (getRange) => {
  const range = await getRange();
  setStartDate(range.start);
  setEndDate(range.end);
};
```

## Empty State in Dark Context

`EmptyState` from `PageState.tsx` uses CSS classes (`page-state-icon`, `page-state-title`) that pull from the semantic token system. Inside a dark enclosure, pass a dark-tinted icon explicitly:

```tsx
<EmptyState
  icon={<Receipt size={48} className="text-white/20" />}
  title="No expenses yet"
  description="..."
/>
```

The `PageState` component will still use its own text colors, but the icon at least won't be a jarring light-theme muted color.

## Tab Animation CSS (Global)

Add once to `index.css` (or a scoped style block):

```css
@keyframes finance-tab-enter {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}

.finance-tab-content > * {
  animation: finance-tab-enter 400ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
}
```

In `FinanceDashboardPage.tsx`, wrap tab content:
```tsx
<div className="px-6 finance-tab-content">
  {activeTab === 'pnl' && <ProfitAndLossTab ... />}
  ...
</div>
```

## Critical Migration Pitfall

When converting a standalone page (`ExpensesPage.tsx` → `ExpensesTab.tsx` or `DailySalesPage.tsx` → `DailySalesTab.tsx`):

1. **ALWAYS check that ALL original content was preserved.** The rename + refactor in this session silently dropped:
   - `DailySalesTab`: all charts (monthly trend, daily trend, top 5 days), all stat cards, the form drawer
   - Only the inline-editable table survived
2. **Recovery method**: `git show HEAD:apps/admin_web/src/features/sales/DailySalesPage.tsx` to recover original source
3. **Wrap strategy**: Keep the new props interface (`startDate`, `endDate`), remove duplicate `PageHeader`, re-integrate recovered content
4. **Verify**: After refactor, manually check every tab renders all original sections

## Payment Type Mini-Bar Pattern

For payment breakdown lists (used in both Expenses and Sales dashboards):

```tsx
<div className="space-y-3">
  {paymentBreakdown.map(pt => (
    <div key={pt.type}>
      <div className="flex items-center justify-between text-sm">
        <span className="text-white/60">{pt.type}</span>
        <span className="font-medium text-white">{formatCurrency(pt.value)}</span>
      </div>
      {/* Mini progress bar track */}
      <div className="w-full bg-white/5 rounded-full h-1.5 mt-1">
        <div
          className="h-1.5 rounded-full bg-[#f0c444]"
          style={{ width: `${pt.percentage}%` }}
        />
      </div>
    </div>
  ))}
</div>
```

## File Locations
- Parent shell: `apps/admin_web/src/features/finance/FinanceDashboardPage.tsx`
- P&L tab: `apps/admin_web/src/features/finance/ProfitAndLossTab.tsx`
- Sales tab: `apps/admin_web/src/features/sales/DailySalesTab.tsx`
- Expenses tab: `apps/admin_web/src/features/expenses/ExpensesTab.tsx`
- API layer: `apps/admin_web/src/lib/api/domains/expenses.ts`, `apps/admin_web/src/lib/api/domains/dailySales.ts`
- Shared component: `apps/admin_web/src/components/data-display/MetricCard.tsx`

## Related References
- `../references/lucide-icon-type-pattern.md` — Icon typing in this project
- `../references/customer-storefront-data-pipeline.md` — Sales data comes from same RPCs
- `../references/nextjs-image-fallback-patterns.md` — If images appear in finance context
