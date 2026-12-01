import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryRecord } from '@/types';

interface DeliveryHistoryCardProps {
  record: DeliveryRecord;
  customerName: string;
  customerArea: string;
  deliveryBoyName: string;
}

export function DeliveryHistoryCard({
  record,
  customerName,
  customerArea,
  deliveryBoyName,
}: DeliveryHistoryCardProps) {
  const isDelivered = record.status === 'delivered';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.infoBlock}>
          <Text style={styles.customerName}>{customerName}</Text>
          <Text style={styles.areaText}>{customerArea}</Text>
        </View>

        <View
          style={[
            styles.statusBadge,
            isDelivered ? styles.deliveredBadge : styles.missedBadge,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              isDelivered ? styles.deliveredText : styles.missedText,
            ]}
          >
            {isDelivered ? 'Delivered' : 'Missed'}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaChip}>
          <AppIcon name="calendar" size={12} color={COLORS.primary} />
          <Text style={styles.metaText}>{record.date}</Text>
        </View>
        <View style={styles.metaChip}>
          <AppIcon name="truck" size={12} color={COLORS.info} />
          <Text style={styles.metaText}>{deliveryBoyName}</Text>
        </View>
      </View>

      {record.note ? (
        <View style={styles.noteBox}>
          <Text style={styles.noteText}>Note: {record.note}</Text>
        </View>
      ) : null}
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  infoBlock: {
    flex: 1,
    gap: 2,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  areaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  deliveredBadge: {
    backgroundColor: COLORS.successSoft,
  },
  missedBadge: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  deliveredText: {
    color: COLORS.success,
  },
  missedText: {
    color: '#B91C1C',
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
  noteBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs + 2,
  },
  noteText: {
    fontSize: 12,
    color: '#B91C1C',
  },
});
