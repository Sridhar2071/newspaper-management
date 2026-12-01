import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DeliveryBoySelector } from '@/components/DeliveryBoySelector';
import { SUBSCRIPTION_POLICY } from '@/constants/customerData';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type {
  CustomerFormErrors,
  CustomerFormValues,
  DeliveryBoy,
} from '@/types';
import {
  hasValidationErrors,
  normalizeMobileNumber,
  validateCustomerForm,
} from '@/utils/customerValidation';

interface CustomerFormProps {
  initialValues: CustomerFormValues;
  deliveryBoys: readonly DeliveryBoy[];
  monthlyRate?: number | null;
  submitLabel: string;
  submitting?: boolean;
  submitError?: string | null;
  onDismissSubmitError?: () => void;
  onSubmit: (values: CustomerFormValues) => Promise<void> | void;
  onCancel: () => void;
}

interface FormFieldProps {
  label: string;
  value: string;
  placeholder: string;
  error?: string;
  editable?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'numbers-and-punctuation';
  maxLength?: number;
  autoCapitalize?: 'none' | 'words' | 'sentences';
  onChangeText: (text: string) => void;
}

function FormField({
  label,
  value,
  placeholder,
  error,
  editable = true,
  keyboardType = 'default',
  maxLength,
  autoCapitalize = 'words',
  onChangeText,
}: FormFieldProps) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textMuted}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
        editable={editable}
        style={[styles.input, error ? styles.inputError : undefined]}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function CustomerForm({
  initialValues,
  deliveryBoys,
  monthlyRate,
  submitLabel,
  submitting = false,
  submitError = null,
  onDismissSubmitError,
  onSubmit,
  onCancel,
}: CustomerFormProps) {
  const effectiveMonthlyBill = monthlyRate ?? SUBSCRIPTION_POLICY.fixedMonthlyBill;
  const [values, setValues] = useState<CustomerFormValues>(initialValues);
  const [errors, setErrors] = useState<CustomerFormErrors>({});
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!values.deliveryBoyId && deliveryBoys.length > 0) {
      setValues((prev) =>
        prev.deliveryBoyId
          ? prev
          : { ...prev, deliveryBoyId: deliveryBoys[0]?.id ?? '' },
      );
    }
  }, [deliveryBoys, values.deliveryBoyId]);

  const updateField = <K extends keyof CustomerFormValues>(
    field: K,
    value: CustomerFormValues[K],
  ) => {
    if (submitError) {
      onDismissSubmitError?.();
    }
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) {
      return;
    }

    onDismissSubmitError?.();
    const validationErrors = validateCustomerForm(values);
    if (hasValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      return;
    }

    submittingRef.current = true;
    try {
      await onSubmit(values);
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.policyBanner}>
          <Text style={styles.policyTitle}>Standard Subscription Plan</Text>
          <Text style={styles.policyText}>
            {SUBSCRIPTION_POLICY.newspapersPerCustomer} Newspaper •{' '}
            {SUBSCRIPTION_POLICY.currencySymbol}
            {effectiveMonthlyBill}/full month •{' '}
            {SUBSCRIPTION_POLICY.billingCycleNote}
          </Text>
        </View>

        {submitError ? (
          <View style={styles.submitErrorBox}>
            <Text style={styles.submitErrorText}>{submitError}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardHeading}>Customer Information</Text>

          <FormField
            label="Full Name *"
            value={values.fullName}
            placeholder="e.g. Rohan Verma"
            editable={!submitting}
            error={errors.fullName}
            onChangeText={(text) => updateField('fullName', text)}
          />

          <FormField
            label="Mobile Number *"
            value={values.mobileNumber}
            placeholder="10-digit mobile number"
            keyboardType="phone-pad"
            maxLength={10}
            autoCapitalize="none"
            editable={!submitting}
            error={errors.mobileNumber}
            onChangeText={(text) =>
              updateField('mobileNumber', normalizeMobileNumber(text))
            }
          />

          <View style={styles.rowFields}>
            <View style={styles.halfField}>
              <FormField
                label="House Number *"
                value={values.houseNumber}
                placeholder="e.g. B-12"
                autoCapitalize="sentences"
                editable={!submitting}
                error={errors.houseNumber}
                onChangeText={(text) => updateField('houseNumber', text)}
              />
            </View>
            <View style={styles.halfField}>
              <FormField
                label="Joining Date *"
                value={values.joiningDate}
                placeholder="YYYY-MM-DD"
                keyboardType="numbers-and-punctuation"
                maxLength={10}
                autoCapitalize="none"
                editable={!submitting}
                error={errors.joiningDate}
                onChangeText={(text) => updateField('joiningDate', text)}
              />
            </View>
          </View>

          <FormField
            label="Subscription Start Date *"
            value={values.subscriptionStartDate}
            placeholder="YYYY-MM-DD (e.g. 2026-12-15)"
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            autoCapitalize="none"
            editable={!submitting}
            error={errors.subscriptionStartDate}
            onChangeText={(text) => updateField('subscriptionStartDate', text)}
          />
          <Text style={styles.cycleHint}>
            First ₹{effectiveMonthlyBill} becomes due 1 full month after this
            start date. Unpaid completed dues are preserved if changed later.
          </Text>

          <FormField
            label="Street Name *"
            value={values.streetName}
            placeholder="e.g. Rosewood Lane"
            editable={!submitting}
            error={errors.streetName}
            onChangeText={(text) => updateField('streetName', text)}
          />

          <FormField
            label="Area *"
            value={values.area}
            placeholder="e.g. Green Park"
            editable={!submitting}
            error={errors.area}
            onChangeText={(text) => updateField('area', text)}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardHeading}>Delivery Boy Assignment *</Text>
          <Text style={styles.cardSubheading}>
            Select one of the active agency delivery boys.
          </Text>

          {deliveryBoys.length === 0 ? (
            <View style={styles.emptyBoysBox}>
              <Text style={styles.emptyBoysText}>
                No active delivery boys found in the database.
              </Text>
            </View>
          ) : (
            <DeliveryBoySelector
              deliveryBoys={deliveryBoys}
              selectedId={values.deliveryBoyId}
              onSelect={(id) => {
                if (!submitting) {
                  updateField('deliveryBoyId', id);
                }
              }}
            />
          )}

          {errors.deliveryBoyId ? (
            <Text style={styles.errorText}>{errors.deliveryBoyId}</Text>
          ) : null}
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => {
              if (!submittingRef.current && !submitting) {
                onCancel();
              }
            }}
            disabled={submitting}
            accessibilityRole="button"
            android_ripple={{ color: COLORS.border }}
            style={[
              styles.cancelButton,
              submitting && styles.buttonDisabled,
            ]}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              void handleSubmit();
            }}
            disabled={submitting}
            accessibilityRole="button"
            android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
            style={[
              styles.submitButton,
              submitting && styles.buttonDisabled,
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
            ) : (
              <Text style={styles.submitButtonText}>{submitLabel}</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: SPACING.xl + SPACING.md,
  },
  policyBanner: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.md + 2,
    gap: 4,
  },
  policyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  policyText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.primary,
    fontWeight: '600',
  },
  submitErrorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  submitErrorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#B91C1C',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardSubheading: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: -6,
  },
  emptyBoysBox: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  emptyBoysText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  rowFields: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  halfField: {
    flex: 1,
  },
  fieldGroup: {
    gap: 6,
  },
  cycleHint: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: -8,
    lineHeight: 16,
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
    paddingVertical: Platform.OS === 'android' ? 10 : 12,
    fontSize: 14,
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
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  submitButton: {
    flex: 2,
    minHeight: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
});
