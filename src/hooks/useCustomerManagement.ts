import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  adminSetCustomerCredentialsInDb,
  fetchCustomerCredentialStatuses,
} from '@/services/customerPortalService';
import {
  approveRegistrationRequest,
  createCustomerWithAssignment,
  createDeliveryBoyInDb,
  fetchCustomerModuleSnapshot,
  reassignCustomerDeliveryBoy,
  rejectRegistrationRequest,
  type ServiceResult,
  setDeliveryBoyStatusInDb,
  updateCustomerStatusInDb,
  updateCustomerWithAssignment,
  updateDeliveryBoyInDb,
} from '@/services/customerService';
import type {
  AuthActionResult,
  Customer,
  CustomerCredentialStatus,
  CustomerFormValues,
  CustomerRegistrationRequest,
  DeliveryBoy,
  DeliveryBoyFormValues,
} from '@/types';

interface UseCustomerManagementOptions {
  isAuthenticated?: boolean;
  adminProfileId?: string | null;
}

const EMPTY_CUSTOMERS: Customer[] = [];
const EMPTY_REQUESTS: CustomerRegistrationRequest[] = [];
const EMPTY_DELIVERY_BOYS: readonly DeliveryBoy[] = [];
const EMPTY_CREDENTIAL_STATUSES: Record<string, CustomerCredentialStatus> = {};

export function useCustomerManagement(
  options: UseCustomerManagementOptions = {},
) {
  const { isAuthenticated = false, adminProfileId = null } = options;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [requests, setRequests] = useState<CustomerRegistrationRequest[]>([]);
  const [allDeliveryBoys, setAllDeliveryBoys] = useState<readonly DeliveryBoy[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [monthlySubscriptionAmount, setMonthlySubscriptionAmount] = useState<
    number | null
  >(null);
  const [billingSyncVersion, setBillingSyncVersion] = useState(0);
  const [credentialStatusesByCustomerId, setCredentialStatusesByCustomerId] =
    useState<Record<string, CustomerCredentialStatus>>({});
  const [credentialsFeatureAvailable, setCredentialsFeatureAvailable] =
    useState(false);

  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);
  const customersRef = useRef<Customer[]>([]);
  const allDeliveryBoysRef = useRef<readonly DeliveryBoy[]>([]);
  const primaryRouteByBoyRef = useRef<Record<string, string | null>>({});
  const monthlyAmountRef = useRef<number | null>(null);
  const assignSeqByCustomerRef = useRef<Record<string, number>>({});

  const visibleCustomers = isAuthenticated ? customers : EMPTY_CUSTOMERS;
  const visibleRequests = isAuthenticated ? requests : EMPTY_REQUESTS;
  const visibleAllDeliveryBoys = isAuthenticated
    ? allDeliveryBoys
    : EMPTY_DELIVERY_BOYS;
  const visibleMonthlySubscriptionAmount = isAuthenticated
    ? monthlySubscriptionAmount
    : null;
  const visibleCredentialStatuses = isAuthenticated
    ? credentialStatusesByCustomerId
    : EMPTY_CREDENTIAL_STATUSES;
  const visibleCredentialsFeatureAvailable = isAuthenticated
    ? credentialsFeatureAvailable
    : false;
  const visibleError = isAuthenticated ? error : null;
  const visibleLoading = isAuthenticated ? loading : false;
  const visibleRefreshing = isAuthenticated ? refreshing : false;

  useEffect(() => {
    customersRef.current = visibleCustomers;
    allDeliveryBoysRef.current = visibleAllDeliveryBoys;
  }, [visibleCustomers, visibleAllDeliveryBoys]);

  const deliveryBoys = useMemo(
    () => visibleAllDeliveryBoys.filter((boy) => boy.isActive !== false),
    [visibleAllDeliveryBoys],
  );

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
        const [result, credResult] = await Promise.all([
          fetchCustomerModuleSnapshot(),
          fetchCustomerCredentialStatuses(),
        ]);
        if (!mountedRef.current || fetchSeqRef.current !== seq) {
          return;
        }

        if (!result.ok) {
          setError(result.error);
          return;
        }

        primaryRouteByBoyRef.current = result.data.primaryRouteIdByBoyId;
        monthlyAmountRef.current = result.data.monthlySubscriptionAmount;
        setMonthlySubscriptionAmount(result.data.monthlySubscriptionAmount);
        setAllDeliveryBoys(result.data.allDeliveryBoys);
        setCustomers(result.data.customers);
        setRequests(result.data.requests);
        setCredentialsFeatureAvailable(credResult.supported);
        setCredentialStatusesByCustomerId(credResult.byCustomerId);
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
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      fetchSeqRef.current += 1;
      primaryRouteByBoyRef.current = {};
      assignSeqByCustomerRef.current = {};
      monthlyAmountRef.current = null;
      return;
    }

    let active = true;
    const seq = ++fetchSeqRef.current;

    void (async () => {
      try {
        const [result, credResult] = await Promise.all([
          fetchCustomerModuleSnapshot(),
          fetchCustomerCredentialStatuses(),
        ]);
        if (!active || !mountedRef.current || fetchSeqRef.current !== seq) {
          return;
        }

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setError(null);
        primaryRouteByBoyRef.current = result.data.primaryRouteIdByBoyId;
        monthlyAmountRef.current = result.data.monthlySubscriptionAmount;
        setMonthlySubscriptionAmount(result.data.monthlySubscriptionAmount);
        setAllDeliveryBoys(result.data.allDeliveryBoys);
        setCustomers(result.data.customers);
        setRequests(result.data.requests);
        setCredentialsFeatureAvailable(credResult.supported);
        setCredentialStatusesByCustomerId(credResult.byCustomerId);
      } finally {
        if (active && mountedRef.current && fetchSeqRef.current === seq) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const refresh = useCallback(async () => {
    await loadSnapshot('refresh');
  }, [loadSnapshot]);

  const getDeliveryBoyById = useCallback(
    (deliveryBoyId: string): DeliveryBoy | undefined =>
      visibleAllDeliveryBoys.find((boy) => boy.id === deliveryBoyId),
    [visibleAllDeliveryBoys],
  );

  const getCustomerById = useCallback(
    (customerId: string): Customer | undefined =>
      visibleCustomers.find((customer) => customer.id === customerId),
    [visibleCustomers],
  );

  const addCustomer = useCallback(
    async (values: CustomerFormValues): Promise<ServiceResult<Customer>> => {
      const monthlyRate = monthlyAmountRef.current;
      if (monthlyRate === null || !Number.isFinite(monthlyRate) || monthlyRate <= 0) {
        return {
          ok: false,
          error:
            'Monthly subscription rate is not loaded. Refresh customer data and try again.',
        };
      }

      const result = await createCustomerWithAssignment(values, monthlyRate);
      if (result.ok && mountedRef.current) {
        setCustomers((prev) => [result.data, ...prev]);
      }
      return result;
    },
    [],
  );

  const updateCustomer = useCallback(
    async (
      customerId: string,
      values: CustomerFormValues,
    ): Promise<ServiceResult<Customer>> => {
      const monthlyRate = monthlyAmountRef.current;
      if (monthlyRate === null || !Number.isFinite(monthlyRate) || monthlyRate <= 0) {
        return {
          ok: false,
          error:
            'Monthly subscription rate is not loaded. Refresh customer data and try again.',
        };
      }

      const result = await updateCustomerWithAssignment(
        customerId,
        values,
        monthlyRate,
      );
      if (result.ok && mountedRef.current) {
        setCustomers((prev) =>
          prev.map((customer) =>
            customer.id === customerId ? result.data : customer,
          ),
        );
        setBillingSyncVersion((v) => v + 1);
      }
      return result;
    },
    [],
  );

  const assignDeliveryBoy = useCallback(
    async (
      customerId: string,
      deliveryBoyId: string,
    ): Promise<AuthActionResult> => {
      const targetBoy = allDeliveryBoysRef.current.find(
        (boy) => boy.id === deliveryBoyId,
      );
      if (targetBoy && targetBoy.isActive === false) {
        return {
          ok: false,
          error: 'Inactive delivery boys cannot be assigned to customers.',
        };
      }

      const nextAssignSeq =
        (assignSeqByCustomerRef.current[customerId] ?? 0) + 1;
      assignSeqByCustomerRef.current[customerId] = nextAssignSeq;

      const deliveryRouteId =
        primaryRouteByBoyRef.current[deliveryBoyId] ?? null;
      const result = await reassignCustomerDeliveryBoy(
        customerId,
        deliveryBoyId,
        deliveryRouteId,
      );

      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      if (
        mountedRef.current &&
        assignSeqByCustomerRef.current[customerId] === nextAssignSeq
      ) {
        setCustomers((prev) =>
          prev.map((customer) =>
            customer.id === customerId
              ? { ...customer, deliveryBoyId: result.data }
              : customer,
          ),
        );
      }

      return { ok: true };
    },
    [],
  );

  const toggleCustomerStatus = useCallback(
    async (customerId: string): Promise<AuthActionResult> => {
      const target = customersRef.current.find(
        (customer) => customer.id === customerId,
      );
      if (!target) {
        return { ok: false, error: 'Customer record not found.' };
      }

      const nextStatus = target.status === 'active' ? 'inactive' : 'active';
      if (nextStatus === 'active') {
        const assignedBoy = allDeliveryBoysRef.current.find(
          (boy) => boy.id === target.deliveryBoyId,
        );
        if (!assignedBoy || assignedBoy.isActive === false) {
          return {
            ok: false,
            error:
              'Assigned delivery boy is inactive or missing. Reassign an active delivery boy before reactivating this customer.',
          };
        }
      }
      const result = await updateCustomerStatusInDb(customerId, nextStatus);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      if (mountedRef.current) {
        setCustomers((prev) =>
          prev.map((customer) =>
            customer.id === customerId
              ? { ...customer, status: result.data }
              : customer,
          ),
        );
      }

      return { ok: true };
    },
    [],
  );

  const approveRequest = useCallback(
    async (
      requestId: string,
      deliveryBoyId: string,
      subscriptionStartDate?: string,
    ): Promise<ServiceResult<Customer>> => {
      const monthlyRate = monthlyAmountRef.current;
      if (monthlyRate === null || !Number.isFinite(monthlyRate) || monthlyRate <= 0) {
        return {
          ok: false,
          error:
            'Monthly subscription rate is not loaded. Refresh customer data and try again.',
        };
      }

      const result = await approveRegistrationRequest(
        requestId,
        deliveryBoyId,
        monthlyRate,
        subscriptionStartDate,
      );
      if (result.ok && mountedRef.current) {
        setCustomers((prev) => [result.data, ...prev]);
        setRequests((prev) => prev.filter((req) => req.id !== requestId));
        setBillingSyncVersion((v) => v + 1);
      }
      return result;
    },
    [],
  );

  const rejectRequest = useCallback(
    async (requestId: string): Promise<AuthActionResult> => {
      const result = await rejectRegistrationRequest(requestId, adminProfileId);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      if (mountedRef.current) {
        setRequests((prev) => prev.filter((req) => req.id !== requestId));
      }
      return { ok: true };
    },
    [adminProfileId],
  );

  const addDeliveryBoy = useCallback(
    async (values: DeliveryBoyFormValues): Promise<ServiceResult<DeliveryBoy>> => {
      const result = await createDeliveryBoyInDb(values);
      if (result.ok && mountedRef.current) {
        setAllDeliveryBoys((prev) =>
          [...prev, result.data].sort((a, b) => a.name.localeCompare(b.name)),
        );
        await loadSnapshot('refresh');
      }
      return result;
    },
    [loadSnapshot],
  );

  const updateDeliveryBoy = useCallback(
    async (
      deliveryBoyId: string,
      values: Pick<DeliveryBoyFormValues, 'name' | 'phone'>,
    ): Promise<ServiceResult<DeliveryBoy>> => {
      const existing = allDeliveryBoysRef.current.find(
        (boy) => boy.id === deliveryBoyId,
      );
      const result = await updateDeliveryBoyInDb(
        deliveryBoyId,
        values,
        existing?.routeName ?? 'No active route assigned',
      );
      if (result.ok && mountedRef.current) {
        setAllDeliveryBoys((prev) =>
          prev
            .map((boy) => (boy.id === deliveryBoyId ? result.data : boy))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
        await loadSnapshot('refresh');
      }
      return result;
    },
    [loadSnapshot],
  );

  const toggleDeliveryBoyStatus = useCallback(
    async (deliveryBoyId: string): Promise<ServiceResult<DeliveryBoy>> => {
      const existing = allDeliveryBoysRef.current.find(
        (boy) => boy.id === deliveryBoyId,
      );
      if (!existing) {
        return { ok: false, error: 'Delivery boy record not found.' };
      }

      const nextIsActive = existing.isActive === false;
      const result = await setDeliveryBoyStatusInDb(
        deliveryBoyId,
        nextIsActive,
        existing.routeName,
      );
      if (result.ok && mountedRef.current) {
        setAllDeliveryBoys((prev) =>
          prev.map((boy) => (boy.id === deliveryBoyId ? result.data : boy)),
        );
        await loadSnapshot('refresh');
      }
      return result;
    },
    [loadSnapshot],
  );

  const setCustomerCredentials = useCallback(
    async (
      customerId: string,
      password: string | null,
      isEnabled: boolean,
    ): Promise<ServiceResult<CustomerCredentialStatus>> => {
      const result = await adminSetCustomerCredentialsInDb(
        customerId,
        password,
        isEnabled,
      );
      if (result.ok && mountedRef.current) {
        setCredentialsFeatureAvailable(true);
        setCredentialStatusesByCustomerId((prev) => ({
          ...prev,
          [customerId]: result.data,
        }));
      }
      return result;
    },
    [],
  );

  const counts = useMemo(() => {
    const activeCount = visibleCustomers.filter(
      (c) => c.status === 'active',
    ).length;
    const inactiveCount = visibleCustomers.length - activeCount;
    return {
      total: visibleCustomers.length,
      active: activeCount,
      inactive: inactiveCount,
      pendingRequests: visibleRequests.length,
    };
  }, [visibleCustomers, visibleRequests]);

  return {
    isAuthenticated,
    customers: visibleCustomers,
    requests: visibleRequests,
    deliveryBoys,
    allDeliveryBoys: visibleAllDeliveryBoys,
    monthlySubscriptionAmount: visibleMonthlySubscriptionAmount,
    billingSyncVersion,
    credentialStatusesByCustomerId: visibleCredentialStatuses,
    credentialsFeatureAvailable: visibleCredentialsFeatureAvailable,
    counts,
    loading: visibleLoading,
    refreshing: visibleRefreshing,
    error: visibleError,
    refresh,
    getDeliveryBoyById,
    getCustomerById,
    addCustomer,
    updateCustomer,
    assignDeliveryBoy,
    toggleCustomerStatus,
    approveRequest,
    rejectRequest,
    addDeliveryBoy,
    updateDeliveryBoy,
    toggleDeliveryBoyStatus,
    setCustomerCredentials,
  };
}

export type CustomerManagementState = ReturnType<typeof useCustomerManagement>;
