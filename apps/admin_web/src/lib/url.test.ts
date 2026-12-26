import { describe, expect, it } from 'vitest';
import { safeHttpsUrl } from './url';

describe('safeHttpsUrl', () => {
  it('accepts only HTTPS URLs', () => {
    expect(safeHttpsUrl('https://khulshimart.com/product/safe')).toBe('https://khulshimart.com/product/safe');
    expect(safeHttpsUrl('http://example.com/')).toBeNull();
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpsUrl('data:text/html,unsafe')).toBeNull();
    expect(safeHttpsUrl('not a url')).toBeNull();
    expect(safeHttpsUrl(null)).toBeNull();
    expect(safeHttpsUrl(undefined)).toBeNull();
  });
});
