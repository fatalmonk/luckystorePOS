import { useState } from 'react';
import { Field } from './field';
import { CurrencyInput } from './input-group';

export function BdtField({ id, label, value, onChange, description, error, required, compact, disabled }: {
  id: string; label: string; value: string; onChange: (value: string) => void; description?: string; error?: string | null; required?: boolean; compact?: boolean; disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  // Typing a trailing decimal point is an incomplete amount, not a final error.
  const displayError = focused && /^\d+\.$/.test(value.trim()) ? null : error;
  const describedBy = [description && `${id}-description`, displayError && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return <Field id={id} label={label} description={description} error={displayError} required={required}>
    <CurrencyInput id={id} value={value} onChange={event => onChange(event.target.value)} compact={compact} disabled={disabled}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      aria-invalid={!!displayError} aria-required={required} aria-describedby={describedBy} />
  </Field>;
}
