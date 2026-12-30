# Customer storefront context

## Responsibility

Owns the customer-facing catalog, cart, checkout, and storefront delivery
experience.

## Sources and boundaries

- Source: `apps/customer_storefront/`
- Runtime: Next.js App Router
- Reads customer-facing data through Supabase integrations.
- Hands administrative and point-of-sale workflows to the admin and mobile
  contexts.

## Terms and invariants

- Public shopping terms describe the Chawkbazar grocery shop, not the POS product.
- Standard-zone fees apply within 1 km of the Emdad Park shop (Option B). Paid delivery beyond the standard zone is subject to coverage and fee confirmation before ordering; no maximum distance or extended fee is assumed. Checkout enforcement remains a separate implementation concern.
- Two return rules: check at the door before payment, and no change-of-mind return after payment. Defective items can be returned within 24 hours with the receipt.

## Decisions

- [ADR-001: Blood Browser as default storefront E2E browser](docs/adr/0001-blood-browser-e2e-default.md)

Context decisions belong in `apps/customer_storefront/docs/adr/`, created when
the first decision is recorded. System-wide decisions belong in `docs/adr/`.
