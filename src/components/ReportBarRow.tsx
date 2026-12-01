import { StyleSheet, Text, View } from 'react-native';

import { COLORS, RADIUS, SPACING } from '@/constants/theme';

interface ReportBarRowProps {
  label: string;
  valueText: string;
  subText?: string;
  ratio: number;
  barColor?: string;
}

export function ReportBarRow({
  label,
  valueText,
  subText,
  ratio,
  barColor = COLORS.primary,
}: ReportBarRowProps) {
  const clampedPercent = Math.max(0, Math.min(Math.round(ratio * 100), 100));

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.valueText}>{valueText}</Text>
      </View>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${clampedPercent}%`,
              backgroundColor: barColor,
            },
          ]}
        />
      </View>

      {subText ? <Text style={styles.subText}>{subText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  label: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  valueText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  track: {
    height: 10,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceAlt,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
  subText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
