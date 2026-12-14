import { expect, it } from 'vitest';
import { catalogueQuery, departments } from './departments';
import { CATEGORY_RAIL_ITEMS } from './types';
import { getDisplayProductUnit } from './products/displayProductUnit';

it('places each catalogue link in exactly one department', () => {
  expect(departments).toHaveLength(7);
  expect(departments.flatMap(group => group.slugs).sort()).toEqual(CATEGORY_RAIL_ITEMS.map(item => item.slug).sort());
});

it('resolves Bengali and Banglish grocery terms', () => {
  expect(catalogueQuery('Chal ata TEL dal')).toBe('rice ata oil dal');
  expect(catalogueQuery('চাল আটা তেল ডাল')).toBe('rice ata oil dal');
});

it('does not invent weights for loose staples and preserves explicit pack sizes', () => {
  for (const name of ['Jirashail (Nobanno) Loose', 'Katari Atob (Premium) Loose', 'Katari Atob Premium Loose', 'Chona Boot']) {
    expect(getDisplayProductUnit(name, 'pc')).toBe('pc');
  }
  expect(getDisplayProductUnit('Jirashail 25 kg (Nobanno)', 'pc')).toBe('25 kg');
});
