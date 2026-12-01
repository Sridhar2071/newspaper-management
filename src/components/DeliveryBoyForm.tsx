import { useRef, useState } from 'react';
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

import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryBoyFormErrors, DeliveryBoyFormValues } from '@/types';
import {
  hasDeliveryBoyValidationErrors,
  normalizeMobileNumber,
  validateDeliveryBoyForm,
} from '@/utils/deliveryBoyValidation';

interface DeliveryBoyFormProps {
  initialValues: DeliveryBoyFormValues;
  submitLabel: string;
  allowStatusSelection?: boolean;
  submitting?: boolean;
  submitError?: string | null;
  onDismissSubmitError?: () => void;
  onSubmit: (values: DeliveryBoyFormValues) => Promise<void> | void;
  onCancel: () => void;
}

export function DeliveryBoyForm({
  initialValues,
  submitLabel,
  allowStatusSelection = true,
  submitting = false,
  submitError = null,
  onDismissSubmitError,
  onSubmit,
  onCancel,
}: DeliveryBoyFormProps) {
  const [values, setValues] = useState<DeliveryBoyFormValues>(initialValues);
  const [errors, setErrors] = useState<DeliveryBoyFormErrors>({});
  const submittingRef = useRef(false);

  const updateName = (text: string) => {
    if (submitError) {
      onDismissSubmitError?.();
    }
    setValues((prev) => ({ ...prev, name: text }));
    if (errors.name) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.name;
        return next;
      });
    }
  };

  const updatePhone = (text: string) => {
    if (submitError) {
      onDismissSubmitError?.();
    }
    setValues((prev) => ({ ...prev, phone: normalizeMobileNumber(text) }));
    if (errors.phone) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.phone;
        return next;
      });
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current || submitting) {
      return;
    }

    onDismissSubmitError?.();
    const validationErrors = validateDeliveryBoyForm(values);
    if (hasDeliveryBoyValidationErrors(validationErrors)) {
      setErrors(validationErrors);
      return;
    }

    submittingRef.current = true;
    try {
      await onSubmit({
        name: values.name.trim(),
        phone: values.phone.trim(),
        isActive: values.isActive,
      });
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
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.infoBanner}>
          <Text style={styles.infoTitle}>Delivery Boy Registry</Text>
          <Text style={styles.infoText}>
            Routes are managed separately and can be assigned later through Area
            Management and Customer Assignments.
          </Text>
        </View>

        {submitError ? (
          <View style={styles.submitErrorBox}>
            <Text style={styles.submitErrorText}>{submitError}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardHeading}>Personal Details</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Full Name *</Text>
            <TextInput
              value={values.name}
              onChangeText={updateName}
              placeholder="e.g. Suresh Kumar"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="words"
              editable={!submitting}
              style={[styles.input, errors.name ? styles.inputError : undefined]}
            />
            {errors.name ? (
              <Text style={styles.errorText}>{errors.name}</Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Mobile Number *</Text>
            <TextInput
              value={values.phone}
              onChangeText={updatePhone}
              placeholder="10-digit mobile starting with 6-9"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="phone-pad"
              maxLength={10}
              autoCapitalize="none"
              editable={!submitting}
              style={[styles.input, errors.phone ? styles.inputError : undefined]}
            />
            {errors.phone ? (
              <Text style={styles.errorText}>{errors.phone}</Text>
            ) : null}
          </View>
        </View>

        {allowStatusSelection ? (
          <View style={styles.card}>
            <Text style={styles.cardHeading}>Status</Text>
            <Text style={styles.cardSubheading}>
              Only active delivery boys appear in Customer Management assignment
              lists.
            </Text>

            <View style={styles.statusOptionsRow}>
              <Pressable
                onPress={() =>
                  !submitting && setValues((prev) => ({ ...prev, isActive: true }))
                }
                disabled={submitting}
                accessibilityRole="radio"
                accessibilityState={{ selected: values.isActive }}
                style={[
                  styles.statusOption,
                  values.isActive && styles.statusOptionActiveSelected,
                ]}
              >
                <View
                  style={[
                    styles.radioOuter,
                    values.isActive && styles.radioOuterSelected,
                  ]}
                >
                  {values.isActive ? <View style={styles.radioInner} /> : null}
                </View>
                <Text
                  style={[
                    styles.statusOptionText,
                    values.isActive && styles.statusOptionTextActive,
                  ]}
                >
                  Active
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  !submitting &&
                  setValues((prev) => ({ ...prev, isActive: false }))
                }
                disabled={submitting}
                accessibilityRole="radio"
                accessibilityState={{ selected: !values.isActive }}
                style={[
                  styles.statusOption,
                  !values.isActive && styles.statusOptionInactiveSelected,
                ]}
              >
                <View
                  style={[
                    styles.radioOuter,
                    !values.isActive && styles.radioOuterInactiveSelected,
                  ]}
                >
                  {!values.isActive ? (
                    <View style={styles.radioInnerInactive} />
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.statusOptionText,
                    !values.isActive && styles.statusOptionTextInactive,
                  ]}
                >
                  Inactive
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.readOnlyStatusRow}>
              <Text style={styles.cardHeading}>Current Status</Text>
              <View
                style={[
                  styles.statusPill,
                  values.isActive ? styles.activePill : styles.inactivePill,
                ]}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    values.isActive ? styles.activeText : styles.inactiveText,
                  ]}
                >
                  {values.isActive ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </View>
            <Text style={styles.cardSubheading}>
              To activate or deactivate this delivery boy, use the status button
              on the Delivery Boy Details screen.
            </Text>
          </View>
        )}

        <View style={styles.actionsRow}>
          <Pressable
            onPress={onCancel}
            disabled={submitting}
            accessibilityRole="button"
            android_ripple={{ color: COLORS.border }}
            style={[styles.cancelButton, submitting && styles.buttonDisabled]}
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
            style={[styles.submitButton, submitting && styles.buttonDisabled]}
          >
            {submitting ? (
              <View style={styles.submittingRow}>
                <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
                <Text style={styles.submitButtonText}>Saving...</Text>
              </View>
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
    lineHeight: 18,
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
  statusOptionsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  statusOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  statusOptionActiveSelected: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.success,
  },
  statusOptionInactiveSelected: {
    backgroundColor: COLORS.surfaceAlt,
    borderColor: COLORS.textSecondary,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.full,
    borderWidth: 2,
    borderColor: COLORS.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: COLORS.success,
  },
  radioOuterInactiveSelected: {
    borderColor: COLORS.textSecondary,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.success,
  },
  radioInnerInactive: {
    width: 9,
    height: 9,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.textSecondary,
  },
  statusOptionText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  statusOptionTextActive: {
    color: COLORS.success,
  },
  statusOptionTextInactive: {
    color: COLORS.textPrimary,
  },
  readOnlyStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  activePill: {
    backgroundColor: COLORS.successSoft,
  },
  inactivePill: {
    backgroundColor: COLORS.surfaceAlt,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  activeText: {
    color: COLORS.success,
  },
  inactiveText: {
    color: COLORS.textMuted,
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
  submitButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  submittingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
});
