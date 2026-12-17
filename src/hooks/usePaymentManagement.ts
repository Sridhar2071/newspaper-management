import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import {
  fetchPaymentModuleSnapshot,
  recordRollingPaymentInDb,
  updateGlobalSubscriptionRateInDb,
} from '@/services/paymentService';
import type {
  AuthActionResult,
  BillingSettings,
  PaymentRecord,
  RecordPaymentInput,
} from '@/types';
import { getTodayIsoDate } from '@/utils/customerValidation';
import {
  buildRollingPaymentItems,
  computeMonthlyPaymentSummary,
  getCurrentBillingPeriod,
  shiftBillingMonth,
} from '@/utils/paymentUtils';

const EMPTY_PAYMENT_RECORDS: PaymentRecord[] = [];

export function usePaymentManagement(customerState: CustomerManagementState) {
  const {
    isAuthenticated,
    customers,
    monthlySubscriptionAmount: customerSnapshotRate,
    billingSyncVersion,
    refresh: refreshCustomers,
    getCustomerById,
    getDeliveryBoyById,
  } = customerState;

  const initialPeriod = useMemo(() => getCurrentBillingPeriod(), []);

  const [billingPeriod, setBillingPeriodState] = useState(initialPeriod);
  const [billingSettings, setBillingSettings] =
    useState<BillingSettings | null>(null);
  const [paymentRecords, setPaymentRecords] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);
  const wasAuthenticatedRef = useRef(false);

  const visibleBillingSettings = isAuthenticated ? billingSettings : null;
  const visiblePaymentRecords = isAuthenticated
    ? paymentRecords
    : EMPTY_PAYMENT_RECORDS;
  const visibleLoading = isAuthenticated ? loading : false;
  const visibleRefreshing = isAuthenticated ? refreshing : false;
  const visibleError = isAuthenticated ? error : null;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadSnapshot = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (!isAuthenticated) {
        return;
      }

      const seq = ++fetchSeqRef.current;
      if (mode === 'refresh') {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchPaymentModuleSnapshot();
        if (!mountedRef.current || fetchSeqRef.current !== seq) {
          return;
        }

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setBillingSettings(result.data.billingSettings);
        setPaymentRecords(result.data.paymentRecords);
      } finally {
        if (mountedRef.current && fetchSeqRef.current === seq) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [isAuthenticated],
  );

  useEffect(() => {
    if (!isAuthenticated) {
      wasAuthenticatedRef.current = false;
      fetchSeqRef.current += 1;
      return;
    }

    const mode =
      !wasAuthenticatedRef.current || billingSyncVersion === 0
        ? 'initial'
        : 'refresh';
    wasAuthenticatedRef.current = true;
    void loadSnapshot(mode);
  }, [isAuthenticated, billingSyncVersion, loadSnapshot]);

  const refresh = useCallback(async () => {
    await Promise.all([refreshCustomers(), loadSnapshot('refresh')]);
  }, [loadSnapshot, refreshCustomers]);

  const selectedYear = billingPeriod.year;
  const selectedMonth = billingPeriod.month;

  const effectiveMonthlyAmount =
    visibleBillingSettings?.monthlySubscriptionAmount ??
    customerSnapshotRate ??
    0;

  const paidPaymentRecords = useMemo(
    () =>
      visiblePaymentRecords.filter((record) => record.status === 'paid'),
    [visiblePaymentRecords],
  );

  const activeCustomersCount = useMemo(
    () => customers.filter((customer) => customer.status === 'active').length,
    [customers],
  );

  const monthlyPaymentItems = useMemo(
    () =>
      buildRollingPaymentItems(
        customers,
        visiblePaymentRecords,
        effectiveMonthlyAmount,
        getTodayIsoDate(),
      ),
    [customers, visiblePaymentRecords, effectiveMonthlyAmount],
  );

  const monthlySummary = useMemo(
    () =>
      computeMonthlyPaymentSummary(
        monthlyPaymentItems,
        paidPaymentRecords,
        activeCustomersCount,
        selectedYear,
        selectedMonth,
      ),
    [
      monthlyPaymentItems,
      paidPaymentRecords,
      activeCustomersCount,
      selectedYear,
      selectedMonth,
    ],
  );

  const stepMonth = useCallback((deltaMonths: number) => {
    setBillingPeriodState((prev) =>
      shiftBillingMonth(prev.year, prev.month, deltaMonths),
    );
  }, []);

  const setBillingPeriod = useCallback((year: number, month: number) => {
    setBillingPeriodState({ year, month });
  }, []);

  const recordPayment = useCallback(
    async (input: RecordPaymentInput): Promise<AuthActionResult> => {
      const result = await recordRollingPaymentInDb(input);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      if (mountedRef.current) {
        setPaymentRecords((prev) => {
          const exists = prev.some((r) => r.id === result.data.id);
          if (exists) {
            return prev.map((r) => (r.id === result.data.id ? result.data : r));
          }
          return [result.data, ...prev];
        });
      }

      return { ok: true };
    },
    [],
  );

  const updateBillingSettings = useCallback(
    async (nextSettings: BillingSettings): Promise<AuthActionResult> => {
      const result = await updateGlobalSubscriptionRateInDb(
        nextSettings.monthlySubscriptionAmount,
      );
      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      if (mountedRef.current) {
        setBillingSettings(result.data);
        await refreshCustomers();
      }

      return { ok: true };
    },
    [refreshCustomers],
  );

  const availableBillingKeys = useMemo(() => {
    const keys = new Set(paidPaymentRecords.map((r) => r.billingKey));
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [paidPaymentRecords]);

  return {
    selectedYear,
    selectedMonth,
    billingSettings: visibleBillingSettings,
    effectiveMonthlyAmount,
    loading: visibleLoading,
    refreshing: visibleRefreshing,
    error: visibleError,
    refresh,
    paymentRecords: paidPaymentRecords,
    rawPaymentRecords: visiblePaymentRecords,
    monthlyPaymentItems,
    monthlySummary,
    availableBillingKeys,
    customers,
    getCustomerById,
    getDeliveryBoyById,
    stepMonth,
    setBillingPeriod,
    recordPayment,
    updateBillingSettings,
  };
}

export type PaymentManagementState = ReturnType<typeof usePaymentManagement>;
