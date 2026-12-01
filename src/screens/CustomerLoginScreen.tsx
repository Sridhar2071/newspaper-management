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
import { isValidIndianMobile, normalizeMobileNumber } from '@/utils/customerValidation';

interface CustomerLoginScreenProps {
  onSignIn: (mobileNumber: string, password: string) => Promise<AuthActionResult>;
  onOpenRequestSubscription: () => void;
  onBackToAdminLogin: () => void;
}

const TOP_INSET =
  Platform.OS === 'android' ? Math.max(RNStatusBar.currentHeight ?? 24, 24) : 44;

export function CustomerLoginScreen({
  onSignIn,
  onOpenRequestSubscription,
  onBackToAdminLogin,
}: CustomerLoginScreenProps) {
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) {
      return;
    }

    const mobile = mobileNumber.trim();
    if (!isValidIndianMobile(mobile)) {
      setErrorMessage('Enter a valid 10-digit mobile number starting with 6-9.');
      return;
    }

    if (password.length === 0 || password.trim().length === 0) {
      setErrorMessage('Enter your password.');
      return;
    }

    submittingRef.current = true;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await onSignIn(mobile, password);
      if (!result.ok) {
        setErrorMessage(result.error ?? 'Invalid mobile number or password.');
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
          <AppIcon name="user" size={18} color={COLORS.primary} />
        </View>
        <Text style={styles.appTitle}>{APP_INFO.name}</Text>
        <Text style={styles.heroSubtitle}>
          Customer Portal • Check paid and pending subscription months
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
            <Text style={styles.cardTitle}>Customer Sign In</Text>
            <Text style={styles.cardSubtitle}>
              Sign in with the mobile number and password created by your agency
              Admin.
            </Text>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Mobile Number</Text>
              <TextInput
                value={mobileNumber}
                onChangeText={(text) => {
                  setMobileNumber(normalizeMobileNumber(text));
                  if (errorMessage) {
                    setErrorMessage(null);
                  }
                }}
                placeholder="10-digit mobile number"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="phone-pad"
                maxLength={10}
                autoCapitalize="none"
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
                }}
                placeholder="Enter customer password"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!submitting}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                style={styles.input}
              />
            </View>

            <Pressable
              onPress={handleSubmit}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Sign in as Customer"
              android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
              style={[
                styles.submitButton,
                submitting && styles.submitButtonDisabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
              ) : (
                <Text style={styles.submitText}>Customer Sign In</Text>
              )}
            </Pressable>

            <View style={styles.secondaryActions}>
              <Pressable
                onPress={onOpenRequestSubscription}
                disabled={submitting}
                accessibilityRole="button"
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryText}>
                  Request Newspaper Subscription
                </Text>
              </Pressable>

              <Pressable
                onPress={onBackToAdminLogin}
                disabled={submitting}
                accessibilityRole="button"
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryTextMuted}>
                  Back to Admin Sign In
                </Text>
              </Pressable>
            </View>
          </View>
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
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.86)',
    textAlign: 'center',
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.xl + SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    gap: SPACING.md,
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
    marginBottom: 4,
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
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  input: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  submitButton: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  secondaryActions: {
    gap: SPACING.sm,
    marginTop: 4,
  },
  secondaryButton: {
    minHeight: 42,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  secondaryTextMuted: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
