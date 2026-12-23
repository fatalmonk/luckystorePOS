# Dano/Dairy enrichment category correction and duplicate listing report

**Date:** 2026-12-23 (Asia/Dhaka)
**Status:** Category correction implemented in `feat/seo-obscura` (PR #687). Duplicate listing remains **OPEN** for explicit production data approval.
**Scope:** Storefront enrichment registry and read-only production catalog inspection. No production catalog row was hidden, deactivated, merged, or deleted.

## Evidence source

Live values were read from production Supabase project `hvmyxyccfnkrbxqbhlnm` (`public.items` joined to `public.categories`) on 2026-12-23. Credentials were not printed or written. The authoritative live categories for the affected items were:

- Dano, Diploma, and Marks milk powders/creams: `Dairy & Eggs`
- Starship Chocolate Milk 200 ml: `Cold Beverages`
- Starship Jhal Chanachur 300 g: `Chips & Pretzels`

## Category correction

The storefront enrichment registry previously labeled 21 entries (in addition to the already-corrected Marks Active School Cookies & Cream 200 ml item `e55e63fc`) as `Condensed Milk`. That value did not match the live catalog category. Each entry's `category`, `Catalog Category` specification, and `CATALOG_RECORD` evidence reference now match the live catalog category:

| Enrichment ID | Live SKU | Product | Corrected category |
|---|---|---|---|
| `94614080` | `DE-DNO-DPS-100G` | Dano Daily Pushti 100 g | `Dairy & Eggs` |
| `b4e513b8` | `DE-DNO-DPS-200G` | Dano Daily Pushti 200 g | `Dairy & Eggs` |
| `b9f7ef06` | `DE-DNO-DPS-500G` | Dano Daily Pushti 500 g | `Dairy & Eggs` |
| `bc8cac68` | `DE-DNO-DPS-50G` | Dano Daily Pushti 50 g | `Dairy & Eggs` |
| `a79ae214` | `DE-DNO-DLT-200G` | Dano Delight 200 g | `Dairy & Eggs` |
| `31d78d91` | `DE-DNO-DLT-500G` | Dano Delight 500 g | `Dairy & Eggs` |
| `d5ea59ff` | `DE-DNO-PWR-200G` | Dano Power Full Cream Milk Powder 200 g | `Dairy & Eggs` |
| `8c09ecf8` | `DE-DNO-PWR-500G` | Dano Power Full Cream Milk Powder 500 g | `Dairy & Eggs` |
| `61d8f604` | `CK-DNO-STC-160G` | Dano Sterilized Cream 160 g | `Dairy & Eggs` |
| `0464ce66` | `DY-DNO-STC-170G` | Dano Sterilized Cream 170 g | `Dairy & Eggs` |
| `30559d5c` | `DY-DIP-GEN-1KG` | Diploma Instant Full Cream Milk Powder 1 kg | `Dairy & Eggs` |
| `6cc6a653` | `DY-DIP-GEN-200G` | Diploma Instant Full Cream Milk Powder 200 g | `Dairy & Eggs` |
| `95c86e99` | `DY-DIP-GEN-500G` | Diploma Instant Full Cream Milk Powder 500 g | `Dairy & Eggs` |
| `b8c7c186` | `DE-MRK-PWD-1000G` | Marks Powder 1000 g | `Dairy & Eggs` |
| `bbafc59b` | `DE-MRK-PWD-15G` | Marks Powder 15 g | `Dairy & Eggs` |
| `54b6b5c7` | `DE-MRK-PWD-250G` | Marks Powder 250 g | `Dairy & Eggs` |
| `467b4324` | `DE-MRK-PWD-500G` | Marks Powder 500 g | `Dairy & Eggs` |
| `606d4d80` | `DE-MRK-PWD-75G` | Marks Powder 75 g | `Dairy & Eggs` |
| `73708069` | `DE-MRK-PWD-8G` | Marks Powder 8 g | `Dairy & Eggs` |
| `b23ba82e` | `BV-SH-CHL-200ML` | Starship Chocolate Milk 200 ml | `Cold Beverages` |
| `75235283` | `SN-ST-JHC-300G` | Starship Jhal Chanachur 300 g | `Chips & Pretzels` |

Regression coverage was added to `apps/customer_storefront/app/lib/__tests__/product-enrichment-contract.test.tsx` for each corrected category and its evidence reference.

## Duplicate Dano 500 g listing — flag for decision

Two active production catalog rows represent the same Dano Power Full Cream Milk Powder 500 g product:

| Item ID | SKU | Name | Brand | Price (৳) | MRP (৳) | Active | Image | Barcode | Created (UTC) |
|---|---|---|---|---|---:|---:|---|---|---|---|
| `8c09ecf8-5a52-4bcd-8f2c-f0246e3bd798` | `DE-DNO-PWR-500G` | Dano Power Full Cream Milk Powder 500 g | Dano | 480 | 480 | true | `DE-DNO-PWR-500G.webp` | `DE-DNO-PWR-500G` (matches SKU) | 2026-05-06 |
| `9967d452-236a-4fde-8b5b-f0d67aa10e7b` | `DY-DAN-PWR-500G` | Dano Power Full Cream Milk Powder 500g | Arla | 440 | 460 | true | `DY-DAN-PWR-500G.webp` | `5740900910507` | 2026-10-10 |

Both rows map to category `Dairy & Eggs` and are visible in the storefront, producing duplicate listing results. The enrichment registry contains only `8c09ecf8`, and the emergency fallback snapshot lists only `8c09ecf8`; `9967d452` has no enrichment record and is absent from the fallback snapshot.

### Current handling and required approval

- **No change was made to either production catalog row.** Neither listing was hidden, deactivated, merged, or deleted.
- `9967d452` remains un-enriched in the registry pending an explicit decision on which row should survive; adding enrichment to both would reinforce the duplicate.
- The duplicate is covered by a regression test ensuring it stays out of the fallback snapshot and enrichment until an approved remediation is implemented.
- Production remediation requires explicit owner approval naming the surviving item ID and whether the other row should be deactivated, merged, or otherwise handled. The live rows differ in brand label, price, barcode completeness, creation date, and image, so the survivor decision should be made from current business records rather than inferred from these observations.
