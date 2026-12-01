import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { StatCardItem, StatTone } from '@/types';

interface StatCardProps {
  item: StatCardItem;
  width: number;
}

const TONE_STYLES: Record<
  StatTone,
  { iconBg: string; iconColor: string; trendBg: string; trendColor: string }
> = {
  primary: {
    iconBg: COLORS.primarySoft,
    iconColor: COLORS.primary,
    trendBg: COLORS.primarySoft,
    trendColor: COLORS.primary,
  },
  success: {
    iconBg: COLORS.successSoft,
    iconColor: COLORS.success,
    trendBg: COLORS.successSoft,
    trendColor: COLORS.success,
  },
  warning: {
    iconBg: COLORS.warningSoft,
    iconColor: COLORS.warning,
    trendBg: COLORS.warningSoft,
    trendColor: COLORS.warning,
  },
  info: {
    iconBg: COLORS.infoSoft,
    iconColor: COLORS.info,
    trendBg: COLORS.infoSoft,
    trendColor: COLORS.info,
  },
};

export function StatCard({ item, width }: StatCardProps) {
  const tone = TONE_STYLES[item.tone];

  return (
    <View style={[styles.card, { width }]}>
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: tone.iconBg }]}>
          <AppIcon name={item.icon} size={18} color={tone.iconColor} />
        </View>
        <View style={[styles.trendPill, { backgroundColor: tone.trendBg }]}>
          <Text style={[styles.trendText, { color: tone.trendColor }]} numberOfLines={1}>
            {item.trend}
          </Text>
        </View>
      </View>

      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {item.value}
      </Text>
      <Text style={styles.label} numberOfLines={1}>
        {item.label}
      </Text>
      <Text style={styles.subtitle} numberOfLines={1}>
        {item.subtitle}
      </Text>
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
    gap: 6,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
    marginBottom: 4,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendPill: {
    flexShrink: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  trendText: {
    fontSize: 10,
    fontWeight: '700',
  },
  value: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
