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
import { submitCustomerSubscriptionRequest } from '@/services/customerPortalService';
import { isValidIndianMobile, normalizeMobileNumber } from '@/utils/customerValidation';

interface CustomerRequestSubmitScreenProps {
  onBackToLogin: () => void;
}

const TOP_INSET =
  Platform.OS === 'android' ? Math.max(RNStatusBar.currentHeight ?? 24, 24) : 44;

export function CustomerRequestSubmitScreen({
  onBackToLogin,
}: CustomerRequestSubmitScreenProps) {
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedDate, setSubmittedDate] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) {
      return;
    }

    const trimmedName = fullName.trim();
    const normalizedMobile = mobileNumber.trim();

    if (trimmedName.length < 2) {
      setErrorMessage('Enter your full name (at least 2 characters).');
      return;
    }

    if (!isValidIndianMobile(normalizedMobile)) {
      setErrorMessage('Enter a valid 10-digit mobile number starting with 6-9.');
      return;
    }

    submittingRef.current = true;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const result = await submitCustomerSubscriptionRequest(
        trimmedName,
        normalizedMobile,
      );
      if (!result.ok) {
        setErrorMessage(
          result.error ?? 'Unable to submit your subscription request.',
        );
        return;
      }

      setSubmittedDate(result.requestedDate ?? 'Today');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.heroHeader}>
        <View style={styles.badge}>
          <AppIcon name="userPlus" size={18} color={COLORS.primary} />
        </View>
        <Text style={styles.appTitle}>{APP_INFO.name}</Text>
        <Text style={styles.heroSubtitle}>
          New Customer • Submit a newspaper subscription request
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
            <Text style={styles.cardTitle}>Request Subscription</Text>
            <Text style={styles.cardSubtitle}>
              Submit your name and mobile number. The agency Admin will review and
              approve your request.
            </Text>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {submittedDate ? (
              <View style={styles.successBox}>
                <Text style={styles.successTitle}>Request Submitted</Text>
                <Text style={styles.successText}>
                  Your subscription request ({submittedDate}) has been sent to the
                  agency Admin. Once approved and your password is created, you
                  can sign in using your mobile number.
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Full Name *</Text>
                  <TextInput
                    value={fullName}
                    onChangeText={(text) => {
                      setFullName(text);
                      if (errorMessage) {
                        setErrorMessage(null);
                      }
                    }}
                    placeholder="e.g. Rohan Verma"
                    placeholderTextColor={COLORS.textMuted}
                    editable={!submitting}
                    returnKeyType="next"
                    style={styles.input}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Mobile Number *</Text>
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
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                    style={styles.input}
                  />
                </View>

                <Pressable
                  onPress={handleSubmit}
                  disabled={submitting}
                  accessibilityRole="button"
                  accessibilityLabel="Submit subscription request"
                  android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
                  style={[
                    styles.submitButton,
                    submitting && styles.submitButtonDisabled,
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator
                      size="small"
                      color={COLORS.textOnPrimary}
                    />
                  ) : (
                    <Text style={styles.submitText}>Submit Request</Text>
                  )}
                </Pressable>
              </>
            )}

            <Pressable
              onPress={onBackToLogin}
              disabled={submitting}
              accessibilityRole="button"
              style={styles.backLinkButton}
            >
              <Text style={styles.backLinkText}>Back to Sign In</Text>
            </Pressable>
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
    lineHeight: 19,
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
  successBox: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 6,
  },
  successTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.success,
  },
  successText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textPrimary,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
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
  backLinkButton: {
    minHeight: 42,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
