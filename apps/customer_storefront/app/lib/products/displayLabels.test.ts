import { describe, expect, it } from 'vitest';
import { localizeDisplayCategory, localizeDisplayUnit } from './displayLabels';

describe('display labels', () => {
  it('localises known categories and preserves unknown catalogue values', () => {
    expect(localizeDisplayCategory('Electronics', 'bn')).toBe('ইলেকট্রনিক্স');
    expect(localizeDisplayCategory('Tea & Coffee', 'bn')).toBe('চা ও কফি');
    expect(localizeDisplayCategory('Unmapped category', 'bn')).toBe('Unmapped category');
    expect(localizeDisplayCategory('Electronics', 'en')).toBe('Electronics');
  });

  it('localises recognised units and quantities without changing unknown units', () => {
    expect(localizeDisplayUnit('pc', 'bn')).toBe('টি');
    expect(localizeDisplayUnit('150g', 'bn')).toBe('১৫০ গ্রাম');
    expect(localizeDisplayUnit('1/2 Liter', 'bn')).toBe('১/২ লিটার');
    expect(localizeDisplayUnit('1 1/2 kg', 'bn')).toBe('১ ১/২ কেজি');
    expect(localizeDisplayUnit('carton', 'bn')).toBe('carton');
    expect(localizeDisplayUnit('150g', 'en')).toBe('150g');
    expect(localizeDisplayUnit(undefined, 'bn')).toBeUndefined();
  });
});
