/** Normalize supported Bangladeshi mobile input to the existing 01XXXXXXXXX order format. */
export function normalizeBangladeshPhone(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 64) return null;
  const digits = value
    .replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 0x09e6))
    .replace(/[\s-]/g, '');
  const match = /^(?:0|\+880|880|00880)(1\d{9})$/.exec(digits);
  return match ? '0' + match[1] : null;
}
