import { describe, expect, it } from 'vitest';
import { normalizeBangladeshPhone } from './phone';

describe('normalizeBangladeshPhone', () => {
  it.each([
    '01712345678', '+8801712345678', '8801712345678', '008801712345678',
    '017-1234-5678', ' +880 1712-345678 ', '০১৭১২৩৪৫৬৭৮', '+৮৮০ ১৭১২-৩৪৫৬৭৮',
  ])('normalizes %s to the existing local order format', value => {
    expect(normalizeBangladeshPhone(value)).toBe('01712345678');
  });

  it.each([
    '', '017123', '02712345678', '+9101712345678', '+88001712345678',
    '017123456789', '01712345678 ext 1', '01712345678/01812345678',
    null, undefined, 1712345678, ' '.repeat(65) + '01712345678',
  ])('rejects malformed input %s', value => {
    expect(normalizeBangladeshPhone(value)).toBeNull();
  });
});
