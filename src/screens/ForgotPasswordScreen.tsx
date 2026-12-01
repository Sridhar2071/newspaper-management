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
import type { AuthActionResult } from '@/types';

interface ForgotPasswordScreenProps {
  cooldownSeconds: number;
  onSendResetLink: (email: string) => Promise<AuthActionResult>;
  onBackToSignIn: () => void;
  externalError?: string | null;
  onDismissExternalError?: () => void;
}

const TOP_INSET =
  Platform.OS === 'android' ? Math.max(RNStatusBar.currentHeight ?? 24, 24) : 44;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GENERIC_CONFIRMATION_MESSAGE =
  'If an authorized Admin account matches that email address, a password reset link has been sent. Open the link on this device to set a new password.';

export function ForgotPasswordScreen({
  cooldownSeconds,
  onSendResetLink,
  onBackToSignIn,
  externalError,
  onDismissExternalError,
}: ForgotPasswordScreenProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sentConfirmation, setSentConfirmation] = useState(false);

  const submittingRef = useRef(false);

  const displayedError = errorMessage ?? externalError ?? null;
  const isCoolingDown = cooldownSeconds > 0;
  const submitDisabled = submitting || isCoolingDown;

  const submitLabel = isCoolingDown
    ? `Resend Reset Link (${cooldownSeconds}s)`
    : sentConfirmation
      ? 'Resend Reset Link'
      : 'Send Reset Link';

  const handleSubmit = async () => {
    if (submittingRef.current || submitting || cooldownSeconds > 0) {
      return;
    }

    onDismissExternalError?.();
    const trimmedEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setSentConfirmation(false);
      setErrorMessage('Enter a valid Admin email address.');
      return;
    }

    submittingRef.current = true;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await onSendResetLink(trimmedEmail);
      if (!result.ok) {
        setSentConfirmation(false);
        setErrorMessage(
          result.error ??
            'Unable to send a reset link right now. Please try again.',
        );
        return;
      }
      setSentConfirmation(true);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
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
          Admin Password Recovery • Request a secure reset link by email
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
            <Text style={styles.cardTitle}>Forgot Password</Text>
            <Text style={styles.cardSubtitle}>
              Enter your Admin email address to receive a password reset link.
            </Text>

            {displayedError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{displayedError}</Text>
              </View>
            ) : null}

            {sentConfirmation ? (
              <View style={styles.successBox}>
                <Text style={styles.successText}>
                  {GENERIC_CONFIRMATION_MESSAGE}
                </Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Admin Email Address</Text>
              <TextInput
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                  if (externalError) {
                    onDismissExternalError?.();
                  }
                }}
                placeholder="admin@example.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                editable={!submitting}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                style={styles.input}
              />
            </View>

            <Pressable
              onPress={handleSubmit}
              disabled={submitDisabled}
              accessibilityRole="button"
              accessibilityLabel={submitLabel}
              android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
              style={[
                styles.submitButton,
                submitDisabled && styles.submitButtonDisabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
              ) : (
                <Text style={styles.submitText}>{submitLabel}</Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                if (submittingRef.current || submitting) {
                  return;
                }
                onBackToSignIn();
              }}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Back to Sign In"
              style={styles.backLinkButton}
            >
              <Text style={styles.backLinkText}>Back to Sign In</Text>
            </Pressable>
          </View>

          <Text style={styles.footerNote}>
            For security, reset links expire automatically and must be opened on
            this device.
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
  successBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  successText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryDark,
    lineHeight: 19,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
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
  backLinkButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backLinkText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
  footerNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: SPACING.md,
  },
});
