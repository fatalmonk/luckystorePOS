---
Extends:
 - fatalmonk/luckystorePOS:system-docs/review-guidelines/core.md
 - fatalmonk/luckystorePOS:system-docs/review-guidelines/supabase-rls.md
---
# REVIEW.md

## How Kilo uses it
Kilo reads `REVIEW.md` from the pull request or merge request base branch, not from the feature branch. This prevents an unreviewed change from rewriting the review policy that evaluates it.

`REVIEW.md` works for GitHub and GitLab. If the file is disabled, missing, empty, or unreadable, Kilo falls back to built-in review guidance.

When `REVIEW.md` is used, Kilo adds a footer to the review summary noting that guidance came from the base branch and indicating whether the file was truncated.

## What matters in this repository (`luckystorePOS`)
- **Tenant Isolation & RLS:** Preserve strict tenant isolation per Supabase database query and Row Level Security (RLS) policy.
- **High-Risk POS Flows:** Treat payments, refunds, cash/digital ledger entries, inventory mutations, purchase posting, pricing/discounts, and authentication/deletion flows as high-risk changes.
- **Deterministic AI/OCR Validation:** AI-generated or OCR-extracted product/receipt data must never directly authorize financial or inventory mutations without deterministic application validation.
- **Targeted Code Quality:** Prefer small, explicit fixes over broad refactors. Maintain clean separation across React Native mobile apps (`apps/mobile_app`, `apps/customer_mobile`), Admin Web (`apps/admin_web`), Storefront (`apps/customer_storefront`), and Cloudflare Workers.

## Severity calibration
- **Critical:** Data loss, privilege escalation, cross-tenant data leakage, token/secret exposure, billing/ledger calculation errors, unverified AI/OCR financial mutations, or weakened Supabase RLS policies.
- **Warning:** Missing validation, unsafe defaults, untested edge cases, missing migration rollback plans, or unhandled mobile/web responsiveness issues.
- **Note / Nit:** Do not flag formatting-only differences when automated linters/tooling already enforce them.

## Verification expectations
- **Business Logic & State:** New business rules and POS cart/ledger logic require unit tests that assert observable results.
- **Database & Migrations:** Supabase database schema changes require migration coverage, explicit RLS verification, and rollback-aware review.
- **UI & Accessibility:** Mobile and web UI changes should preserve keyboard navigation, screen reader behavior, and cross-platform compatibility across React Native/Expo and web components.

## Shared guidelines on GitHub
An administrator must add source repositories to **Allowed guideline source repositories** in Code Reviewer / Kilo settings. Personal accounts have the same setting. Each source must belong to the same GitHub account as the reviewed repository, and the GitHub App installation must have access to it.

Add an `Extends` list in YAML front matter, as shown above. Each entry uses `owner/repo:path` without a host. Paths are relative, use `/` separators, end in `.md`, and cannot contain `..` segments or start with `/`. Paths are case-sensitive.

Kilo reads each source at its default branch head. All files from one source use the same commit for that review. Imports appear in list order, then repository text. Repository text wins on conflict. Front matter is removed from all files. Imported extends lists are ignored.

Import failures do not stop reviews. Review metadata records each source, resolved commit, and status. GitLab and Bitbucket imports are not supported.
