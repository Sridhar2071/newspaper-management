import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { PaymentManagementState } from '@/hooks/usePaymentManagement';
import { validateGlobalBillingAmount } from '@/utils/paymentUtils';

interface BillingSettingsScreenProps {
  paymentState: PaymentManagementState;
  onBack: () => void;
}

export function BillingSettingsScreen({
  paymentState,
  onBack,
}: BillingSettingsScreenProps) {
  const { effectiveMonthlyAmount, updateBillingSettings } = paymentState;

  const [amountInput, setAmountInput] = useState(
    effectiveMonthlyAmount > 0 ? String(effectiveMonthlyAmount) : '220',
  );
  const [errors, setErrors] = useState<{ amount?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const handleSave = async () => {
    if (submittingRef.current || submitting) {
      return;
    }

    const result = validateGlobalBillingAmount(amountInput);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const saveResult = await updateBillingSettings(result.settings);
      if (!saveResult.ok) {
        Alert.alert(
          'Unable to Save Settings',
          saveResult.error ?? 'Failed to update global subscription rate.',
        );
        return;
      }

      Alert.alert(
        'Billing Settings Saved',
        `Global monthly subscription amount set to ₹${result.settings.monthlySubscriptionAmount}.\n\nHistorical paid snapshots remain unchanged.`,
        [{ text: 'OK', onPress: onBack }],
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Billing Settings"
        subtitle="Global monthly subscription rate"
        onBack={onBack}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.infoBanner}>
            <Text style={styles.infoTitle}>Global Subscription Amount</Text>
            <Text style={styles.infoText}>
              All customers share this single monthly amount for 1 newspaper.
              Updating it applies only to unpaid/future completed billing cycles
              and never modifies historical paid snapshots.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Monthly Subscription Amount (₹) *</Text>
            <Text style={styles.fieldHelp}>
              Standard fixed amount per full completed subscription month.
            </Text>
            <TextInput
              value={amountInput}
              onChangeText={(text) => {
                setAmountInput(text.replace(/[^0-9]/g, ''));
                if (errors.amount) {
                  setErrors({});
                }
              }}
              keyboardType="numeric"
              editable={!submitting}
              placeholder="e.g. 220"
              placeholderTextColor={COLORS.textMuted}
              style={[styles.input, errors.amount ? styles.inputError : undefined]}
            />
            {errors.amount ? (
              <Text style={styles.errorText}>{errors.amount}</Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Customer Billing Cycles</Text>
            <Text style={styles.fieldHelp}>
              Due dates are not global. Each customer follows an individual
              rolling cycle starting from their Subscription Start Date (e.g.,
              Dec 15 → first ₹{amountInput.trim() || '220'} becomes due Jan 15).
              Manage each customer&apos;s start date in Customer Management.
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <Pressable
              onPress={onBack}
              disabled={submitting}
              style={[styles.cancelButton, submitting && styles.buttonDisabled]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                void handleSave();
              }}
              disabled={submitting}
              android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
              style={[styles.saveButton, submitting && styles.buttonDisabled]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
              ) : (
                <Text style={styles.saveText}>Save Settings</Text>
              )}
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
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: SPACING.xl + SPACING.md,
  },
  infoBanner: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.md + 2,
    gap: 4,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  infoText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.primary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  fieldHelp: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  quickDaysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginVertical: 4,
  },
  dayChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dayChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dayChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  dayChipTextActive: {
    color: COLORS.textOnPrimary,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  inputError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  errorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#DC2626',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  cancelButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  saveButton: {
    flex: 2,
    minHeight: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
});
