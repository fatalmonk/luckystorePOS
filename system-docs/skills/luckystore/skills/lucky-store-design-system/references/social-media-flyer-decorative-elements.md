# Social Media Flyer — Decorative Element CSS Reference

Condensed CSS patterns for adding brand-safe decorative graphics to Lucky Store HTML flyers. All colors use the locked brand palette (`#0B0B0D`, `#f0c444`).

## Floating Stars

```css
.deco-star {
  position: absolute;
  opacity: 0.15;
  pointer-events: none;
  z-index: 0;
  animation: float 6s ease-in-out infinite;
}
.deco-star:nth-child(2) { animation-delay: 1s; }
.deco-star:nth-child(3) { animation-delay: 2s; }
@keyframes float {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  50% { transform: translateY(-10px) rotate(5deg); }
}
```

Usage: place `✦` characters absolutely in header/footer.

## Glow Orbs

```css
.deco-circle {
  position: absolute;
  border-radius: 50%;
  opacity: 0.08;
  pointer-events: none;
  z-index: 0;
}
```

Example: `background: rgba(240,196,68,0.08); width: 300px; height: 300px; filter: blur(50px);`

## Dot Patterns

```css
.deco-dots {
  position: absolute;
  width: 100px;
  height: 100px;
  opacity: 0.06;
  pointer-events: none;
  z-index: 0;
  background-image: radial-gradient(circle, var(--foreground) 2px, transparent 2px);
  background-size: 12px 12px;
}
```

## Corner Bracket Borders

```css
.deco-corner {
  position: absolute;
  width: 40px;
  height: 40px;
  z-index: 1;
  pointer-events: none;
}
.deco-corner.top-left {
  top: -2px; left: -2px;
  border-top: 4px solid var(--accent);
  border-left: 4px solid var(--accent);
  border-top-left-radius: var(--radius-lg);
}
/* Repeat for top-right, bottom-left, bottom-right */
```

## Wave Divider

```css
.deco-wave {
  position: absolute;
  bottom: 0; left: 0; right: 0;
  height: 40px;
  z-index: 0; pointer-events: none;
}
```

SVG:
```html
<svg viewBox="0 0 1440 60" preserveAspectRatio="none">
  <path d="M0,30 C240,60 480,0 720,30 C960,60 1200,0 1440,30 L1440,60 L0,60 Z" fill="var(--paper)"/>
</svg>
```

## Gradient Ribbon (Red → Saffron)

```css
--gradient-ribbon: linear-gradient(90deg, #E34234, #f0c444);
```

## Card Lift Hover

```css
.featured-card {
  transition: transform 0.2s, box-shadow 0.2s;
}
.featured-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 32px rgba(240,196,68,0.15);
}
.product-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 24px rgba(240,196,68,0.12);
}
```

## PNG Export Cleanup

When using `html2canvas`, freeze animated elements:

```js
onclone: (clonedDoc) => {
  clonedDoc.querySelectorAll('.img-hover').forEach(el => el.remove());
  clonedDoc.querySelectorAll('.deco-star').forEach(el => el.style.animation = 'none');
}
```

## Brand Palette Reminder

| Role | Hex |
|------|-----|
| Deep Night (text) | `#0B0B0D` |
| Saffron (accent) | `#f0c444` |
| Paper (bg) | `#F6F3EC` |
| Danger | `#E34234` |
| Success | `#16A34A` |

**Do not** use hot pink, orange, or ice-blue for flyers unless explicitly directed by the user.
