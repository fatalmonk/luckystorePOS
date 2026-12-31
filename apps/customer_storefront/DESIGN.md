---
name: Lucky Store Customer Storefront
description: Warm neighborhood grocery storefront for mobile-web, anchored in Deep Night and Saffron.
colors:
  deep-night: "#0B0B0D"
  saffron: "#f0c444"
  saffron-hover: "#e0b434"
  saffron-ghost: "rgba(240, 196, 68, 0.08)"
  saffron-ink: "#6A4E00"
  focus-ring: "#6A4E00"
  saffron-muted: "#FFF8E1"
  saffron-dark: "#d4a820"
  paper: "#F6F3EC"
  dark-page-background: "#0F0F0F"
  surface: "#ffffff"
  surface-dark: "#121212"
  foreground: "#0B0B0D"
  foreground-dark: "#f5f0eb"
  muted: "#525252"
  dim: "#525252"
  dim-dark: "#8f877d"
  border: "#E8E4DC"
  border-dark: "rgba(245, 240, 235, 0.12)"
  image-well: "#F7F1E8"
  image-well-dark: "#2F2923"
  image-well-border: "#E8E0D4"
  image-well-border-dark: "rgba(245, 240, 235, 0.10)"
  success: "#16A34A"
  success-text: "#166534"
  warning: "#b45309"
  danger: "#E34234"
  danger-text: "#B42318"
  danger-dark: "#f87171"
  campaign-surface: "#0B0B0D"
  campaign-raised: "#171412"
  campaign-on-image: "#FFFFFF"
  campaign-surface-feature: "#ffedba"
  campaign-surface-gold: "#ffe18a"
typography:
  display:
    fontFamily: "Bricolage Grotesque, var(--font-bengali), Trebuchet MS, system-ui, sans-serif"
    fontSize: "clamp(1.25rem, 2vw + 0.5rem, 1.875rem)"
    fontWeight: 500
    lineHeight: 1.1
  body:
    fontFamily: "Manrope, var(--font-bengali), -apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(0.875rem, 0.5vw + 0.5rem, 1rem)"
    fontWeight: 400
    lineHeight: 1.5
  mono:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "10px"
  md: "14px"
  lg: "18px"
  xl: "24px"
  gallery: "24px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.saffron}"
    textColor: "{colors.deep-night}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  button-primary-hover:
    backgroundColor: "{colors.saffron-hover}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  product-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "0"
---

# Design System: Lucky Store Customer Storefront

## Overview

**Creative North Star: "The friendly neighborhood store, lit by saffron."**

The storefront is a warm, mobile-first grocery experience that borrows the familiarity of a local Chittagong kirana shop and translates it into a fast, trustworthy web interface. The visual system is intentionally simple: warm paper, deep-night text, and saffron as a rare, decisive accent. The design should never feel like a generic delivery app; every surface should signal a real store with real people behind it.

The experience is built for thumb-first navigation, persistent but unobtrusive cart access, and quick conversion. Motion is gentle and physical (scale, lift, soft shadows) rather than decorative. Typography favors clarity and personality in equal measure: Bricolage for display moments, Manrope for everything a customer reads.

**Key characteristics:**
- Mobile-web PWA with native-feeling shell (bottom nav, sheets, floating action)
- Warm neutral ground with rare saffron accent
- Rounded, tactile surfaces with soft top-left-light shadows
- Dark mode preserves accent warmth while flipping the page ground to charcoal (`#0F0F0F`)
- Bangla-aware font stack for localized moments
- WhatsApp-forward support surfaced as a human safety net

## Colors

The palette is built around two brand-locked colors: Deep Night (`#0B0B0D`) and Saffron (`#f0c444`). Everything else supports legibility, hierarchy, and a warm neighborhood feeling.

### Primary
- **Deep Night** (`#0B0B0D`): Primary text, headings, and brand-locked dark surfaces such as campaign overlays. It is the visual anchor.
- **Saffron** (`#f0c444`): The brand accent and primary CTA color. Used sparingly so its presence means action. Appears on primary buttons, active nav states, badges, and highlights.
- **Saffron Ink** (`#6A4E00` light / `#f0c444` dark): Saffron-family foreground for text and links on light surfaces. Saffron itself fails contrast on paper, so any saffron text or hover highlight on paper/surface must use Saffron Ink (≥4.5:1).
- **Focus Ring** (`#6A4E00` light / `#f0c444` dark): Dedicated focus-outline color for elements sitting on light or paper surfaces. Focus rings on dark or brand-locked surfaces continue to use saffron.

### Secondary
- **Saffron Hover** (`#e0b434`): Hover and pressed state for saffron surfaces.
- **Saffron Muted** (`#FFF8E1`): Tags, chips, ghost backgrounds, and low-priority accent washes.
- **Saffron Dark** (`#d4a820`): Dark-mode hover and richer saffron moments.

### Neutral
- **Warm Paper** (`#F6F3EC`): Default light-mode page background. Warmer than pure white to reduce glare and reinforce the physical-store metaphor.
- **Dark Page Ground** (`#0F0F0F`): Default dark-mode page background. Keep it distinct from Deep Night brand surfaces (`#0B0B0D`) and raised dark surfaces (`#121212`).
- **Surface White** (`#ffffff`): Cards, inputs, modals, and raised containers in light mode.
- **Image Well** (`#F7F1E8` light / `#2F2923` dark): Product and category image backgrounds. It is warmer than pure white in light mode and visibly lifted from the dark page ground in dark mode.
- **Foreground** (`#0B0B0D`): Body text and icons in light mode.
- **Muted** (`#525252`): Secondary text, placeholders, and subdued labels.
- **Dim** (`#525252` light / `#8f877d` dark): Tertiary text and non-interactive metadata.
- **Border** (`#E8E4DC` light / `rgba(245, 240, 235, 0.12)` dark): Subtle dividers, card borders, and input strokes.

### Semantic
- **Success** (`#16A34A`): Positive states, stock available, order confirmed.
- **Success Text** (`#166534` light / `#22c55e` dark): Success-colored text on paper or surface (≥4.5:1).
- **Warning** (`#b45309`): Low stock, pending actions, cautionary labels.
- **Danger** (`#E34234` light / `#f87171` dark): Errors, out-of-stock, destructive actions.
- **Danger Text** (`#B42318` light / `#FF9B91` dark): Danger-colored text on paper or surface (≥4.5:1).

### Campaign experience
- **Campaign Surface** (`#0B0B0D`): Immersive campaign and hero regions; intentionally constant across light and dark themes.
- **Campaign Raised** (`#171412`): Elevated cards and controls inside campaign surfaces.
- **On-Image Text** (`#FFFFFF`): Text placed directly over hero/campaign imagery.
- **Campaign Surface Feature** (`#ffedba`): Warm yellow backdrop for bundle offers and tea-promo banners.
- **Campaign Surface Gold** (`#ffe18a`): Deeper gold variant for pantry bundle artwork.

### Named rules
**The Saffron Rarity Rule.** Saffron occupies ≤10% of any given screen. Its scarcity is the signal.

**The Warm Ground Rule.** Page backgrounds are warm paper (`#F6F3EC`) in light mode and charcoal (`#0F0F0F`) in dark mode; avoid pure `#FFFFFF` page fills or `#1A1A1A` dark fills. Reserve Deep Night (`#0B0B0D`) for brand-locked surfaces and campaign treatments.

**The Image Well Rule.** Product photography and fallback art sit on `--color-image-well` with `--color-image-well-border`, not on ad hoc white wells. Dark mode image wells stay warm and distinct from the page ground. *Product grid cards on the homepage are an approved exception:* their image well is transparent and the card itself is borderless, so the product cut-out floats directly on the warm paper ground (light) or dark page ground (dark) without a nested box.

**The Saffron Ink Rule.** Saffron (`#f0c444`) is a surface color, not a text or focus color on light grounds. Text, link hover states, and focus rings on paper or surface use Saffron Ink / Focus Ring (`#6A4E00` light, `#f0c444` dark). Saffron text remains correct on Deep Night, campaign, and other dark surfaces.

**The Banner Shape Rule.** Hero, promo, and campaign banners are always landscape (16:9 or 21:9). Never place a 1:1 image inside a wide banner container.

## Typography

**Display font:** Bricolage Grotesque (with Noto Sans Bengali fallback)
**Body font:** Manrope (with Noto Sans Bengali fallback)
**Mono / label font:** Geist Mono

The pairing is warm but modern. Bricolage gives display moments a friendly, human character without drifting into novelty. Manrope carries the bulk of the reading and UI. Geist Mono is reserved for prices, order IDs, and small technical labels.

### Hierarchy
- **Hero display** (500, `clamp(1.25rem, 2vw + 0.5rem, 1.875rem)`, line-height 1.1): Homepage hero and major campaign headlines.
- **Campaign display** (750, `clamp(2.6rem, 5.15vw, 4.65rem)`, line-height 1): Campaign hero headline only; uses `--text-campaign-display`.
- **Section heading** (600, `clamp(1.125rem, 1.5vw + 0.5rem, 1.5rem)`, line-height 1.2): Homepage rails, panels, modal titles, and campaign headers.
- **Product title** (600, `clamp(0.9375rem, 0.8vw + 0.5rem, 1.125rem)`, line-height 1.3): Product names and purchasable item headings.
- **Price** (700, product-card local scale, line-height 1.1): Selling price. It must read stronger than unit, MRP, or metadata.
- **Supporting/meta text** (400, `clamp(0.75rem, 0.3vw + 0.5rem, 0.875rem)`, line-height 1.4): Captions, units, timestamps, footer links, and subdued merchandising copy.
- **Navigation/control text** (600, `clamp(0.6875rem, 0.2vw + 0.5rem, 0.75rem)`, line-height 1.3): Badges, tags, tabs, chips, category controls, and utility metadata.

### Named rules
**The One Display Font Rule.** Bricolage is the only display face. Do not introduce a second display serif or decorative face.

**The Bengali Fallback Rule.** Every type stack ends with Noto Sans Bengali so localized strings degrade gracefully without changing weight or rhythm.

**The Commerce Type Rule.** Heritage influence stays mild. Product names, prices, units, and controls remain utilitarian; uppercase is reserved for small labels, sale tags, and utility metadata.

## Layout

The layout is a fluid mobile app shell adapted for the web.

- **Container:** Fluid width with responsive max-width scaling; no rigid desktop container. The app fills the viewport on mobile and expands naturally on desktop.
- **Header:** Fixed top bar (`--header-h: 68px`) with logo, search, cart, and theme toggle.
- **Bottom navigation:** Fixed 60px bottom bar on mobile; hidden on desktop (`≥768px`) where navigation moves to the top or sidebar.
- **Safe areas:** Bottom nav reserves `env(safe-area-inset-bottom)`. Body padding-bottom is removed on desktop.
- **Spacing rhythm:** 16px is the base unit. Touch targets are ≥44px.
- **Grid:** Product grids are responsive, typically 2 columns on mobile, 3–4 on tablet, 5–6 on desktop, with 12–16px gutters.
- **Page sections:** 24–32px vertical section spacing; clear grouping with subtle borders or warm-bg bands rather than heavy dividers.

### Named rules
**The Mobile-Shell Rule.** Every screen must work as a single-column mobile viewport first; desktop layout is an upscale, not a redesign.

**The 44px Touch Rule.** All interactive elements have a minimum touch target of 44px.

## Elevation & Depth

Depth is communicated through a combination of soft diffuse shadows and tonal layering. The system avoids hard drop shadows and flat material monoculture.

### Shadow vocabulary
- **Rest** (`0 4px 24px rgba(11, 11, 13, 0.03), 0 1px 2px rgba(11, 11, 13, 0.02)`): Default card and surface shadow; barely perceptible, gives physical presence.
- **Hover** (`0 12px 32px rgba(11, 11, 13, 0.08), 0 4px 8px rgba(11, 11, 13, 0.04)`): Elevated hover state for product cards and panels.
- **Elevated** (`0 12px 40px rgba(11, 11, 13, 0.12), 0 4px 12px rgba(11, 11, 13, 0.06)`): Modals, sheets, and floating action menus.
- **Market Panel** (`0 24px 60px rgba(0, 0, 0, 0.34), 0 6px 16px rgba(0, 0, 0, 0.20)`): Dense promotional panels and campaign surfaces.
- **Campaign Card** (`0 24px 60px rgba(0, 0, 0, 0.42)`): Immersive campaign cards on dark surfaces.

### Dark mode shadows
Shadows become darker and more diffuse; tonal layering replaces some ambient shadows because surfaces are already deep.

### Named rules
**The Top-Left Light Rule.** Shadows assume a top-left light source, giving surfaces a consistent lift direction.

**The Rest-Flat Rule.** At rest, surfaces sit nearly flat; elevation appears as a response to state (hover, focus, elevation) rather than as default decoration.

## Shapes

The form language is softly rounded and friendly, matching the neighborhood-store warmth.

- **Small corners:** 10px (`--radius-sm`) for chips, tags, small buttons.
- **Medium corners:** 14px (`--radius-md`) for buttons, inputs, standard cards.
- **Large corners:** 18px (`--radius-lg`) for product cards, larger containers.
- **Extra large corners:** 24px (`--radius-xl`) for modals, sheets, market panels, and bottom-sheet tops.
- **Product image galleries:** 24px (`--radius-gallery`), matching the extra large radius scale.
- **Borders:** 1px subtle borders are preferred over heavy outlines. Inputs and cards use `var(--color-border)`.
- **Circular elements:** Avatars, icon buttons, and floating action use full radius where appropriate.

### Named rules
**The Family Radius Rule.** Surfaces sharing a parent container use the same radius family (sm/md/lg/xl) so adjacent shapes harmonize.

**The Radius Contract.** Small utility controls use `--radius-sm`; buttons, inputs, and standard cards use `--radius-md`; product cards use `--radius-lg`; feature panels, sheets, and modals use `--radius-xl`; chips and status pills may use full radius. Avoid arbitrary `rounded-2xl` or `rounded-3xl` in touched storefront code unless a documented component requires it.

## Components

### Buttons
- **Shape:** Rounded 14px, inline-flex, centered content, gap-2 between icon and text.
- **Primary:** Saffron background (`--color-accent`), deep-night text, font-semibold, 44px min-height. Hover shifts to saffron-hover. Active scale 0.98.
- **Secondary:** Warm-paper background, deep-night text, 1px border. Hover fills border-light.
- **Ghost:** Transparent background, deep-night text. Hover fills warm-bg.
- **Sizes:** `sm`/`md`/`lg` all maintain 44px min-height; padding increases from 12px to 16px horizontal.
- **Disabled:** 50% opacity, not-allowed cursor.

### Inputs
- **Shape:** 14px radius, full width, 48px height (`h-12`), 16px horizontal padding.
- **Background:** White in light mode; transparent-ish dark surface in dark mode.
- **Border:** `var(--color-border)`; on focus, border shifts to saffron and a soft saffron glow ring appears (`0 0 0 3px rgba(255,243,77,0.15)`).
- **Label:** 13px bold, 6px bottom margin, deep-night/dark-foreground.
- **Placeholder:** Muted text color.
- **Search variant:** Pill-shaped (`rounded-full`), 38px height, search icon left-aligned.

### Product card
- **Shape:** 18px radius, borderless, no resting shadow; the card reads as an open content tile rather than a boxed panel. The image well is transparent (`bg-transparent`) so product art sits directly on the page ground.
- **Hover:** Product name shifts to Saffron Ink; no box lift or border swap.
- **Content:** Square image well top, then price row, then a single row with the product name (2-line clamp) and a circular 44px saffron `+` add action. Quantity steppers replace the `+` inline once the item is in the cart.
- **Quick view:** Tapping the image or name opens the quick-view modal. Modal stock labels use Success Text / Danger Text tokens for contrast.
- **Width:** Homepage rails show ~1.5 cards per viewport on mobile, 3 up on `sm`, and 4 up on `lg`, capped at 20rem per card.
- **Dark mode:** The image well stays transparent; the borderless card sits on a subtle translucent dark tint (`rgba(17, 17, 20, 0.72)`) with a faint inset top highlight instead of a hard border.

### Navigation
- **Header:** Logo left, search center/flex, cart and theme toggle right. Sticky, warm-bg with glassmorphism on scroll (`--glass-bg`).
- **Bottom nav (mobile):** 5-item icon bar with labels, saffron active state, subtle top border.
- **Active states:** Saffron for primary selection; muted for inactive.

### Icons
- **General UI:** Use the existing `@phosphor-icons/react` package for controls and navigation. Do not add a second icon package for storefront UI.
- **Category icons:** Known categories use the custom category-family SVGs; mapped families use the closest custom category SVG; unknown categories use a neutral generic category glyph.
- **Fallbacks:** Emoji fields may remain for compatibility with data contracts, but rendered storefront UI should not use emoji as design.

### Sheets and modals
- **Sheets:** Slide from bottom on mobile, from right on desktop. 24px top radius on mobile bottom sheet. Close via swipe/drag or backdrop tap.
- **Modals:** Centered, 24px radius, elevated shadow, darkened scrim. Focus trapped, close with X or Escape.

### Campaign / hero surfaces
- **Shape:** Full-bleed or market-panel containers, often dark (`--color-campaign-surface`) regardless of theme.
- **Image treatment:** Wide landscape images with gradient overlays for text legibility.
- **Controls:** Subtle translucent controls that brighten on hover.

### WhatsApp float
- **Shape:** Circular pill/fab, saffron or dark surface, fixed bottom-right above bottom nav.
- **Behavior:** Persistent but dismissible; used as human support fallback.

## Do's and Don'ts

### Do:
- **Do** anchor every screen to warm paper (light) or charcoal (`#0F0F0F`) (dark); reserve Deep Night (`#0B0B0D`) for branded dark surfaces.
- **Do** use saffron as the single accent for primary actions and active states.
- **Do** keep mobile touch targets at 44px or larger.
- **Do** use wide landscape (16:9/21:9) imagery for hero and promo banners.
- **Do** load the Bengali fallback in every text stack.
- **Do** prefer soft shadows and tonal layering over harsh borders and dividers.
- **Do** test dark mode for every new surface or component.

### Don't:
- **Don't** use `#1A1A1A` or `#F5C518`; these are superseded brand colors.
- **Don't** place square 1:1 images in wide banner slots.
- **Don't** scatter saffron across more than ~10% of a screen.
- **Don't** introduce a second display typeface; Bricolage owns display moments.
- **Don't** design desktop-first; the mobile shell is the canonical viewport.
- **Don't** use decorative motion that delays the task; motion should be physical and fast (≈180ms base transition).
