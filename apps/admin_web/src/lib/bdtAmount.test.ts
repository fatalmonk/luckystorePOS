import { describe, expect, it } from 'vitest';
import { parseBdtAmount } from './bdtAmount';
describe('BDT validation',()=>{
  it.each(['-1','1e2','Infinity','NaN','1.234','1,000','৳50','9007199254740999'])('rejects invalid %s',(input)=>expect(parseBdtAmount(input).ok).toBe(false));
  it('distinguishes missing, zero and valid decimal values',()=>{
    expect(parseBdtAmount('')).toEqual({ok:true,value:undefined});
    expect(parseBdtAmount('',{required:true}).ok).toBe(false);
    expect(parseBdtAmount('0',{positive:true}).ok).toBe(false);
    expect(parseBdtAmount('0')).toEqual({ok:true,value:0});
    expect(parseBdtAmount('125.50')).toEqual({ok:true,value:125.5});
  });
});
