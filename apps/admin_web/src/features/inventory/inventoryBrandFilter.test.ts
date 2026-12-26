import { describe, expect, it } from 'vitest';
import { inventoryBrandCoverage, inventoryBrandOptions, matchesInventoryBrand } from './inventoryBrandFilter';
import type { InventoryItem } from '@/types/inventory';
const items = ['a','b','c','d'].map(id => ({id}) as InventoryItem);
const brands = new Map<string,string|null>([['a','PRAN'],['b',' pran '],['c',null],['d','Fresh'],['other-store','Unrelated']]);
describe('inventory brand coverage',()=>{
  it('uses only present inventory and deduplicates case/whitespace, without inventing missing brands',()=>{
    expect(inventoryBrandCoverage(items,brands)).toBe(true);
    expect(inventoryBrandOptions(items,brands)).toEqual([{value:'fresh',label:'Fresh'},{value:'pran',label:'PRAN'}]);
    expect(items.filter(item=>matchesInventoryBrand(item.id,'pran',brands)).map(item=>item.id)).toEqual(['a','b']);
    expect(matchesInventoryBrand('c',null,brands)).toBe(true);
    expect(matchesInventoryBrand('c','pran',brands)).toBe(false);
  });
  it('detects a missing item while accepting an explicit null brand',()=>{
    expect(inventoryBrandCoverage(items,new Map([['a','PRAN'],['b','PRAN'],['c',null]]))).toBe(false);
    expect(inventoryBrandCoverage(items,undefined)).toBe(false);
    expect(inventoryBrandCoverage(undefined,brands)).toBe(false);
  });
});
