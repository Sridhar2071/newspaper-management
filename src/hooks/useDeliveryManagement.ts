import { useCallback, useMemo, useState } from 'react';

import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import type {
  DeliveryHistoryFilters,
  DeliveryRecord,
  UpsertDeliveryInput,
} from '@/types';
import {
  filterDeliveryHistory,
  getActiveCustomers,
  getActiveCustomersForDeliveryBoy,
  getDeliveryStatsForDate,
  getUnassignedActiveCustomers,
  groupCustomersByArea,
  upsertDeliveryRecord,
} from '@/utils/deliveryUtils';

export function useDeliveryManagement(customerState: CustomerManagementState) {
  const {
    customers,
    deliveryBoys: activeDeliveryBoys,
    allDeliveryBoys,
    loading,
    refreshing,
    error,
    refresh,
    assignDeliveryBoy,
    getCustomerById,
    getDeliveryBoyById,
    addDeliveryBoy,
    updateDeliveryBoy,
    toggleDeliveryBoyStatus,
  } = customerState;

  const [deliveryRecords, setDeliveryRecords] = useState<DeliveryRecord[]>([]);

  const deliveryBoyCounts = useMemo(() => {
    const activeCount = allDeliveryBoys.filter(
      (boy) => boy.isActive !== false,
    ).length;
    return {
      total: allDeliveryBoys.length,
      active: activeCount,
      inactive: allDeliveryBoys.length - activeCount,
    };
  }, [allDeliveryBoys]);

  const activeCustomers = useMemo(
    () => getActiveCustomers(customers),
    [customers],
  );

  const unassignedActiveCustomers = useMemo(
    () => getUnassignedActiveCustomers(customers, activeDeliveryBoys),
    [customers, activeDeliveryBoys],
  );

  const areaGroups = useMemo(
    () => groupCustomersByArea(customers),
    [customers],
  );

  const getAssignedCustomersForBoy = useCallback(
    (deliveryBoyId: string) =>
      getActiveCustomersForDeliveryBoy(customers, deliveryBoyId),
    [customers],
  );

  const getRecordForCustomerDate = useCallback(
    (customerId: string, date: string): DeliveryRecord | undefined =>
      deliveryRecords.find(
        (record) => record.customerId === customerId && record.date === date,
      ),
    [deliveryRecords],
  );

  const markDeliveryStatus = useCallback(
    (input: UpsertDeliveryInput): { wasUpdated: boolean } => {
      let updatedFlag = false;
      setDeliveryRecords((prev) => {
        const result = upsertDeliveryRecord(prev, input);
        updatedFlag = result.wasUpdated;
        return result.records;
      });
      return { wasUpdated: updatedFlag };
    },
    [],
  );

  const getStatsForDate = useCallback(
    (date: string) =>
      getDeliveryStatsForDate(deliveryRecords, activeCustomers, date),
    [deliveryRecords, activeCustomers],
  );

  const getFilteredHistory = useCallback(
    (filters: DeliveryHistoryFilters) =>
      filterDeliveryHistory(deliveryRecords, filters),
    [deliveryRecords],
  );

  const availableHistoryDates = useMemo(() => {
    const unique = new Set(deliveryRecords.map((r) => r.date));
    return Array.from(unique).sort((a, b) => b.localeCompare(a));
  }, [deliveryRecords]);

  return {
    deliveryBoys: allDeliveryBoys,
    activeDeliveryBoys,
    deliveryBoyCounts,
    loading,
    refreshing,
    error,
    refresh,
    activeCustomers,
    unassignedActiveCustomers,
    areaGroups,
    deliveryRecords,
    availableHistoryDates,
    assignDeliveryBoy,
    getCustomerById,
    getDeliveryBoyById,
    getAssignedCustomersForBoy,
    getRecordForCustomerDate,
    markDeliveryStatus,
    getStatsForDate,
    getFilteredHistory,
    addDeliveryBoy,
    updateDeliveryBoy,
    toggleDeliveryBoyStatus,
  };
}

export type DeliveryManagementState = ReturnType<typeof useDeliveryManagement>;
