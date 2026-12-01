import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { CustomerMonthlyPaymentItem } from '@/types';
import { formatRollingPeriodLabel } from '@/utils/paymentUtils';

interface CustomerPaymentCardProps {
  item: CustomerMonthlyPaymentItem;
  onRecordPayment: (item: CustomerMonthlyPaymentItem) => void;
}

export function CustomerPaymentCard({
  item,
  onRecordPayment,
}: CustomerPaymentCardProps) {
  const isPaid = item.status === 'paid';
  const methodLabel =
    item.record?.method === 'upi' ? 'UPI' : item.record?.method === 'cash' ? 'Cash' : '';

  return (
    <View
      style={[
        styles.card,
        isPaid ? styles.paidCardBorder : styles.pendingCardBorder,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.customerInfo}>
          <Text style={styles.name} numberOfLines={1}>
            {item.customer.fullName}
          </Text>
          <View style={styles.phoneRow}>
            <AppIcon name="phone" size={13} color={COLORS.textMuted} />
            <Text style={styles.phoneText}>{item.customer.mobileNumber}</Text>
          </View>
          <View style={styles.phoneRow}>
            <AppIcon name="calendar" size={12} color={COLORS.primary} />
            <Text style={styles.periodText}>
              {formatRollingPeriodLabel(item.periodStartDate, item.periodEndDate)}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.statusPill,
            isPaid ? styles.paidPill : styles.pendingPill,
          ]}
        >
          <AppIcon
            name={isPaid ? 'check' : 'clock'}
            size={12}
            color={isPaid ? COLORS.success : COLORS.warning}
          />
          <Text
            style={[
              styles.statusText,
              isPaid ? styles.paidText : styles.pendingText,
            ]}
          >
            {isPaid ? 'Paid' : 'Pending'}
          </Text>
        </View>
      </View>

      <View style={styles.bottomRow}>
        <View style={styles.amountBlock}>
          <Text style={styles.amountValue}>₹{item.amount}</Text>
          {isPaid && item.record ? (
            <View style={styles.paidMetaRow}>
              <View style={styles.methodPill}>
                <Text style={styles.methodText}>{methodLabel}</Text>
              </View>
              <Text style={styles.dateHint}>
                Paid {item.record.paymentDate ?? item.dueDate}
              </Text>
            </View>
          ) : (
            <Text style={styles.dueHint}>Due on {item.dueDate}</Text>
          )}
        </View>

        {!isPaid ? (
          <Pressable
            onPress={() => onRecordPayment(item)}
            accessibilityRole="button"
            accessibilityLabel={`Record payment for ${item.customer.fullName}`}
            android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
            style={styles.recordButton}
          >
            <AppIcon name="creditCard" size={14} color={COLORS.textOnPrimary} />
            <Text style={styles.recordButtonText}>Record Payment</Text>
          </Pressable>
        ) : (
          <View style={styles.settledBadge}>
            <Text style={styles.settledText}>Settled</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: SPACING.md + 2,
    gap: SPACING.md,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  paidCardBorder: {
    borderColor: COLORS.border,
    borderLeftColor: COLORS.success,
  },
  pendingCardBorder: {
    borderColor: COLORS.border,
    borderLeftColor: COLORS.warning,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  customerInfo: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  phoneText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  periodText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  paidPill: {
    backgroundColor: COLORS.successSoft,
  },
  pendingPill: {
    backgroundColor: COLORS.warningSoft,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  paidText: {
    color: COLORS.success,
  },
  pendingText: {
    color: COLORS.warning,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  amountBlock: {
    flex: 1,
    gap: 3,
  },
  amountValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  paidMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  methodPill: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  methodText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  dateHint: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  dueHint: {
    fontSize: 12,
    color: COLORS.warning,
    fontWeight: '600',
  },
  recordButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 40,
  },
  recordButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  settledBadge: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
  },
  settledText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
});
