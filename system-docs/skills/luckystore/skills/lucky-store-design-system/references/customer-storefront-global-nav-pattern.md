# Customer Storefront Global Category Nav Pattern

## Rule
The category carousel is global navigation, not a filter. It must stay fixed/consistent across
`/`, `/category`, and `/category/[slug]` instead of being grouped inside the filter sidebar.

## Where it lives
- `apps/customer_storefront/app/components/CategoryGrid.tsx`
  - `sticky` prop renders the bar as a sticky strip
  - `showThematic` prop adds departments + thematic pills (deals/new/best sellers)
- `apps/customer_storefront/app/category/CategoryShell.tsx` owns placement

## Layout contract
1. Main column (`flex-1 min-w-0`) is first in DOM order
2. Sticky `CategoryGrid` goes immediately after the page title, before content
3. `FilterSidebar` remains in the sidebar slot (desktop) or bottom sheet (mobile)

## Pitfalls
- Don't put `CategoryGrid` inside `FilterSidebar` accordion — that hides global nav
- Don't duplicate the carousel per page; one sticky instance per viewport is enough
- Keep `showThematic` false on pure category pages unless the page is global browse
- Preserve `active={currentCat === 'all' ? undefined : currentCat}` so selected state follows URL
