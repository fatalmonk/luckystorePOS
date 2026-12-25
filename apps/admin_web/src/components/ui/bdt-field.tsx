import { Field } from './field';
import { CurrencyInput } from './input-group';

export function BdtField({ id, label, value, onChange, description, error, required, compact, disabled }: {
  id: string; label: string; value: string; onChange: (value: string) => void; description?: string; error?: string | null; required?: boolean; compact?: boolean; disabled?: boolean;
}) {
  const describedBy = [description && `${id}-description`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return <Field id={id} label={label} description={description} error={error} required={required}>
    <CurrencyInput id={id} value={value} onChange={event => onChange(event.target.value)} compact={compact} disabled={disabled}
      aria-invalid={!!error} aria-required={required} aria-describedby={describedBy} />
  </Field>;
}
