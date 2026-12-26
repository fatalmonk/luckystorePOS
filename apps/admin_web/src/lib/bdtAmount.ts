export type BdtAmount = { ok: true; value: number | undefined } | { ok: false; error: string };

export const BDT_AMOUNT_LIMITS = {
  itemPrice: '9999999999999.99', // items.price/cost numeric(15,2); items.mrp is unbounded numeric but shares this safe UI cap
  competitorPrice: '9999999999.99', // competitor_prices.competitor_price numeric(12,2)
} as const;

/** Decimal taka amounts only. Blank is never coerced to zero. */
export function parseBdtAmount(
  raw: string,
  { required = false, positive = false, max = BDT_AMOUNT_LIMITS.itemPrice }: { required?: boolean; positive?: boolean; max?: string } = {},
): BdtAmount {
  const text = raw.trim();
  if (text === '') return required || positive ? { ok: false, error: 'Enter an amount.' } : { ok: true, value: undefined };
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return { ok: false, error: 'Enter a non-negative amount with up to two decimal places.' };
  const whole = match[1].replace(/^0+(?=\d)/, '');
  const cents = (match[2] ?? '').padEnd(2, '0');
  const normalized = `${whole}.${cents}`;
  if (normalized.length > max.length || (normalized.length === max.length && normalized > max)) {
    return { ok: false, error: 'Amount is outside the supported range.' };
  }
  const value = Number(normalized);
  const fractional = cents.replace(/0+$/, '');
  const canonical = fractional ? `${whole}.${fractional}` : whole;
  if (!Number.isFinite(value) || String(value) !== canonical) return { ok: false, error: 'Amount is outside the supported range.' };
  if (positive && value <= 0) return { ok: false, error: 'Amount must be greater than zero.' };
  return { ok: true, value };
}
