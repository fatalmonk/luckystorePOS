import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Field({ id, label, required, description, error, children, className }: {
  id: string; label: string; required?: boolean; description?: string; error?: string | null; children: ReactNode; className?: string;
}) {
  return <div className={cn('min-w-0 space-y-1.5', className)}>
    <label htmlFor={id} className="block text-xs font-semibold text-text-secondary">{label}{required && <span aria-hidden="true" className="text-danger"> *</span>}</label>
    {children}
    {description && <p id={`${id}-description`} className="text-xs text-text-secondary">{description}</p>}
    {error && <p id={`${id}-error`} role="alert" className="text-xs text-danger">{error}</p>}
  </div>;
}
