export const settingsQueryKeys = {
  paymentMethods: (storeId: string | undefined) => ['settings-payment-methods', storeId] as const,
};

export const deliveryOrderQueryKeys = {
  /** Prefix-stable list key: extra filters may follow without breaking invalidation. */
  list: (storeId: string | undefined) => ['delivery-orders', storeId],
  /** Homepage "needs attention" summary. */
  pendingSummary: (storeId: string | undefined) => ['pending-delivery-summary', storeId],
};
