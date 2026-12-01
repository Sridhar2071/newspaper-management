import { useCallback, useEffect, useRef, useState } from 'react';

import {
  fetchCustomerPortalDashboard,
  restoreCustomerPortalSession,
  signInCustomerWithMobile,
  signOutCustomerPortal,
} from '@/services/customerPortalService';
import type { AuthActionResult, CustomerPortalSession } from '@/types';

export function useCustomerAuth(adminIsAuthenticated: boolean) {
  const [customerSession, setCustomerSession] =
    useState<CustomerPortalSession | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (adminIsAuthenticated) {
      return;
    }

    let active = true;
    void (async () => {
      try {
        const restored = await restoreCustomerPortalSession();
        if (active && mountedRef.current) {
          setCustomerSession(restored);
        }
      } finally {
        if (active && mountedRef.current) {
          setRestoring(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [adminIsAuthenticated]);

  const signInCustomer = useCallback(
    async (mobile: string, password: string): Promise<AuthActionResult> => {
      setError(null);
      const result = await signInCustomerWithMobile(mobile, password);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      if (mountedRef.current) {
        setCustomerSession(result.session);
      }
      return { ok: true };
    },
    [],
  );

  const refreshDashboard = useCallback(async () => {
    if (!customerSession) {
      return;
    }

    setRefreshing(true);
    setError(null);
    try {
      const result = await fetchCustomerPortalDashboard(
        customerSession.sessionToken,
      );
      if (!mountedRef.current) {
        return;
      }
      if (!result.ok) {
        if (result.expired) {
          await signOutCustomerPortal(customerSession.sessionToken);
          setCustomerSession(null);
        } else {
          setError(result.error);
        }
        return;
      }

      setCustomerSession((prev) =>
        prev
          ? {
              ...prev,
              ...result.summary,
            }
          : null,
      );
    } finally {
      if (mountedRef.current) {
        setRefreshing(false);
      }
    }
  }, [customerSession]);

  const signOutCustomer = useCallback(async () => {
    const token = customerSession?.sessionToken ?? null;
    await signOutCustomerPortal(token);
    if (mountedRef.current) {
      setCustomerSession(null);
      setError(null);
    }
  }, [customerSession?.sessionToken]);

  return {
    customerSession: adminIsAuthenticated ? null : customerSession,
    restoringCustomerSession: adminIsAuthenticated ? false : restoring,
    refreshingCustomerDashboard: refreshing,
    customerDashboardError: error,
    signInCustomer,
    refreshCustomerDashboard: refreshDashboard,
    signOutCustomer,
  };
}
