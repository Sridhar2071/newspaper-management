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

interface AdminLoginScreenProps {
  onSignIn: (email: string, password: string) => Promise<AuthActionResult>;
  onForgotPassword: () => void;
  onOpenCustomerLogin?: () => void;
  onOpenRequestSubscription?: () => void;
  recoveryError?: string | null;
  onDismissRecoveryError?: () => void;
}

const TOP_INSET =
  Platform.OS === 'android' ? Math.max(RNStatusBar.currentHeight ?? 24, 24) : 44;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminLoginScreen({
  onSignIn,
  onForgotPassword,
  onOpenCustomerLogin,
  onOpenRequestSubscription,
  recoveryError,
  onDismissRecoveryError,
}: AdminLoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const displayedError = errorMessage ?? recoveryError ?? null;

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) {
      return;
    }

    onDismissRecoveryError?.();
    const trimmedEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setErrorMessage('Enter a valid Admin email address.');
      return;
    }

    if (password.length === 0) {
      setErrorMessage('Enter your password.');
      return;
    }

    submittingRef.current = true;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await onSignIn(trimmedEmail, password);
      if (!result.ok) {
        setErrorMessage(result.error ?? 'Invalid email or password.');
      }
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
          Admin Portal • Sign in to manage customers, routes, and payments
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
            <Text style={styles.cardTitle}>Admin Sign In</Text>
            <Text style={styles.cardSubtitle}>
              Authorized Agency Admin access only.
            </Text>

            {displayedError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{displayedError}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email Address</Text>
              <TextInput
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                  if (recoveryError) {
                    onDismissRecoveryError?.();
                  }
                }}
                placeholder="admin@example.com"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                editable={!submitting}
                returnKeyType="next"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <View style={styles.passwordLabelRow}>
                <Text style={styles.fieldLabel}>Password</Text>
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                  disabled={submitting}
                >
                  <Text style={styles.toggleText}>
                    {showPassword ? 'Hide' : 'Show'}
                  </Text>
                </Pressable>
              </View>
              <TextInput
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                  if (recoveryError) {
                    onDismissRecoveryError?.();
                  }
                }}
                placeholder="Enter password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                editable={!submitting}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                style={styles.input}
              />
              <View style={styles.forgotLinkRow}>
                <Pressable
                  onPress={() => {
                    if (submittingRef.current || submitting) {
                      return;
                    }
                    onDismissRecoveryError?.();
                    setErrorMessage(null);
                    onForgotPassword();
                  }}
                  hitSlop={8}
                  disabled={submitting}
                  accessibilityRole="button"
                  accessibilityLabel="Forgot Password"
                >
                  <Text style={styles.forgotLinkText}>Forgot Password?</Text>
                </Pressable>
              </View>
            </View>

            <Pressable
              onPress={handleSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Sign in as Admin"
              android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
              style={[
                styles.submitButton,
                submitting && styles.submitButtonDisabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
              ) : (
                <Text style={styles.submitText}>Sign In</Text>
              )}
            </Pressable>
          </View>

          <Text style={styles.footerNote}>
            Public Admin registration is disabled. Session is stored securely on
            this device.
          </Text>

          {onOpenCustomerLogin || onOpenRequestSubscription ? (
            <View style={styles.customerPortalBox}>
              {onOpenCustomerLogin ? (
                <Pressable
                  onPress={onOpenCustomerLogin}
                  disabled={submitting}
                  accessibilityRole="button"
                  style={styles.customerActionButton}
                >
                  <Text style={styles.customerActionText}>Customer Login</Text>
                </Pressable>
              ) : null}
              {onOpenRequestSubscription ? (
                <Pressable
                  onPress={onOpenRequestSubscription}
                  disabled={submitting}
                  accessibilityRole="button"
                  style={styles.customerActionButton}
                >
                  <Text style={styles.customerActionText}>
                    Request Subscription
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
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
  forgotLinkRow: {
    alignItems: 'flex-end',
    marginTop: 2,
  },
  forgotLinkText: {
    fontSize: 13,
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
  footerNote: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: SPACING.md,
  },
  customerPortalBox: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: 4,
  },
  customerActionButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  customerActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
