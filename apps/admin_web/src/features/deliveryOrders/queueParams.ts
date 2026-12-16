import { ADMIN_ROUTE_PATHS } from '../../app/routePaths';
import {
  DELIVERY_ORDER_STATUSES,
  PENDING_DELIVERY_STATUS,
  type DeliveryOrderStatus,
} from '../../lib/api/domains/dashboard';

export type DeliveryOrderSort = 'newest' | 'oldest';
export type DeliveryStatusFilter = 'all' | DeliveryOrderStatus;

export interface DeliveryQueueParams {
  status: DeliveryStatusFilter;
  sort: DeliveryOrderSort;
  /** Strict mode is on whenever the URL pins one exact status. */
  isStrict: boolean;
}

const STATUS_SET = new Set<string>(DELIVERY_ORDER_STATUSES);

/**
 * Parses the delivery-orders URL search params. Unknown or malformed values
 * fall back to the existing default view (all statuses, newest first) so direct
 * links and history entries can never break the page.
 */
export function parseDeliveryQueueParams(params: URLSearchParams): DeliveryQueueParams {
  const rawStatus = params.get('status');
  const status: DeliveryStatusFilter =
    rawStatus && STATUS_SET.has(rawStatus) ? (rawStatus as DeliveryOrderStatus) : 'all';
  const sort: DeliveryOrderSort = params.get('sort') === 'oldest' ? 'oldest' : 'newest';
  return { status, sort, isStrict: status !== 'all' };
}

/** Builds the canonical query string for a strict queue selection. */
export function buildDeliveryQueueSearch(
  status: DeliveryStatusFilter,
  sort: DeliveryOrderSort = 'newest',
): string {
  if (status === 'all') return '';
  const params = new URLSearchParams({ status, sort });
  return `?${params.toString()}`;
}

/** Deep link used by the homepage attention card. */
export function pendingDeliveryQueueHref(): string {
  return `${ADMIN_ROUTE_PATHS.deliveryOrders}${buildDeliveryQueueSearch(PENDING_DELIVERY_STATUS, 'oldest')}`;
}
