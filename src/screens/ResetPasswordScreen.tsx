import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components';
import { APP_INFO } from '@/constants/app';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { AuthActionResult, VerifiedAdminProfile } from '@/types';

interface ResetPasswordScreenProps {
  adminProfile: VerifiedAdminProfile | null;
  onUpdatePassword: (newPassword: string) => Promise<AuthActionResult>;
  onCancelRecovery: () => Promise<void>;
  onRequestNewLink: () => Promise<void>;
}

const TOP_INSET =
  Platform.OS === 'android' ? Math.max(RNStatusBar.currentHeight ?? 24, 24) : 44;

const MIN_PASSWORD_LENGTH = 8;

function validateNewPassword(
  password: string,
  confirmPassword: string,
): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

export function ResetPasswordScreen({
  adminProfile,
  onUpdatePassword,
  onCancelRecovery,
  onRequestNewLink,
}: ResetPasswordScreenProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const busyRef = useRef(false);

  const busy = submitting || canceling;

  const handleSubmit = async () => {
    if (busyRef.current || busy) {
      return;
    }

    const validationError = validateNewPassword(newPassword, confirmPassword);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    busyRef.current = true;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await onUpdatePassword(newPassword);
      if (!result.ok) {
        setErrorMessage(
          result.error ??
            'Unable to update your password right now. Please try again.',
        );
      }
    } finally {
      busyRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (busyRef.current || busy) {
      return;
    }
    busyRef.current = true;
    setCanceling(true);
    try {
      await onCancelRecovery();
    } finally {
      busyRef.current = false;
      setCanceling(false);
    }
  };

  const handleRequestNewLink = async () => {
    if (busyRef.current || busy) {
      return;
    }
    busyRef.current = true;
    setCanceling(true);
    try {
      await onRequestNewLink();
    } finally {
      busyRef.current = false;
      setCanceling(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.heroHeader}>
        <View style={styles.badge}>
          <AppIcon name="userCheck" size={18} color={COLORS.primary} />
        </View>
        <Text style={styles.appTitle}>{APP_INFO.name}</Text>
        <Text style={styles.heroSubtitle}>
          Verified Admin Recovery • Set a new password for your account
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Set New Password</Text>
            <Text style={styles.cardSubtitle}>
              {adminProfile
                ? `Verified Admin: ${adminProfile.fullName} (${adminProfile.agencyName})`
                : 'Choose a strong password with at least 8 characters, letters, and numbers.'}
            </Text>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <View style={styles.passwordLabelRow}>
                <Text style={styles.fieldLabel}>New Password</Text>
                <Pressable
                  onPress={() => setShowNewPassword((prev) => !prev)}
                  hitSlop={8}
                  disabled={busy}
                >
                  <Text style={styles.toggleText}>
                    {showNewPassword ? 'Hide' : 'Show'}
                  </Text>
                </Pressable>
              </View>
              <TextInput
                value={newPassword}
                onChangeText={(text) => {
                  setNewPassword(text);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                }}
                placeholder="At least 8 characters (letters & numbers)"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showNewPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                editable={!busy}
                returnKeyType="next"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.passwordLabelRow}>
                <Text style={styles.fieldLabel}>Confirm New Password</Text>
                <Pressable
                  onPress={() => setShowConfirmPassword((prev) => !prev)}
                  hitSlop={8}
                  disabled={busy}
                >
                  <Text style={styles.toggleText}>
                    {showConfirmPassword ? 'Hide' : 'Show'}
                  </Text>
                </Pressable>
              </View>
              <TextInput
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                }}
                placeholder="Re-enter new password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                editable={!busy}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                style={styles.input}
              />
            </View>

            <Pressable
              onPress={handleSubmit}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Update Password"
              android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
              style={[styles.submitButton, busy && styles.submitButtonDisabled]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
              ) : (
                <Text style={styles.submitText}>Update Password</Text>
              )}
            </Pressable>

            {errorMessage ? (
              <Pressable
                onPress={handleRequestNewLink}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Request New Reset Link"
                style={styles.secondaryLinkButton}
              >
                <Text style={styles.secondaryLinkText}>
                  Request New Reset Link
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={handleCancel}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Cancel and return to Sign In"
              style={styles.cancelLinkButton}
            >
              <Text style={styles.cancelLinkText}>
                {canceling ? 'Signing out...' : 'Cancel & Back to Sign In'}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.footerNote}>
            Use at least 8 characters combining letters and numbers. Canceling signs
            out this recovery session.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  heroHeader: {
    backgroundColor: COLORS.primary,
    paddingTop: TOP_INSET + SPACING.lg,
    paddingBottom: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    borderBottomLeftRadius: RADIUS.xl,
    borderBottomRightRadius: RADIUS.xl,
    alignItems: 'center',
    gap: SPACING.sm,
    elevation: 4,
    shadowColor: COLORS.primaryDark,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    fontSize: 13,
    color: COLORS.primaryMuted,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 320,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    gap: SPACING.md + 2,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: -8,
    lineHeight: 18,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#B91C1C',
  },
  fieldGroup: {
    gap: 6,
  },
  passwordLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: Platform.OS === 'android' ? 11 : 13,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  submitButton: {
    marginTop: SPACING.xs,
    minHeight: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  secondaryLinkButton: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLinkText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
  cancelLinkButton: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  footerNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: SPACING.md,
  },
});
