import { useCallback, useMemo, useState } from 'react';

import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import type { PaymentManagementState } from '@/hooks/usePaymentManagement';
import {
  formatBillingKey,
  getCurrentBillingPeriod,
  shiftBillingMonth,
} from '@/utils/paymentUtils';
import {
  buildCustomerReport,
  buildMonthlyCollectionReport,
  buildMonthlyComparison,
  buildPaymentMethodSummary,
} from '@/utils/reportUtils';

export function useReportsAnalytics(
  customerState: CustomerManagementState,
  paymentState: PaymentManagementState,
) {
  const { customers, allDeliveryBoys, error: customerError } = customerState;
  const {
    rawPaymentRecords,
    effectiveMonthlyAmount,
    availableBillingKeys,
    loading: paymentLoading,
    refreshing,
    error: paymentError,
    refresh,
  } = paymentState;

  const initialPeriod = useMemo(() => getCurrentBillingPeriod(), []);
  const [reportPeriod, setReportPeriod] = useState(initialPeriod);

  const selectedYear = reportPeriod.year;
  const selectedMonth = reportPeriod.month;
  const selectedBillingKey = formatBillingKey(selectedYear, selectedMonth);

  const stepReportMonth = useCallback((deltaMonths: number) => {
    setReportPeriod((prev) =>
      shiftBillingMonth(prev.year, prev.month, deltaMonths),
    );
  }, []);

  const setReportMonthByKey = useCallback((billingKey: string) => {
    const [yStr, mStr] = billingKey.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    if (year && month) {
      setReportPeriod({ year, month });
    }
  }, []);

  const monthlyReport = useMemo(
    () =>
      buildMonthlyCollectionReport(
        customers,
        rawPaymentRecords,
        { monthlySubscriptionAmount: effectiveMonthlyAmount },
        selectedYear,
        selectedMonth,
      ),
    [
      customers,
      rawPaymentRecords,
      effectiveMonthlyAmount,
      selectedYear,
      selectedMonth,
    ],
  );

  const selectedMonthMethods = useMemo(
    () => buildPaymentMethodSummary(rawPaymentRecords, selectedBillingKey),
    [rawPaymentRecords, selectedBillingKey],
  );

  const allTimeMethods = useMemo(
    () => buildPaymentMethodSummary(rawPaymentRecords),
    [rawPaymentRecords],
  );

  const customerReport = useMemo(
    () => buildCustomerReport(customers, allDeliveryBoys),
    [customers, allDeliveryBoys],
  );

  const monthlyComparison = useMemo(
    () => buildMonthlyComparison(rawPaymentRecords, selectedBillingKey),
    [rawPaymentRecords, selectedBillingKey],
  );

  return {
    selectedYear,
    selectedMonth,
    selectedBillingKey,
    availableBillingKeys,
    monthlyReport,
    selectedMonthMethods,
    allTimeMethods,
    customerReport,
    monthlyComparison,
    loading: customerState.loading || paymentLoading,
    refreshing,
    error: customerError ?? paymentError ?? null,
    refresh,
    stepReportMonth,
    setReportMonthByKey,
  };
}

export type ReportsAnalyticsState = ReturnType<typeof useReportsAnalytics>;
