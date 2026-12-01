import type { BillingSettings } from '@/types';

/**
 * Reference policy constant (not persisted as DB records).
 */
export const DEFAULT_GLOBAL_SUBSCRIPTION_AMOUNT: BillingSettings = {
  monthlySubscriptionAmount: 220,
};
