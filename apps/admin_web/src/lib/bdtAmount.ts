export type BdtAmount = { ok: true; value: number | undefined } | { ok: false; error: string };

/** Decimal taka amounts only. Blank is never coerced to zero. */
export function parseBdtAmount(raw: string, { required = false, positive = false }: { required?: boolean; positive?: boolean } = {}): BdtAmount {
  const text = raw.trim();
  if (text === '') return required || positive ? {ok:false,error:'Enter an amount.'} : {ok:true,value:undefined};
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return {ok:false,error:'Enter a non-negative amount with up to two decimal places.'};
  const value = Number(text);
  if (!Number.isFinite(value) || !Number.isSafeInteger(Math.round(value * 100))) return {ok:false,error:'Amount is outside the supported range.'};
  if (positive && value <= 0) return {ok:false,error:'Amount must be greater than zero.'};
  return {ok:true,value};
}
