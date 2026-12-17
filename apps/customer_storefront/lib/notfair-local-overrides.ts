// Keep in sync with the LOCAL_CONTENT_OVERRIDES keys in lib/notfair-client.ts.
// This list is intentionally dependency-free so middleware edge/runtime code can
// recognize override URLs without importing the server-only NotFair client.
export const LOCAL_CONTENT_OVERRIDE_SLUGS = [
  'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
  'chattogram-grocery-delivery-for-busy-professionals',
] as const;

export type LocalContentOverrideSlug = typeof LOCAL_CONTENT_OVERRIDE_SLUGS[number];

export function isLocalContentOverrideSlug(slug: string): slug is LocalContentOverrideSlug {
  return (LOCAL_CONTENT_OVERRIDE_SLUGS as readonly string[]).includes(slug);
}
