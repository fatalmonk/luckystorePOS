# Lucide Icon TypeScript Pattern

## Problem

Defining icon props with a custom type:
```typescript
interface NavItem {
  icon: ComponentType<{ className?: string; size?: number }>;
  // ...
}
```

Causes TS2322 on Vercel build:
```
Type 'ForwardRefExoticComponent<Omit<LucideProps, "ref"> & RefAttributes<SVGSVGElement>>'
is not assignable to type 'ComponentType<{ className?: string; size?: number }>'.
  Types of property 'icon' are incompatible.
    Type 'Validator<string | number>' is not assignable to type 'Validator<number>'.
      Type 'string' is not assignable to type 'number'.
```

## Root Cause

`lucide-react` icons are `ForwardRefExoticComponent<Omit<LucideProps, 'ref'> & RefAttributes<SVGSVGElement>>`.

`LucideProps` extends `SVGAttributes<SVGSVGElement>`, where `size` is `string | number`.
The custom `ComponentType<{ size?: number }>` only allows `number`, so the types are incompatible.

## Fix

Use the `LucideIcon` type exported by `lucide-react`:

```typescript
import { type LucideIcon } from 'lucide-react';

interface NavItem {
  icon: LucideIcon;
  label: string;
  path: string;
  children?: { label: string; path: string }[];
}

interface NavGroup {
  id: string;
  titleKey: string;
  icon: LucideIcon;
  items: NavItem[];
}
```

Remove the `ComponentType` import from React if no longer used elsewhere.

## Verification

```bash
npx tsc -p tsconfig.app.json --noEmit   # should pass with no errors
npm run build --workspace admin_web    # full build including vite + SW
```

## When this applies

Any file in `admin_web` or `customer_storefront` that declares an interface or type
for lucide-react icon props. The pattern is generic — not limited to sidebar navigation.