import type {
  BillingSettings,
  Customer,
  CustomerMonthlyPaymentItem,
  MonthlyPaymentSummary,
  PaymentRecord,
} from '@/types';
import { getTodayIsoDate } from '@/utils/customerValidation';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function getCurrentBillingPeriod(): { year: number; month: number } {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  };
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * Anchor-preserving month addition.
 * Example: 2026-01-31 + 1 month -> 2026-02-28 (or 2024-02-29 in leap year),
 *          2026-01-31 + 2 months -> 2026-03-31 (returns to the 31st).
 */
export function addMonthsPreservingAnchor(
  anchorIsoDate: string,
  monthsToAdd: number,
): string {
  const [yStr, mStr, dStr] = anchorIsoDate.split('-');
  const startYear = Number(yStr);
  const startMonth = Number(mStr);
  const anchorDay = Number(dStr);

  if (!startYear || !startMonth || !anchorDay) {
    return anchorIsoDate;
  }

  const zeroBasedMonth = startMonth - 1 + monthsToAdd;
  const targetYear = startYear + Math.floor(zeroBasedMonth / 12);
  const targetMonth = (((zeroBasedMonth % 12) + 12) % 12) + 1;
  const maxDay = getDaysInMonth(targetYear, targetMonth);
  const clampedDay = Math.min(anchorDay, maxDay);

  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function extractYearMonthFromIso(isoDate: string): {
  year: number;
  month: number;
  billingKey: string;
} {
  const [yStr, mStr] = isoDate.split('-');
  const year = Number(yStr) || 2000;
  const month = Number(mStr) || 1;
  return {
    year,
    month,
    billingKey: formatBillingKey(year, month),
  };
}

export function formatBillingKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatBillingMonthLabel(year: number, month: number): string {
  const name = MONTH_NAMES[month - 1] ?? `Month ${month}`;
  return `${name} ${year}`;
}

export function formatBillingKeyLabel(billingKey: string): string {
  const [yStr, mStr] = billingKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) {
    return billingKey;
  }
  return formatBillingMonthLabel(year, month);
}

export function shiftBillingMonth(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const shifted = new Date(year, month - 1 + deltaMonths, 1);
  return {
    year: shifted.getFullYear(),
    month: shifted.getMonth() + 1,
  };
}

export function formatRollingPeriodLabel(
  periodStartDate: string,
  periodEndDate: string,
): string {
  return `${periodStartDate} → ${periodEndDate}`;
}

export function getNextDueDate(
  subscriptionStartDate: string,
  asOfIsoDate: string = getTodayIsoDate(),
): string {
  let cycle = 1;
  while (cycle <= 1200) {
    const candidate = addMonthsPreservingAnchor(subscriptionStartDate, cycle);
    if (candidate > asOfIsoDate) {
      return candidate;
    }
    cycle += 1;
  }
  return addMonthsPreservingAnchor(subscriptionStartDate, 1);
}

/**
 * Builds all persisted rolling payment items (paid + materialized pending) plus
 * all unrecorded completed rolling periods (periodEndDate <= asOfIsoDate) for
 * active customers. Never creates pending charges for incomplete periods and
 * never duplicates periods already stored in Supabase.
 */
export function buildRollingPaymentItems(
  customers: readonly Customer[],
  paymentRecords: readonly PaymentRecord[],
  currentMonthlyAmount: number,
  asOfIsoDate: string = getTodayIsoDate(),
): CustomerMonthlyPaymentItem[] {
  const customerById = new Map(customers.map((c) => [c.id, c]));
  const items: CustomerMonthlyPaymentItem[] = [];
  const persistedRollingKeys = new Set<string>();

  for (const record of paymentRecords) {
    if (
      record.periodType !== 'rolling' ||
      !record.periodStartDate ||
      !record.periodEndDate ||
      !record.dueDate
    ) {
      continue;
    }

    const periodKey = `${record.customerId}|${record.periodStartDate}|${record.periodEndDate}`;
    persistedRollingKeys.add(periodKey);

    const customer = customerById.get(record.customerId);
    if (!customer) {
      continue;
    }

    // Materialized pending rows only apply to due periods; paid records always show.
    if (record.status === 'pending' && record.dueDate > asOfIsoDate) {
      continue;
    }

    items.push({
      id: record.id,
      customer,
      periodKey,
      billingKey: record.billingKey,
      billingYear: record.billingYear,
      billingMonth: record.billingMonth,
      periodStartDate: record.periodStartDate,
      periodEndDate: record.periodEndDate,
      dueDate: record.dueDate,
      status: record.status,
      amount: record.amount,
      record,
    });
  }

  if (currentMonthlyAmount > 0) {
    for (const customer of customers) {
      if (customer.status !== 'active' || !customer.subscriptionStartDate) {
        continue;
      }

      let cycle = 1;
      while (cycle <= 1200) {
        const periodStartDate = addMonthsPreservingAnchor(
          customer.subscriptionStartDate,
          cycle - 1,
        );
        const periodEndDate = addMonthsPreservingAnchor(
          customer.subscriptionStartDate,
          cycle,
        );

        if (periodEndDate > asOfIsoDate) {
          break;
        }

        const periodKey = `${customer.id}|${periodStartDate}|${periodEndDate}`;
        if (!persistedRollingKeys.has(periodKey)) {
          const ym = extractYearMonthFromIso(periodEndDate);
          items.push({
            id: `due-${periodKey}`,
            customer,
            periodKey,
            billingKey: ym.billingKey,
            billingYear: ym.year,
            billingMonth: ym.month,
            periodStartDate,
            periodEndDate,
            dueDate: periodEndDate,
            status: 'pending',
            amount: currentMonthlyAmount,
          });
        }

        cycle += 1;
      }
    }
  }

  return items.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'pending' ? -1 : 1;
    }
    if (a.status === 'pending') {
      return a.dueDate.localeCompare(b.dueDate);
    }
    return b.dueDate.localeCompare(a.dueDate);
  });
}

export function computeMonthlyPaymentSummary(
  allRollingItems: readonly CustomerMonthlyPaymentItem[],
  paidRecords: readonly PaymentRecord[],
  activeCustomersCount: number,
  billingYear: number,
  billingMonth: number,
): MonthlyPaymentSummary {
  const billingKey = formatBillingKey(billingYear, billingMonth);

  let paidCount = 0;
  let totalCollected = 0;
  for (const record of paidRecords) {
    if (record.status === 'paid' && record.billingKey === billingKey) {
      paidCount += 1;
      totalCollected += record.amount;
    }
  }

  let pendingCount = 0;
  let totalPendingAmount = 0;
  for (const item of allRollingItems) {
    if (item.status === 'pending') {
      pendingCount += 1;
      totalPendingAmount += item.amount;
    }
  }

  return {
    billingKey,
    billingYear,
    billingMonth,
    totalActiveCustomers: activeCustomersCount,
    paidCount,
    pendingCount,
    totalCollected,
    totalPendingAmount,
  };
}

export function validateGlobalBillingAmount(
  amountText: string,
):
  | { ok: true; settings: BillingSettings }
  | { ok: false; errors: { amount?: string } } {
  const trimmed = amountText.trim();
  const parsedAmount = Number(trimmed);
  if (!trimmed || Number.isNaN(parsedAmount) || !Number.isFinite(parsedAmount)) {
    return {
      ok: false,
      errors: { amount: 'Enter a valid monthly subscription amount.' },
    };
  }

  if (parsedAmount <= 0) {
    return {
      ok: false,
      errors: { amount: 'Monthly subscription amount must be greater than 0.' },
    };
  }

  return {
    ok: true,
    settings: {
      monthlySubscriptionAmount: Math.round(parsedAmount * 100) / 100,
    },
  };
}
