import { useCallback, useEffect, useRef, useState } from 'react';
import * as Linking from 'expo-linking';

import {
  exchangeRecoveryCodeForVerifiedAdmin,
  fetchVerifiedAdminProfile,
  requestAdminPasswordReset,
  restoreVerifiedAdminSession,
  signInAdminWithEmail,
  signOutAdmin,
  updateVerifiedAdminPassword,
} from '@/services/authService';
import { supabase } from '@/services/supabaseClient';
import type {
  AuthActionResult,
  AuthStatus,
  RecoveryStatus,
  VerifiedAdminProfile,
} from '@/types';
import { parseRecoveryLink, type ParsedRecoveryLink } from '@/utils/recoveryLink';

const RESEND_COOLDOWN_SECONDS = 60;

export function useAdminAuth() {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [adminProfile, setAdminProfile] = useState<VerifiedAdminProfile | null>(
    null,
  );
  const [recoveryStatus, setRecoveryStatus] = useState<RecoveryStatus>('idle');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);

  const mountedRef = useRef(true);
  const seqRef = useRef(0);
  const initialRestoreDoneRef = useRef(false);
  const manualSignInInFlightRef = useRef(false);
  const recoveryInFlightRef = useRef(false);
  const recoveryStatusRef = useRef<RecoveryStatus>('idle');
  const handledLinksRef = useRef<Set<string>>(new Set());
  const cooldownEndAtRef = useRef<number | null>(null);

  const setRecoveryState = useCallback((next: RecoveryStatus) => {
    recoveryStatusRef.current = next;
    setRecoveryStatus(next);
  }, []);

  const clearRecoveryError = useCallback(() => {
    setRecoveryError(null);
  }, []);

  useEffect(() => {
    if (resendCooldownSeconds <= 0) {
      cooldownEndAtRef.current = null;
      return;
    }

    const timerId = setTimeout(() => {
      const endAt = cooldownEndAtRef.current;
      if (!endAt) {
        setResendCooldownSeconds(0);
        return;
      }
      const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setResendCooldownSeconds(remaining);
    }, 1000);

    return () => clearTimeout(timerId);
  }, [resendCooldownSeconds]);

  const processParsedRecoveryLink = useCallback(
    async (parsed: Exclude<ParsedRecoveryLink, { kind: 'ignore' }>) => {
      if (parsed.kind === 'error') {
        recoveryInFlightRef.current = false;
        setRecoveryState('idle');
        setRecoveryError(parsed.message);
        return;
      }

      const recoverySeq = ++seqRef.current;
      recoveryInFlightRef.current = true;
      setRecoveryError(null);
      setRecoveryState('processing');

      try {
        const result = await exchangeRecoveryCodeForVerifiedAdmin(parsed.code);
        if (!mountedRef.current || seqRef.current !== recoverySeq) {
          return;
        }

        if (!result.ok) {
          recoveryInFlightRef.current = false;
          setRecoveryState('idle');
          setRecoveryError(result.error);
          setAdminProfile(null);
          setStatus('unauthenticated');
          return;
        }

        recoveryInFlightRef.current = false;
        setAdminProfile(result.profile);
        setRecoveryError(null);
        setRecoveryState('ready');
      } catch {
        if (!mountedRef.current || seqRef.current !== recoverySeq) {
          return;
        }
        recoveryInFlightRef.current = false;
        setRecoveryState('idle');
        setRecoveryError(
          'Unable to verify the reset link. Check your network connection and try again.',
        );
        setAdminProfile(null);
        setStatus('unauthenticated');
      } finally {
        if (seqRef.current === recoverySeq) {
          recoveryInFlightRef.current = false;
        }
      }
    },
    [setRecoveryState],
  );

  const handleIncomingUrl = useCallback(
    async (rawUrl: string | null | undefined): Promise<boolean> => {
      if (!rawUrl || handledLinksRef.current.has(rawUrl)) {
        return false;
      }

      const parsed = parseRecoveryLink(rawUrl);
      if (parsed.kind === 'ignore') {
        return false;
      }

      handledLinksRef.current.add(rawUrl);
      await processParsedRecoveryLink(parsed);
      return true;
    },
    [processParsedRecoveryLink],
  );

  useEffect(() => {
    mountedRef.current = true;
    const startupSeq = ++seqRef.current;

    const runStartup = async () => {
      try {
        const initialUrl = await Linking.getInitialURL().catch(() => null);
        if (initialUrl && !handledLinksRef.current.has(initialUrl)) {
          const parsedInitial = parseRecoveryLink(initialUrl);
          if (parsedInitial.kind !== 'ignore') {
            handledLinksRef.current.add(initialUrl);
            initialRestoreDoneRef.current = true;
            if (!mountedRef.current || seqRef.current !== startupSeq) {
              return;
            }
            if (parsedInitial.kind === 'error') {
              setAdminProfile(null);
              setStatus('unauthenticated');
              setRecoveryState('idle');
              setRecoveryError(parsedInitial.message);
              return;
            }
            await processParsedRecoveryLink(parsedInitial);
            return;
          }
        }

        const profile = await restoreVerifiedAdminSession();
        if (!mountedRef.current || seqRef.current !== startupSeq) {
          return;
        }
        if (profile) {
          setAdminProfile(profile);
          setStatus('authenticated');
        } else {
          setAdminProfile(null);
          setStatus('unauthenticated');
        }
      } catch {
        if (!mountedRef.current || seqRef.current !== startupSeq) {
          return;
        }
        setAdminProfile(null);
        setStatus('unauthenticated');
      } finally {
        initialRestoreDoneRef.current = true;
      }
    };

    void runStartup();

    const linkingSubscription = Linking.addEventListener('url', ({ url }) => {
      void handleIncomingUrl(url);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') {
        return;
      }

      if (event === 'SIGNED_OUT' || !session?.user) {
        if (recoveryInFlightRef.current || manualSignInInFlightRef.current) {
          return;
        }
        seqRef.current += 1;
        if (mountedRef.current) {
          setRecoveryState('idle');
          setAdminProfile(null);
          setStatus('unauthenticated');
        }
        return;
      }

      if (event === 'PASSWORD_RECOVERY') {
        // exchangeRecoveryCodeForVerifiedAdmin already verifies admin_profiles and sets recoveryState.
        if (
          recoveryInFlightRef.current ||
          recoveryStatusRef.current === 'ready'
        ) {
          return;
        }

        const recoveryEventSeq = ++seqRef.current;
        const userId = session.user.id;
        setTimeout(() => {
          void (async () => {
            try {
              const lookup = await fetchVerifiedAdminProfile(userId);
              if (!mountedRef.current || seqRef.current !== recoveryEventSeq) {
                return;
              }
              if (lookup.ok) {
                setAdminProfile(lookup.profile);
                setRecoveryError(null);
                setRecoveryState('ready');
              } else {
                await signOutAdmin().catch(() => {});
                if (!mountedRef.current || seqRef.current !== recoveryEventSeq) {
                  return;
                }
                setRecoveryState('idle');
                setRecoveryError(lookup.error);
                setAdminProfile(null);
                setStatus('unauthenticated');
              }
            } catch {
              if (!mountedRef.current || seqRef.current !== recoveryEventSeq) {
                return;
              }
              setRecoveryState('idle');
              setAdminProfile(null);
              setStatus('unauthenticated');
            }
          })();
        }, 0);
        return;
      }

      if (
        manualSignInInFlightRef.current ||
        !initialRestoreDoneRef.current ||
        recoveryInFlightRef.current ||
        recoveryStatusRef.current === 'ready'
      ) {
        return;
      }

      const verifySeq = ++seqRef.current;
      const userId = session.user.id;

      // Defer async Supabase queries outside the auth callback lock to avoid deadlocks.
      setTimeout(() => {
        void (async () => {
          try {
            const lookup = await fetchVerifiedAdminProfile(userId);
            if (!mountedRef.current || seqRef.current !== verifySeq) {
              return;
            }
            if (lookup.ok) {
              setAdminProfile(lookup.profile);
              setStatus('authenticated');
            } else {
              await signOutAdmin().catch(() => {});
              if (!mountedRef.current || seqRef.current !== verifySeq) {
                return;
              }
              setAdminProfile(null);
              setStatus('unauthenticated');
            }
          } catch {
            if (!mountedRef.current || seqRef.current !== verifySeq) {
              return;
            }
            setAdminProfile(null);
            setStatus('unauthenticated');
          }
        })();
      }, 0);
    });

    return () => {
      mountedRef.current = false;
      linkingSubscription.remove();
      subscription.unsubscribe();
    };
  }, [handleIncomingUrl, processParsedRecoveryLink, setRecoveryState]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const signInSeq = ++seqRef.current;
      manualSignInInFlightRef.current = true;
      recoveryInFlightRef.current = false;
      setRecoveryError(null);

      try {
        const result = await signInAdminWithEmail(email, password);
        if (!mountedRef.current || seqRef.current !== signInSeq) {
          return { ok: false, error: 'Authentication was superseded.' };
        }

        if (!result.ok) {
          setAdminProfile(null);
          setStatus('unauthenticated');
          return { ok: false, error: result.error };
        }

        setRecoveryState('idle');
        setAdminProfile(result.profile);
        setStatus('authenticated');
        return { ok: true };
      } catch {
        if (mountedRef.current && seqRef.current === signInSeq) {
          setAdminProfile(null);
          setStatus('unauthenticated');
        }
        return {
          ok: false,
          error: 'Unable to sign in right now. Check your network and try again.',
        };
      } finally {
        manualSignInInFlightRef.current = false;
      }
    },
    [setRecoveryState],
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      if (resendCooldownSeconds > 0) {
        return {
          ok: false,
          error: `Please wait ${resendCooldownSeconds}s before requesting another reset link.`,
        };
      }

      setRecoveryError(null);
      const result = await requestAdminPasswordReset(email);
      if (result.ok && mountedRef.current) {
        cooldownEndAtRef.current =
          Date.now() + RESEND_COOLDOWN_SECONDS * 1000;
        setResendCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      }
      return result;
    },
    [resendCooldownSeconds],
  );

  const completePasswordUpdate = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (recoveryStatusRef.current !== 'ready') {
        return {
          ok: false,
          error: 'Your password reset session is no longer active. Request a new reset link.',
        };
      }

      const updateSeq = ++seqRef.current;
      const result = await updateVerifiedAdminPassword(newPassword);
      if (!mountedRef.current || seqRef.current !== updateSeq) {
        return { ok: false, error: 'Password update was superseded.' };
      }

      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      recoveryInFlightRef.current = false;
      cooldownEndAtRef.current = null;
      setResendCooldownSeconds(0);
      setRecoveryError(null);
      setRecoveryState('idle');
      setAdminProfile(result.profile);
      setStatus('authenticated');
      return { ok: true };
    },
    [setRecoveryState],
  );

  const cancelRecovery = useCallback(async (): Promise<void> => {
    seqRef.current += 1;
    recoveryInFlightRef.current = false;
    setRecoveryState('idle');
    setRecoveryError(null);
    try {
      await signOutAdmin();
    } finally {
      if (mountedRef.current) {
        setAdminProfile(null);
        setStatus('unauthenticated');
      }
    }
  }, [setRecoveryState]);

  const signOut = useCallback(async (): Promise<void> => {
    seqRef.current += 1;
    recoveryInFlightRef.current = false;
    setRecoveryState('idle');
    setRecoveryError(null);
    try {
      await signOutAdmin();
    } finally {
      if (mountedRef.current) {
        setAdminProfile(null);
        setStatus('unauthenticated');
      }
    }
  }, [setRecoveryState]);

  return {
    status,
    adminProfile,
    recoveryStatus,
    recoveryError,
    resendCooldownSeconds,
    clearRecoveryError,
    signIn,
    sendPasswordReset,
    completePasswordUpdate,
    cancelRecovery,
    signOut,
  };
}
