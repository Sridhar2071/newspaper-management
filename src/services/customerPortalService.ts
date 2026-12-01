import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { supabase } from '@/services/supabaseClient';
import type {
  AuthActionResult,
  CustomerCredentialStatus,
  CustomerPortalSession,
  CustomerPortalSummary,
  SubscriptionRequestResult,
} from '@/types';
import { isValidIndianMobile } from '@/utils/customerValidation';

const CUSTOMER_TOKEN_STORAGE_KEY = 'newspaper_customer_session_token';

interface CustomerLoginRpcRow {
  session_token: string;
  customer_id: string;
  full_name: string;
  paid_months_count: number;
  pending_months_count: number;
}

interface CustomerDashboardRpcRow {
  customer_id: string;
  full_name: string;
  paid_months_count: number;
  pending_months_count: number;
}

interface CustomerCredentialRpcRow {
  customer_id: string;
  is_enabled: boolean;
  last_login_at: string | null;
  updated_at: string | null;
}

async function readStoredCustomerToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(CUSTOMER_TOKEN_STORAGE_KEY);
  }
  return SecureStore.getItemAsync(CUSTOMER_TOKEN_STORAGE_KEY);
}

async function saveStoredCustomerToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CUSTOMER_TOKEN_STORAGE_KEY, token);
    }
    return;
  }
  await SecureStore.setItemAsync(CUSTOMER_TOKEN_STORAGE_KEY, token);
}

async function clearStoredCustomerToken(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CUSTOMER_TOKEN_STORAGE_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(CUSTOMER_TOKEN_STORAGE_KEY);
}

function mapPortalRpcError(
  error: { code?: string; message?: string } | null | undefined,
  fallback: string,
): string {
  const code = (error?.code ?? '').toUpperCase();
  const msg = (error?.message ?? '').trim();
  const lower = msg.toLowerCase();

  if (
    code === 'PGRST202' ||
    code === '42883' ||
    lower.includes('could not find the function') ||
    lower.includes('does not exist')
  ) {
    return 'Database migration required: apply 202612010002_customer_login_and_requests.sql to enable Customer Login and public requests.';
  }

  if (code === '42501') {
    return msg || 'Invalid credentials or expired session.';
  }

  if (code === '23505' || code === '22023' || code === 'P0002') {
    return msg || fallback;
  }

  if (lower.includes('network') || lower.includes('fetch') || lower.includes('timeout')) {
    return 'Unable to connect right now. Check your network and try again.';
  }

  return msg || fallback;
}

export async function submitCustomerSubscriptionRequest(
  fullNameInput: string,
  mobileInput: string,
): Promise<SubscriptionRequestResult> {
  const fullName = fullNameInput.trim();
  const mobile = mobileInput.trim();

  if (fullName.length < 2) {
    return { ok: false, error: 'Full name must be at least 2 characters.' };
  }

  if (!isValidIndianMobile(mobile)) {
    return {
      ok: false,
      error: 'Enter a valid 10-digit Indian mobile number starting with 6-9.',
    };
  }

  try {
    const { data, error } = await supabase.rpc(
      'public_submit_registration_request',
      {
        p_full_name: fullName,
        p_mobile_number: mobile,
      },
    );

    if (error) {
      return {
        ok: false,
        error: mapPortalRpcError(
          error,
          'Unable to submit subscription request.',
        ),
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    return {
      ok: true,
      requestId: row?.id,
      requestedDate: row?.requested_date,
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to submit subscription request right now. Check your network and try again.',
    };
  }
}

export async function signInCustomerWithMobile(
  mobileInput: string,
  password: string,
): Promise<
  | { ok: true; session: CustomerPortalSession }
  | { ok: false; error: string }
> {
  const mobile = mobileInput.trim();

  if (!isValidIndianMobile(mobile)) {
    return {
      ok: false,
      error: 'Enter a valid 10-digit mobile number starting with 6-9.',
    };
  }

  if (!password || password.trim().length === 0) {
    return { ok: false, error: 'Enter your password.' };
  }

  try {
    const { data, error } = await supabase.rpc('customer_login', {
      p_mobile_number: mobile,
      p_password: password,
    });

    if (error) {
      return {
        ok: false,
        error: mapPortalRpcError(error, 'Invalid mobile number or password.'),
      };
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | CustomerLoginRpcRow
      | undefined;

    if (!row?.session_token || !row.customer_id) {
      return { ok: false, error: 'Invalid mobile number or password.' };
    }

    await saveStoredCustomerToken(row.session_token);

    return {
      ok: true,
      session: {
        sessionToken: row.session_token,
        customerId: row.customer_id,
        fullName: row.full_name,
        paidMonthsCount: Number(row.paid_months_count ?? 0),
        pendingMonthsCount: Number(row.pending_months_count ?? 0),
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to sign in right now. Check your network and try again.',
    };
  }
}

export async function fetchCustomerPortalDashboard(
  sessionToken: string,
): Promise<
  | { ok: true; summary: CustomerPortalSummary }
  | { ok: false; expired: boolean; error: string }
> {
  try {
    const { data, error } = await supabase.rpc('customer_get_dashboard', {
      p_session_token: sessionToken,
    });

    if (error) {
      const code = (error.code ?? '').toUpperCase();
      return {
        ok: false,
        expired: code === '42501',
        error: mapPortalRpcError(error, 'Unable to load customer summary.'),
      };
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | CustomerDashboardRpcRow
      | undefined;

    if (!row?.customer_id) {
      return {
        ok: false,
        expired: true,
        error: 'Session expired. Please sign in again.',
      };
    }

    return {
      ok: true,
      summary: {
        customerId: row.customer_id,
        fullName: row.full_name,
        paidMonthsCount: Number(row.paid_months_count ?? 0),
        pendingMonthsCount: Number(row.pending_months_count ?? 0),
      },
    };
  } catch {
    return {
      ok: false,
      expired: false,
      error: 'Unable to refresh customer summary. Check your network and try again.',
    };
  }
}

export async function restoreCustomerPortalSession(): Promise<CustomerPortalSession | null> {
  const token = await readStoredCustomerToken().catch(() => null);
  if (!token) {
    return null;
  }

  const result = await fetchCustomerPortalDashboard(token);
  if (!result.ok) {
    if (result.expired) {
      await clearStoredCustomerToken().catch(() => {});
    }
    return null;
  }

  return {
    sessionToken: token,
    ...result.summary,
  };
}

export async function signOutCustomerPortal(
  sessionToken?: string | null,
): Promise<void> {
  const token = sessionToken ?? (await readStoredCustomerToken().catch(() => null));
  if (token) {
    try {
      await supabase.rpc('customer_logout', { p_session_token: token });
    } catch {
      // Clear local session token even if network logout fails.
    }
  }
  await clearStoredCustomerToken().catch(() => {});
}

export async function fetchCustomerCredentialStatuses(): Promise<{
  supported: boolean;
  byCustomerId: Record<string, CustomerCredentialStatus>;
}> {
  try {
    const { data, error } = await supabase
      .from('customer_accounts')
      .select('customer_id, is_enabled, last_login_at, updated_at');

    if (error) {
      return { supported: false, byCustomerId: {} };
    }

    const byCustomerId: Record<string, CustomerCredentialStatus> = {};
    for (const row of (data ?? []) as CustomerCredentialRpcRow[]) {
      byCustomerId[row.customer_id] = {
        customerId: row.customer_id,
        hasCredentials: true,
        isEnabled: row.is_enabled !== false,
        lastLoginAt: row.last_login_at,
        updatedAt: row.updated_at,
      };
    }
    return { supported: true, byCustomerId };
  } catch {
    return { supported: false, byCustomerId: {} };
  }
}

export async function adminSetCustomerCredentialsInDb(
  customerId: string,
  password: string | null,
  isEnabled: boolean,
): Promise<
  | { ok: true; data: CustomerCredentialStatus }
  | { ok: false; error: string }
> {
  if (password !== null) {
    if (password.trim().length === 0) {
      return {
        ok: false,
        error: 'Customer login password cannot be empty or whitespace only.',
      };
    }

    if (password.length < 6) {
      return {
        ok: false,
        error: 'Customer login password must be at least 6 characters.',
      };
    }
  }

  try {
    const { data, error } = await supabase.rpc('admin_set_customer_credentials', {
      p_customer_id: customerId,
      p_password: password,
      p_is_enabled: isEnabled,
    });

    if (error) {
      return {
        ok: false,
        error: mapPortalRpcError(
          error,
          'Unable to save customer login credentials.',
        ),
      };
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | CustomerCredentialRpcRow
      | undefined;

    if (!row) {
      return {
        ok: false,
        error: 'Unexpected response while saving customer login credentials.',
      };
    }

    return {
      ok: true,
      data: {
        customerId: row.customer_id,
        hasCredentials: true,
        isEnabled: row.is_enabled !== false,
        lastLoginAt: row.last_login_at,
        updatedAt: row.updated_at,
      },
    };
  } catch {
    return {
      ok: false,
      error: 'Unable to save customer login credentials right now.',
    };
  }
}

export type CustomerPortalActionResult = AuthActionResult;
