import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { PaymentRecord } from '@/types';
import {
  formatBillingKeyLabel,
  formatRollingPeriodLabel,
} from '@/utils/paymentUtils';

interface PaymentHistoryCardProps {
  record: PaymentRecord;
  customerName: string;
  customerMobile: string;
}

export function PaymentHistoryCard({
  record,
  customerName,
  customerMobile,
}: PaymentHistoryCardProps) {
  const methodLabel = record.method === 'upi' ? 'UPI' : 'Cash';
  const periodLabel =
    record.periodType === 'rolling' &&
    record.periodStartDate &&
    record.periodEndDate
      ? `Period: ${formatRollingPeriodLabel(record.periodStartDate, record.periodEndDate)}`
      : `Bill: ${formatBillingKeyLabel(record.billingKey)} (Legacy)`;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.customerInfo}>
          <Text style={styles.name} numberOfLines={1}>
            {customerName}
          </Text>
          <Text style={styles.mobile}>{customerMobile}</Text>
        </View>

        <View style={styles.amountColumn}>
          <Text style={styles.amount}>₹{record.amount}</Text>
          <View style={styles.methodBadge}>
            <Text style={styles.methodText}>{methodLabel}</Text>
          </View>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaChip}>
          <AppIcon name="calendar" size={12} color={COLORS.primary} />
          <Text style={styles.metaText}>{periodLabel}</Text>
        </View>
        {record.dueDate ? (
          <View style={styles.metaChip}>
            <AppIcon name="clock" size={12} color={COLORS.textMuted} />
            <Text style={styles.metaText}>Due: {record.dueDate}</Text>
          </View>
        ) : null}
        <View style={styles.metaChip}>
          <AppIcon name="check" size={12} color={COLORS.success} />
          <Text style={styles.metaText}>
            Paid: {record.paymentDate ?? 'Recorded'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: SPACING.sm + 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  customerInfo: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  mobile: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  amountColumn: {
    alignItems: 'flex-end',
    gap: 4,
  },
  amount: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.success,
  },
  methodBadge: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  methodText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
