import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ActivityCategory, ActivityItem, IconName } from '@/types';

interface ActivityItemRowProps {
  item: ActivityItem;
  isFirst?: boolean;
  isLast?: boolean;
}

const CATEGORY_META: Record<
  ActivityCategory,
  { icon: IconName; bg: string; color: string; badgeBg: string; badgeColor: string }
> = {
  registration: {
    icon: 'userPlus',
    bg: COLORS.primarySoft,
    color: COLORS.primary,
    badgeBg: COLORS.primarySoft,
    badgeColor: COLORS.primary,
  },
  payment: {
    icon: 'creditCard',
    bg: COLORS.successSoft,
    color: COLORS.success,
    badgeBg: COLORS.successSoft,
    badgeColor: COLORS.success,
  },
  delivery: {
    icon: 'truck',
    bg: COLORS.infoSoft,
    color: COLORS.info,
    badgeBg: COLORS.infoSoft,
    badgeColor: COLORS.info,
  },
};

export function ActivityItemRow({ item, isFirst, isLast }: ActivityItemRowProps) {
  const meta = CATEGORY_META[item.category];

  return (
    <View
      style={[
        styles.row,
        isFirst && styles.firstRow,
        isLast && styles.lastRow,
        !isLast && styles.rowBorder,
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: meta.bg }]}>
        <AppIcon name={meta.icon} size={18} color={meta.color} />
      </View>

      <View style={styles.content}>
        <View style={styles.titleLine}>
          <Text style={styles.title} numberOfLines={1}>
            {item.title}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: meta.badgeBg }]}>
            <Text style={[styles.statusText, { color: meta.badgeColor }]}>
              {item.badgeText}
            </Text>
          </View>
        </View>

        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>
        <Text style={styles.timestamp}>{item.timestamp}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.md + 2,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
  },
  firstRow: {
    borderTopWidth: 1,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
  },
  lastRow: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: RADIUS.lg,
    borderBottomRightRadius: RADIUS.lg,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  content: {
    flex: 1,
    gap: 4,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  description: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  timestamp: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
