import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** A currency prefix outside the editable value (no parsing of currency symbols). */
export const CurrencyInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { compact?: boolean }>(
  ({ className, compact, ...props }, ref) => <div className="relative min-w-0 w-full">
    <span aria-hidden="true" className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2 font-semibold text-text-secondary', compact ? 'left-2 text-xs' : 'left-3.5 text-sm')}>৳</span>
    <input {...props} ref={ref} inputMode="decimal" type="text"
      className={cn('w-full min-w-0 rounded-xl border border-border bg-surface text-text-primary tabular-nums transition-colors focus:outline-none focus:ring-2 focus:ring-primary aria-[invalid=true]:border-danger', compact ? 'h-9 rounded-md pl-6 pr-2 text-sm' : 'h-12 pl-9 pr-3.5 text-base', className)} />
  </div>,
);
CurrencyInput.displayName = 'CurrencyInput';
