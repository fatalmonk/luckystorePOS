'use client';

import type { ComponentProps } from 'react';
import * as Primitive from '@radix-ui/react-accordion';
import { CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown';

// shadcn/ui Accordion with the storefront's warm palette and icon set.
export function Accordion(props: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root data-slot="accordion" {...props} />;
}

export function AccordionItem(props: ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item data-slot="accordion-item" className="border-b border-warm-border last:border-b-0" {...props} />;
}

export function AccordionTrigger({ children, ...props }: ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Header className="flex">
      <Primitive.Trigger
        data-slot="accordion-trigger"
        className="flex min-h-12 flex-1 items-center justify-between gap-4 rounded-md py-4 text-left font-semibold leading-relaxed hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-warm-fg [&[data-state=open]>svg]:rotate-180"
        {...props}
      >
        {children}
        <CaretDown aria-hidden="true" size={18} className="shrink-0 text-warm-muted motion-safe:transition-transform motion-safe:duration-200" />
      </Primitive.Trigger>
    </Primitive.Header>
  );
}

export function AccordionContent({ children, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Content
      data-slot="accordion-content"
      forceMount
      className="overflow-hidden text-sm leading-relaxed text-warm-muted data-[state=closed]:hidden sm:text-base"
      {...props}
    >
      <div className="max-w-prose pb-4">{children}</div>
    </Primitive.Content>
  );
}
