import type {
  AreaGroupSummary,
  Customer,
  DeliveryBoy,
  DeliveryHistoryFilters,
  DeliveryRecord,
  UpsertDeliveryInput,
} from '@/types';

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) {
    return isoDate;
  }
  const date = new Date(y, m - 1, d + deltaDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getActiveCustomers(customers: readonly Customer[]): Customer[] {
  return customers.filter((customer) => customer.status === 'active');
}

export function getActiveCustomersForDeliveryBoy(
  customers: readonly Customer[],
  deliveryBoyId: string,
): Customer[] {
  return customers.filter(
    (customer) =>
      customer.status === 'active' && customer.deliveryBoyId === deliveryBoyId,
  );
}

export function getUnassignedActiveCustomers(
  customers: readonly Customer[],
  deliveryBoys: readonly DeliveryBoy[],
): Customer[] {
  const validIds = new Set(deliveryBoys.map((boy) => boy.id));
  return customers.filter(
    (customer) =>
      customer.status === 'active' && !validIds.has(customer.deliveryBoyId),
  );
}

export function groupCustomersByArea(
  customers: readonly Customer[],
): AreaGroupSummary[] {
  const map = new Map<string, Customer[]>();

  for (const customer of customers) {
    const areaName = customer.area.trim() || 'Unspecified';
    const existing = map.get(areaName);
    if (existing) {
      existing.push(customer);
    } else {
      map.set(areaName, [customer]);
    }
  }

  return Array.from(map.entries())
    .map(([area, list]) => {
      const activeCount = list.filter((c) => c.status === 'active').length;
      return {
        area,
        totalCount: list.length,
        activeCount,
        inactiveCount: list.length - activeCount,
        customers: list,
      };
    })
    .sort((a, b) => a.area.localeCompare(b.area));
}

/**
 * Inserts or updates the delivery record for (customerId, date).
 * Enforces uniqueness so duplicate records cannot exist for the same customer and date.
 */
export function upsertDeliveryRecord(
  records: readonly DeliveryRecord[],
  input: UpsertDeliveryInput,
): { records: DeliveryRecord[]; wasUpdated: boolean } {
  const cleanedNote =
    input.status === 'missed' ? input.note?.trim() || undefined : undefined;
  const timestamp = new Date().toISOString();

  const existingIndex = records.findIndex(
    (record) =>
      record.customerId === input.customerId && record.date === input.date,
  );

  if (existingIndex !== -1) {
    const updated = records.map((record, index) =>
      index === existingIndex
        ? {
            ...record,
            deliveryBoyId: input.deliveryBoyId,
            status: input.status,
            note: cleanedNote,
            updatedAt: timestamp,
          }
        : record,
    );
    return { records: updated, wasUpdated: true };
  }

  const created: DeliveryRecord = {
    id: `del-${input.date}-${input.customerId}`,
    customerId: input.customerId,
    deliveryBoyId: input.deliveryBoyId,
    date: input.date,
    status: input.status,
    note: cleanedNote,
    updatedAt: timestamp,
  };

  return { records: [created, ...records], wasUpdated: false };
}

export function filterDeliveryHistory(
  records: readonly DeliveryRecord[],
  filters: DeliveryHistoryFilters,
): DeliveryRecord[] {
  const dateFilter = filters.date?.trim();
  const boyFilter = filters.deliveryBoyId?.trim();
  const statusFilter = filters.status ?? 'all';

  return records
    .filter((record) => {
      if (dateFilter && record.date !== dateFilter) {
        return false;
      }
      if (boyFilter && boyFilter !== 'all' && record.deliveryBoyId !== boyFilter) {
        return false;
      }
      if (statusFilter !== 'all' && record.status !== statusFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getDeliveryStatsForDate(
  records: readonly DeliveryRecord[],
  activeCustomers: readonly Customer[],
  date: string,
): { totalActive: number; delivered: number; missed: number; unmarked: number } {
  const activeIds = new Set(activeCustomers.map((c) => c.id));
  const dateRecords = records.filter(
    (r) => r.date === date && activeIds.has(r.customerId),
  );
  const delivered = dateRecords.filter((r) => r.status === 'delivered').length;
  const missed = dateRecords.filter((r) => r.status === 'missed').length;
  const totalActive = activeCustomers.length;

  return {
    totalActive,
    delivered,
    missed,
    unmarked: Math.max(totalActive - delivered - missed, 0),
  };
}
