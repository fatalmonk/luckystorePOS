import { describe, expect, it } from 'vitest';
import {
  buildDeliveryQueueSearch,
  parseDeliveryQueueParams,
  pendingDeliveryQueueHref,
} from './queueParams';

describe('delivery queue URL params', () => {
  it('treats a valid pinned status as strict', () => {
    const params = new URLSearchParams('status=pending&sort=oldest');

    expect(parseDeliveryQueueParams(params)).toEqual({
      status: 'pending',
      sort: 'oldest',
      isStrict: true,
    });
  });

  it('falls back to the default view for an unknown status', () => {
    const params = new URLSearchParams('status=not-a-status&sort=oldest');

    expect(parseDeliveryQueueParams(params)).toEqual({
      status: 'all',
      sort: 'oldest',
      isStrict: false,
    });
  });

  it('treats an explicit all status as the default view', () => {
    expect(parseDeliveryQueueParams(new URLSearchParams('status=all'))).toEqual({
      status: 'all',
      sort: 'newest',
      isStrict: false,
    });
  });

  it('falls back to newest when sort is missing or invalid', () => {
    expect(parseDeliveryQueueParams(new URLSearchParams('sort=sideways')).sort).toBe('newest');
    expect(parseDeliveryQueueParams(new URLSearchParams('')).sort).toBe('newest');
  });

  it('builds the canonical strict search and the homepage deep link', () => {
    expect(buildDeliveryQueueSearch('pending', 'oldest')).toBe('?status=pending&sort=oldest');
    expect(buildDeliveryQueueSearch('all', 'oldest')).toBe('');
    expect(pendingDeliveryQueueHref()).toBe('/delivery-orders?status=pending&sort=oldest');
  });
});
