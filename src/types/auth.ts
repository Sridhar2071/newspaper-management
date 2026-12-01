export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export type RecoveryStatus = 'idle' | 'processing' | 'ready';

export interface VerifiedAdminProfile {
  id: string;
  authUserId: string;
  fullName: string;
  agencyName: string;
  roleLabel: string;
  username: string;
  phone: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export interface CustomerPortalSummary {
  customerId: string;
  fullName: string;
  paidMonthsCount: number;
  pendingMonthsCount: number;
}

export interface CustomerPortalSession extends CustomerPortalSummary {
  sessionToken: string;
}

export interface CustomerCredentialStatus {
  customerId: string;
  hasCredentials: boolean;
  isEnabled: boolean;
  lastLoginAt: string | null;
  updatedAt: string | null;
}

export interface SubscriptionRequestResult {
  ok: boolean;
  error?: string;
  requestId?: string;
  requestedDate?: string;
}
