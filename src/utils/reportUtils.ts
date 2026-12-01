import type {
  BillingSettings,
  Customer,
  CustomerDeliveryGroup,
  CustomerReportSummary,
  DeliveryBoy,
  MonthlyCollectionReportData,
  MonthlyComparisonItem,
  PaymentMethodSummary,
  PaymentRecord,
} from '@/types';
import { getTodayIsoDate } from '@/utils/customerValidation';
import {
  buildRollingPaymentItems,
  formatBillingKey,
  formatBillingKeyLabel,
} from '@/utils/paymentUtils';

export function buildMonthlyCollectionReport(
  customers: readonly Customer[],
  paymentRecords: readonly PaymentRecord[],
  settings: BillingSettings,
  billingYear: number,
  billingMonth: number,
): MonthlyCollectionReportData {
  const billingKey = formatBillingKey(billingYear, billingMonth);
  const activeCustomers = customers.filter((c) => c.status === 'active');
  const inactiveCustomers = customers.filter((c) => c.status === 'inactive');
  const activeIdSet = new Set(activeCustomers.map((c) => c.id));

  const paidRecords = paymentRecords.filter((record) => record.status === 'paid');
  const monthRecords = paidRecords.filter(
    (record) => record.billingKey === billingKey,
  );

  let totalCollected = 0;
  let cashCollected = 0;
  let upiCollected = 0;
  let cashCount = 0;
  let upiCount = 0;
  const paidActiveIds = new Set<string>();

  for (const record of monthRecords) {
    totalCollected += record.amount;
    if (record.method === 'cash') {
      cashCollected += record.amount;
      cashCount += 1;
    } else if (record.method === 'upi') {
      upiCollected += record.amount;
      upiCount += 1;
    }
    if (activeIdSet.has(record.customerId)) {
      paidActiveIds.add(record.customerId);
    }
  }

  const rollingItems = buildRollingPaymentItems(
    customers,
    paymentRecords,
    settings.monthlySubscriptionAmount,
    getTodayIsoDate(),
  );
  const pendingItems = rollingItems.filter((item) => item.status === 'pending');
  const totalPendingAmount = pendingItems.reduce(
    (sum, item) => sum + item.amount,
    0,
  );

  const paidCustomersCount = paidActiveIds.size;
  const pendingCustomersCount = pendingItems.length;

  return {
    billingKey,
    billingYear,
    billingMonth,
    totalActiveCustomers: activeCustomers.length,
    totalInactiveCustomers: inactiveCustomers.length,
    totalCollected,
    cashCollected,
    upiCollected,
    cashCount,
    upiCount,
    totalPaymentCount: monthRecords.length,
    paidCustomersCount,
    pendingCustomersCount,
    totalPendingAmount,
  };
}

export function buildPaymentMethodSummary(
  paymentRecords: readonly PaymentRecord[],
  billingKey?: string,
): PaymentMethodSummary {
  const paidRecords = paymentRecords.filter((r) => r.status === 'paid');
  const scopedRecords = billingKey
    ? paidRecords.filter((r) => r.billingKey === billingKey)
    : paidRecords;

  let cashAmount = 0;
  let cashCount = 0;
  let upiAmount = 0;
  let upiCount = 0;

  for (const record of scopedRecords) {
    if (record.method === 'cash') {
      cashAmount += record.amount;
      cashCount += 1;
    } else if (record.method === 'upi') {
      upiAmount += record.amount;
      upiCount += 1;
    }
  }

  const totalCollected = cashAmount + upiAmount;
  const totalCount = cashCount + upiCount;

  const cashPercent =
    totalCollected > 0 ? Math.round((cashAmount / totalCollected) * 100) : 0;
  const upiPercent =
    totalCollected > 0 ? Math.max(100 - cashPercent, 0) : 0;

  return {
    totalCollected,
    totalCount,
    cashAmount,
    cashCount,
    cashPercent,
    upiAmount,
    upiCount,
    upiPercent,
  };
}

export function buildCustomerReport(
  customers: readonly Customer[],
  deliveryBoys: readonly DeliveryBoy[],
): CustomerReportSummary {
  const activeCustomers = customers.filter((c) => c.status === 'active').length;
  const inactiveCustomers = customers.length - activeCustomers;
  const validBoyIds = new Set(deliveryBoys.map((b) => b.id));

  const groups: CustomerDeliveryGroup[] = deliveryBoys.map((boy) => {
    const boyCustomers = customers.filter((c) => c.deliveryBoyId === boy.id);
    const activeCount = boyCustomers.filter((c) => c.status === 'active').length;
    return {
      deliveryBoy: boy,
      groupTitle: boy.name,
      groupSubtitle: `${boy.routeName} • ${boy.phone}`,
      totalCount: boyCustomers.length,
      activeCount,
      inactiveCount: boyCustomers.length - activeCount,
      customers: boyCustomers,
    };
  });

  const unassigned = customers.filter(
    (c) => !validBoyIds.has(c.deliveryBoyId),
  );
  if (unassigned.length > 0) {
    const activeCount = unassigned.filter((c) => c.status === 'active').length;
    groups.push({
      deliveryBoy: null,
      groupTitle: 'Unassigned',
      groupSubtitle: 'No delivery boy assigned',
      totalCount: unassigned.length,
      activeCount,
      inactiveCount: unassigned.length - activeCount,
      customers: unassigned,
    });
  }

  return {
    totalCustomers: customers.length,
    activeCustomers,
    inactiveCustomers,
    groups,
  };
}

export function buildMonthlyComparison(
  paymentRecords: readonly PaymentRecord[],
  includeBillingKey?: string,
): MonthlyComparisonItem[] {
  const grouped = new Map<
    string,
    { totalCollected: number; cashCollected: number; upiCollected: number; paymentCount: number }
  >();

  if (includeBillingKey) {
    grouped.set(includeBillingKey, {
      totalCollected: 0,
      cashCollected: 0,
      upiCollected: 0,
      paymentCount: 0,
    });
  }

  for (const record of paymentRecords) {
    if (record.status !== 'paid') {
      continue;
    }
    const current = grouped.get(record.billingKey) ?? {
      totalCollected: 0,
      cashCollected: 0,
      upiCollected: 0,
      paymentCount: 0,
    };

    current.totalCollected += record.amount;
    if (record.method === 'cash') {
      current.cashCollected += record.amount;
    } else if (record.method === 'upi') {
      current.upiCollected += record.amount;
    }
    current.paymentCount += 1;
    grouped.set(record.billingKey, current);
  }

  const entries = Array.from(grouped.entries()).sort(([a], [b]) =>
    b.localeCompare(a),
  );
  const maxCollected = Math.max(
    ...entries.map(([, val]) => val.totalCollected),
    0,
  );

  return entries.map(([billingKey, val]) => ({
    billingKey,
    label: formatBillingKeyLabel(billingKey),
    totalCollected: val.totalCollected,
    cashCollected: val.cashCollected,
    upiCollected: val.upiCollected,
    paymentCount: val.paymentCount,
    barRatio: maxCollected > 0 ? val.totalCollected / maxCollected : 0,
  }));
}
