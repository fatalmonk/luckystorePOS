# PR #673 — storefront visual evidence

Source application commit: `e3c8a0f604182a4f5d27f2c0d510f2515ead8c23`.

Actual local Chrome captures from an isolated copy of that commit, with synthetic English/Bengali product data, locally cached fonts, no production data and blocked external browser requests. The fixture substitutes homepage data-loading routes only and adapts font loading/webpack resolution for offline rendering; app components and styles are otherwise from the candidate. Prices are illustrative, not live catalogue evidence. Full deployed-preview and independent visual acceptance remain pending.

- Captures: desktop 1440×940, mobile 390×844, tablet 820×900, small Bengali phone 320×750, mobile bundle detail, desktop consent popover.
- Evidence manifest: six checked-in captures. Five full-page captures include recorded measurements for side-by-side cards, 44 px minimum bundle buttons, document horizontal overflow, and consent elements. The cropped bundle detail is explicitly marked as unmeasured. See metrics.json.
- Fixture interaction check: Bengali mobile reject persisted across reload; English desktop popover opened, Escape dismissed it, accept stored granted. External analytics requests were intentionally blocked; full analytics/network qualification remains outstanding.

These are review evidence, not production screenshots, and must not be used as a deployment approval.
