import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ReportBarRow, ScreenHeader, SectionHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ReportsAnalyticsState } from '@/hooks/useReportsAnalytics';

interface MonthlyComparisonScreenProps {
  reportsState: ReportsAnalyticsState;
  onBack: () => void;
}

export function MonthlyComparisonScreen({
  reportsState,
  onBack,
}: MonthlyComparisonScreenProps) {
  const { monthlyComparison } = reportsState;

  const totalAcrossMonths = monthlyComparison.reduce(
    (sum, item) => sum + item.totalCollected,
    0,
  );
  const averageMonthly =
    monthlyComparison.length > 0
      ? Math.round(totalAcrossMonths / monthlyComparison.length)
      : 0;
  const highestMonth = monthlyComparison.reduce(
    (best, item) =>
      item.totalCollected > (best?.totalCollected ?? -1) ? item : best,
    monthlyComparison[0],
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Monthly Comparison"
        subtitle={`${monthlyComparison.length} months compared`}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>₹{totalAcrossMonths}</Text>
            <Text style={styles.kpiLabel}>Total Collected</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: COLORS.info }]}>
              ₹{averageMonthly}
            </Text>
            <Text style={styles.kpiLabel}>Monthly Average</Text>
          </View>
        </View>

        {highestMonth ? (
          <View style={styles.highlightCard}>
            <Text style={styles.highlightTitle}>Highest Collection Month</Text>
            <Text style={styles.highlightValue}>
              {highestMonth.label} • ₹{highestMonth.totalCollected}
            </Text>
            <Text style={styles.highlightSub}>
              Cash: ₹{highestMonth.cashCollected} • UPI: ₹
              {highestMonth.upiCollected} ({highestMonth.paymentCount} payments)
            </Text>
          </View>
        ) : null}

        <View style={styles.chartCard}>
          <SectionHeader
            title="Collection Bar Comparison"
            subtitle="Calculated from stored historical payment amounts"
          />

          <View style={styles.barsContainer}>
            {monthlyComparison.map((item) => (
              <ReportBarRow
                key={item.billingKey}
                label={item.label}
                valueText={`₹${item.totalCollected}`}
                subText={`Cash: ₹${item.cashCollected} • UPI: ₹${item.upiCollected} • ${item.paymentCount} payments`}
                ratio={item.barRatio}
                barColor={COLORS.primary}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: SPACING.xl + SPACING.md,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 4,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primary,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  highlightCard: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: 4,
  },
  highlightTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
    textTransform: 'uppercase',
  },
  highlightValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primary,
  },
  highlightSub: {
    fontSize: 12,
    color: COLORS.primaryDark,
  },
  chartCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.lg,
  },
  barsContainer: {
    gap: SPACING.lg,
  },
});
