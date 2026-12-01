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

import { AppIcon, ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { PaymentManagementState } from '@/hooks/usePaymentManagement';
import type { PaymentMethod } from '@/types';
import { getTodayIsoDate, isValidIsoDate } from '@/utils/customerValidation';
import { formatRollingPeriodLabel } from '@/utils/paymentUtils';

interface RecordPaymentScreenProps {
  customerId: string;
  periodStartDate: string;
  periodEndDate: string;
  dueDate: string;
  amount: number;
  paymentState: PaymentManagementState;
  onBack: () => void;
  onSuccess: () => void;
}

export function RecordPaymentScreen({
  customerId,
  periodStartDate,
  periodEndDate,
  dueDate,
  amount,
  paymentState,
  onBack,
  onSuccess,
}: RecordPaymentScreenProps) {
  const {
    effectiveMonthlyAmount,
    rawPaymentRecords,
    getCustomerById,
    getDeliveryBoyById,
    recordPayment,
  } = paymentState;

  const customer = getCustomerById(customerId);
  const existingPayment = rawPaymentRecords.find(
    (record) =>
      record.customerId === customerId &&
      record.status === 'paid' &&
      record.periodType === 'rolling' &&
      record.periodStartDate === periodStartDate &&
      record.periodEndDate === periodEndDate,
  );

  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [paymentDate, setPaymentDate] = useState<string>(getTodayIsoDate());
  const [dateError, setDateError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  if (!customer) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Record Payment" onBack={onBack} />
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>Customer record not found.</Text>
        </View>
      </View>
    );
  }

  const deliveryBoy = getDeliveryBoyById(customer.deliveryBoyId);
  const periodLabel = formatRollingPeriodLabel(periodStartDate, periodEndDate);
  const displayAmount = amount > 0 ? amount : effectiveMonthlyAmount;

  const handleConfirm = async () => {
    if (submittingRef.current || submitting) {
      return;
    }

    const trimmedPaymentDate = paymentDate.trim();
    if (!isValidIsoDate(trimmedPaymentDate)) {
      setDateError('Enter a valid payment date in YYYY-MM-DD format.');
      return;
    }

    if (trimmedPaymentDate > getTodayIsoDate()) {
      setDateError('Payment date cannot be in the future.');
      return;
    }

    if (trimmedPaymentDate < periodEndDate) {
      setDateError(
        `Payment date cannot be earlier than period end (${periodEndDate}).`,
      );
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await recordPayment({
        customerId: customer.id,
        periodStartDate,
        periodEndDate,
        dueDate,
        method,
        paymentDate: trimmedPaymentDate,
      });

      if (!result.ok) {
        Alert.alert(
          'Cannot Record Payment',
          result.error ?? 'Unable to record payment.',
        );
        return;
      }

      Alert.alert(
        'Payment Recorded',
        `${customer.fullName} • ₹${displayAmount} (${method.toUpperCase()}) recorded for ${periodLabel}.`,
        [{ text: 'OK', onPress: onSuccess }],
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Record Payment"
        subtitle={periodLabel}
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
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Customer Details</Text>
            <Text style={styles.customerName}>{customer.fullName}</Text>
            <Text style={styles.metaLine}>Mobile: {customer.mobileNumber}</Text>
            <Text style={styles.metaLine}>
              Address: {customer.houseNumber}, {customer.streetName}, {customer.area}
            </Text>
            <Text style={styles.metaLine}>
              Subscription Start: {customer.subscriptionStartDate}
            </Text>
            <Text style={styles.metaLine}>
              Delivery Boy: {deliveryBoy?.name ?? 'Unassigned'}
            </Text>
          </View>

          <View style={styles.amountCard}>
            <View style={styles.amountHeader}>
              <Text style={styles.amountLabel}>Billing Period</Text>
              <Text style={styles.dueNote}>Due: {dueDate}</Text>
            </View>
            <Text style={styles.periodRange}>{periodLabel}</Text>
            <Text style={styles.amountValue}>₹{displayAmount}</Text>
            <Text style={styles.amountRule}>
              Fixed monthly subscription • Full completed period settlement only
            </Text>
          </View>

          {existingPayment ? (
            <View style={styles.alreadyPaidCard}>
              <Text style={styles.alreadyPaidTitle}>Already Paid</Text>
              <Text style={styles.alreadyPaidText}>
                ₹{existingPayment.amount} recorded via{' '}
                {(existingPayment.method ?? 'cash').toUpperCase()} on{' '}
                {existingPayment.paymentDate ?? dueDate} for {periodLabel}.
                Duplicate payment entries are blocked.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Payment Method</Text>
                <View style={styles.methodRow}>
                  {(
                    [
                      { key: 'cash', label: 'Cash', sub: 'Collected in cash' },
                      { key: 'upi', label: 'UPI', sub: 'Manual UPI verification' },
                    ] as const
                  ).map((option) => {
                    const selected = method === option.key;
                    return (
                      <Pressable
                        key={option.key}
                        onPress={() => setMethod(option.key)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        android_ripple={{ color: COLORS.primaryMuted }}
                        style={[
                          styles.methodCard,
                          selected && styles.methodCardSelected,
                        ]}
                      >
                        <View style={styles.methodTop}>
                          <AppIcon
                            name={option.key === 'cash' ? 'wallet' : 'creditCard'}
                            size={18}
                            color={
                              selected ? COLORS.textOnPrimary : COLORS.primary
                            }
                          />
                          <Text
                            style={[
                              styles.methodLabel,
                              selected && styles.methodLabelSelected,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.methodSub,
                            selected && styles.methodSubSelected,
                          ]}
                        >
                          {option.sub}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.dateLabelRow}>
                  <Text style={styles.sectionTitle}>Payment Date *</Text>
                  <Pressable
                    onPress={() => {
                      setPaymentDate(getTodayIsoDate());
                      setDateError(undefined);
                    }}
                    style={styles.todayChip}
                  >
                    <Text style={styles.todayChipText}>Use Today</Text>
                  </Pressable>
                </View>

                <TextInput
                  value={paymentDate}
                  onChangeText={(text) => {
                    setPaymentDate(text);
                    if (dateError) {
                      setDateError(undefined);
                    }
                  }}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.textMuted}
                  maxLength={10}
                  keyboardType="numbers-and-punctuation"
                  style={[styles.input, dateError ? styles.inputError : undefined]}
                />
                {dateError ? (
                  <Text style={styles.errorText}>{dateError}</Text>
                ) : null}
              </View>

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={onBack}
                  disabled={submitting}
                  style={[
                    styles.cancelButton,
                    submitting && styles.buttonDisabled,
                  ]}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    void handleConfirm();
                  }}
                  disabled={submitting}
                  android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
                  style={[
                    styles.confirmButton,
                    submitting && styles.buttonDisabled,
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator
                      size="small"
                      color={COLORS.textOnPrimary}
                    />
                  ) : (
                    <>
                      <AppIcon
                        name="check"
                        size={16}
                        color={COLORS.textOnPrimary}
                      />
                      <Text style={styles.confirmText}>Confirm Payment</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </>
          )}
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
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: SPACING.xl + SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  customerName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  metaLine: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  amountCard: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: 6,
  },
  amountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  amountLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  dueNote: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  amountValue: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.primary,
  },
  amountRule: {
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  alreadyPaidCard: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: 6,
  },
  alreadyPaidTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.success,
  },
  alreadyPaidText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.success,
  },
  methodRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: 4,
  },
  methodCard: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 4,
  },
  methodCardSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  methodTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  methodLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  methodLabelSelected: {
    color: COLORS.textOnPrimary,
  },
  methodSub: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  methodSubSelected: {
    color: COLORS.primaryMuted,
  },
  dateLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  todayChip: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  todayChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 4,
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
  confirmButton: {
    flex: 2,
    flexDirection: 'row',
    gap: 8,
    minHeight: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  periodRange: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
});
