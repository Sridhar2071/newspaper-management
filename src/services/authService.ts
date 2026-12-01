import * as Linking from 'expo-linking';

import { supabase } from '@/services/supabaseClient';
import type { AuthActionResult, VerifiedAdminProfile } from '@/types';

interface AdminProfileDbRow {
  id: string;
  auth_user_id: string;
  full_name: string;
  agency_name: string;
  role_label: string;
  username: string;
  phone: string;
}

const GENERIC_LOGIN_ERROR = 'Invalid email or password.';
const ACCESS_DENIED_ERROR =
  'Access denied. This account is not authorized as the Agency Admin.';

export type AdminProfileLookupResult =
  | { ok: true; profile: VerifiedAdminProfile }
  | { ok: false; reason: 'missing_or_mismatched' | 'query_error'; error: string };

function mapAdminProfileQueryError(error: {
  code?: string;
  message?: string;
}): string {
  const code = (error.code ?? '').toUpperCase();
  const message = (error.message ?? '').toLowerCase();

  if (code === '42501' || message.includes('permission denied')) {
    return 'Unable to verify Admin profile due to database table permissions.';
  }

  if (
    code === '42703' ||
    code === 'PGRST204' ||
    message.includes('column') ||
    message.includes('schema cache')
  ) {
    return 'Unable to verify Admin profile because the database schema does not match the app.';
  }

  if (
    message.includes('network') ||
    message.includes('fetch') ||
    message.includes('timeout')
  ) {
    return 'Unable to verify Admin profile. Check your network connection and try again.';
  }

  return 'Unable to verify Admin profile right now due to a database error.';
}

function mapAdminProfile(row: AdminProfileDbRow): VerifiedAdminProfile {
  return {
    id: row.id,
    authUserId: row.auth_user_id,
    fullName: row.full_name,
    agencyName: row.agency_name,
    roleLabel: row.role_label,
    username: row.username,
    phone: row.phone,
  };
}

function mapRecoveryExchangeError(rawMessage: string | undefined): string {
  const normalized = (rawMessage ?? '').toLowerCase();

  if (
    normalized.includes('code verifier') ||
    normalized.includes('pkce') ||
    normalized.includes('verifier')
  ) {
    return 'Open the password reset link on the same device where you requested it, or request a new reset link.';
  }

  if (normalized.includes('expired') || normalized.includes('otp_expired')) {
    return 'This password reset link has expired. Please request a new reset link.';
  }

  if (
    normalized.includes('network') ||
    normalized.includes('fetch') ||
    normalized.includes('timeout')
  ) {
    return 'Unable to verify the reset link. Check your network connection and try again.';
  }

  return 'This password reset link is invalid or has already been used. Please request a new reset link.';
}

function mapPasswordUpdateError(rawMessage: string | undefined): string {
  const normalized = (rawMessage ?? '').toLowerCase();

  if (
    normalized.includes('different from the old password') ||
    normalized.includes('same_password') ||
    normalized.includes('same password')
  ) {
    return 'New password must be different from your current password.';
  }

  if (
    normalized.includes('session') ||
    normalized.includes('expired') ||
    normalized.includes('jwt') ||
    normalized.includes('not authenticated')
  ) {
    return 'Your password reset session has expired. Please request a new reset link.';
  }

  if (
    normalized.includes('weak') ||
    normalized.includes('at least') ||
    normalized.includes('characters') ||
    normalized.includes('uppercase') ||
    normalized.includes('lowercase') ||
    normalized.includes('symbol') ||
    normalized.includes('special') ||
    normalized.includes('digit') ||
    normalized.includes('should contain')
  ) {
    return 'Password does not meet security requirements. Use at least 8 characters including uppercase and lowercase letters, a number, and a special character if required.';
  }

  if (
    normalized.includes('network') ||
    normalized.includes('fetch') ||
    normalized.includes('timeout')
  ) {
    return 'Unable to update your password right now. Check your network and try again.';
  }

  return 'Unable to update your password. Please try again or request a new reset link.';
}

export async function fetchVerifiedAdminProfile(
  authUserId: string,
): Promise<AdminProfileLookupResult> {
  try {
    const { data, error } = await supabase
      .from('admin_profiles')
      .select('id, auth_user_id, full_name, agency_name, role_label, username, phone')
      .eq('auth_user_id', authUserId)
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        reason: 'query_error',
        error: mapAdminProfileQueryError(error),
      };
    }

    if (!data) {
      return {
        ok: false,
        reason: 'missing_or_mismatched',
        error: ACCESS_DENIED_ERROR,
      };
    }

    const row = data as AdminProfileDbRow;
    if (row.auth_user_id !== authUserId) {
      return {
        ok: false,
        reason: 'missing_or_mismatched',
        error: ACCESS_DENIED_ERROR,
      };
    }

    return { ok: true, profile: mapAdminProfile(row) };
  } catch {
    return {
      ok: false,
      reason: 'query_error',
      error: 'Unable to verify Admin profile. Check your network connection and try again.',
    };
  }
}

export async function signInAdminWithEmail(
  emailInput: string,
  password: string,
): Promise<
  | { ok: true; profile: VerifiedAdminProfile }
  | { ok: false; error: string }
> {
  const email = emailInput.trim().toLowerCase();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session?.user) {
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }

  const lookup = await fetchVerifiedAdminProfile(data.session.user.id);
  if (!lookup.ok) {
    await supabase.auth.signOut().catch(() => {});
    return { ok: false, error: lookup.error };
  }

  return { ok: true, profile: lookup.profile };
}

export async function restoreVerifiedAdminSession(): Promise<VerifiedAdminProfile | null> {
  const { data, error } = await supabase.auth.getSession();
  const userId = data.session?.user?.id;

  if (error || !userId) {
    return null;
  }

  const lookup = await fetchVerifiedAdminProfile(userId);
  if (!lookup.ok) {
    await supabase.auth.signOut().catch(() => {});
    return null;
  }

  return lookup.profile;
}

export async function requestAdminPasswordReset(
  emailInput: string,
): Promise<AuthActionResult> {
  const email = emailInput.trim().toLowerCase();
  const redirectTo = Linking.createURL('reset-password');

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      const normalized = error.message.toLowerCase();
      if (error.status === 429 || normalized.includes('rate limit')) {
        return {
          ok: false,
          error: 'Too many reset requests. Please wait a minute before trying again.',
        };
      }
      if (normalized.includes('network') || normalized.includes('fetch')) {
        return {
          ok: false,
          error: 'Unable to connect right now. Check your network and try again.',
        };
      }
    }

    // Never reveal whether an account exists for the supplied email address.
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Unable to send a reset link right now. Check your network and try again.',
    };
  }
}

export async function exchangeRecoveryCodeForVerifiedAdmin(
  code: string,
): Promise<
  | { ok: true; profile: VerifiedAdminProfile }
  | { ok: false; error: string }
> {
  try {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.session?.user) {
      return {
        ok: false,
        error: mapRecoveryExchangeError(error?.message),
      };
    }

    const lookup = await fetchVerifiedAdminProfile(data.session.user.id);
    if (!lookup.ok) {
      await supabase.auth.signOut().catch(() => {});
      return { ok: false, error: lookup.error };
    }

    return { ok: true, profile: lookup.profile };
  } catch {
    return {
      ok: false,
      error: 'Unable to verify the reset link. Check your network connection and try again.',
    };
  }
}

export async function updateVerifiedAdminPassword(
  newPassword: string,
): Promise<
  | { ok: true; profile: VerifiedAdminProfile }
  | { ok: false; error: string }
> {
  try {
    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;

    if (sessionError || !userId) {
      return {
        ok: false,
        error: 'Your password reset session has expired. Please request a new reset link.',
      };
    }

    const verifiedLookup = await fetchVerifiedAdminProfile(userId);
    if (!verifiedLookup.ok) {
      await supabase.auth.signOut().catch(() => {});
      return { ok: false, error: verifiedLookup.error };
    }

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error || !data.user) {
      return {
        ok: false,
        error: mapPasswordUpdateError(error?.message),
      };
    }

    const refreshedLookup = await fetchVerifiedAdminProfile(data.user.id);
    if (!refreshedLookup.ok) {
      await supabase.auth.signOut().catch(() => {});
      return { ok: false, error: refreshedLookup.error };
    }

    return { ok: true, profile: refreshedLookup.profile };
  } catch {
    return {
      ok: false,
      error: 'Unable to update your password right now. Check your network and try again.',
    };
  }
}

export async function signOutAdmin(): Promise<void> {
  await supabase.auth.signOut();
}
