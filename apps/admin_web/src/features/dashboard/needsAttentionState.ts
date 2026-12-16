/** Refresh every 60s while the tab is visible; a snapshot older than 2m is stale. */
export const REFETCH_INTERVAL_MS = 60_000;
export const STALE_AFTER_MS = 120_000;

/**
 * Pricing changes much less often than order status, so the inventory read is
 * refreshed every 5 minutes and only treated as stale after 10 minutes.
 */
export const PRICING_REFETCH_INTERVAL_MS = 300_000;
export const PRICING_STALE_AFTER_MS = 600_000;

/** Pure age check so freshness is testable with controlled clocks. */
export function isSnapshotStale(
  dataUpdatedAt: number,
  now = Date.now(),
  thresholdMs = STALE_AFTER_MS,
): boolean {
  if (!dataUpdatedAt) return false;
  return now - dataUpdatedAt >= thresholdMs;
}

/** Threshold-specific variant for data sources with a different refresh cadence. */
export function isSnapshotStaleFor(
  dataUpdatedAt: number,
  thresholdMs: number,
  now = Date.now(),
): boolean {
  return isSnapshotStale(dataUpdatedAt, now, thresholdMs);
}
