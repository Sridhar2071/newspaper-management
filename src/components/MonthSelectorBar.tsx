import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { formatBillingMonthLabel } from '@/utils/paymentUtils';

interface MonthSelectorBarProps {
  year: number;
  month: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

export function MonthSelectorBar({
  year,
  month,
  onPrevMonth,
  onNextMonth,
}: MonthSelectorBarProps) {
  return (
    <View style={styles.container}>
      <Pressable
        onPress={onPrevMonth}
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        android_ripple={{ color: COLORS.primaryMuted }}
        style={styles.stepButton}
      >
        <Text style={styles.stepText}>&lt; Prev</Text>
      </Pressable>

      <View style={styles.centerLabel}>
        <AppIcon name="calendar" size={16} color={COLORS.primary} />
        <Text style={styles.monthText}>
          {formatBillingMonthLabel(year, month)}
        </Text>
      </View>

      <Pressable
        onPress={onNextMonth}
        accessibilityRole="button"
        accessibilityLabel="Next month"
        android_ripple={{ color: COLORS.primaryMuted }}
        style={styles.stepButton}
      >
        <Text style={styles.stepText}>Next &gt;</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm,
    gap: SPACING.sm,
  },
  stepButton: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  centerLabel: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  monthText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
});
