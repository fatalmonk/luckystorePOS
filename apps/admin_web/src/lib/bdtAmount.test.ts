import { describe, expect, it } from 'vitest';
import { BDT_AMOUNT_LIMITS, parseBdtAmount } from './bdtAmount';
describe('BDT validation',()=>{
  it.each(['-1','1e2','Infinity','NaN','1.234','1,000','৳50','9007199254740999','10000000000000.00','90071992547409.91'])('rejects invalid %s',(input)=>expect(parseBdtAmount(input).ok).toBe(false));
  it('distinguishes missing, zero and valid decimal values',()=>{
    expect(parseBdtAmount('')).toEqual({ok:true,value:undefined});
    expect(parseBdtAmount('',{required:true}).ok).toBe(false);
    expect(parseBdtAmount('0',{positive:true}).ok).toBe(false);
    expect(parseBdtAmount('0')).toEqual({ok:true,value:0});
    expect(parseBdtAmount('125.50')).toEqual({ok:true,value:125.5});
  });
  it('enforces the numeric(15,2) and numeric(12,2) persistence limits',()=>{
    expect(parseBdtAmount('9999999999999.99')).toEqual({ok:true,value:9999999999999.99});
    expect(parseBdtAmount('9999999999.99',{max:BDT_AMOUNT_LIMITS.competitorPrice})).toEqual({ok:true,value:9999999999.99});
    expect(parseBdtAmount('10000000000',{max:BDT_AMOUNT_LIMITS.competitorPrice}).ok).toBe(false);
  });
});
