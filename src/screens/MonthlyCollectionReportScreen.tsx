import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  MonthSelectorBar,
  ReportBarRow,
  ScreenHeader,
  SectionHeader,
} from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ReportsAnalyticsState } from '@/hooks/useReportsAnalytics';
import {
  formatBillingKeyLabel,
  formatBillingMonthLabel,
} from '@/utils/paymentUtils';

interface MonthlyCollectionReportScreenProps {
  reportsState: ReportsAnalyticsState;
  onBack: () => void;
}

export function MonthlyCollectionReportScreen({
  reportsState,
  onBack,
}: MonthlyCollectionReportScreenProps) {
  const {
    selectedYear,
    selectedMonth,
    selectedBillingKey,
    availableBillingKeys,
    monthlyReport,
    monthlyComparison,
    stepReportMonth,
    setReportMonthByKey,
  } = reportsState;

  const monthLabel = formatBillingMonthLabel(selectedYear, selectedMonth);
  const expectedTotal =
    monthlyReport.totalCollected + monthlyReport.totalPendingAmount;
  const collectionRatio =
    expectedTotal > 0 ? monthlyReport.totalCollected / expectedTotal : 0;

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Monthly Collection Report"
        subtitle={monthLabel}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <MonthSelectorBar
          year={selectedYear}
          month={selectedMonth}
          onPrevMonth={() => stepReportMonth(-1)}
          onNextMonth={() => stepReportMonth(1)}
        />

        {availableBillingKeys.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipsRow}>
              {availableBillingKeys.map((key) => {
                const active = key === selectedBillingKey;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setReportMonthByKey(key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {formatBillingKeyLabel(key)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        ) : null}

        <View style={styles.summaryCard}>
          <Text style={styles.cardHeading}>{monthLabel} Summary</Text>

          <View style={styles.row}>
            <Text style={styles.label}>Total Collected</Text>
            <Text style={[styles.value, { color: COLORS.success }]}>
              ₹{monthlyReport.totalCollected}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>
              Cash Collection ({monthlyReport.cashCount} payments)
            </Text>
            <Text style={styles.value}>₹{monthlyReport.cashCollected}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>
              UPI Collection ({monthlyReport.upiCount} payments)
            </Text>
            <Text style={styles.value}>₹{monthlyReport.upiCollected}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Total Pending Amount</Text>
            <Text style={[styles.value, { color: COLORS.warning }]}>
              ₹{monthlyReport.totalPendingAmount}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Paid Customers (Active)</Text>
            <Text style={styles.value}>{monthlyReport.paidCustomersCount}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Pending Periods (Completed Due)</Text>
            <Text style={styles.value}>
              {monthlyReport.pendingCustomersCount}
            </Text>
          </View>

          <View style={styles.progressWrap}>
            <ReportBarRow
              label="Collection Progress"
              valueText={`${Math.round(collectionRatio * 100)}%`}
              subText={`₹${monthlyReport.totalCollected} collected vs ₹${monthlyReport.totalPendingAmount} pending`}
              ratio={collectionRatio}
              barColor={COLORS.primary}
            />
          </View>

          {monthlyReport.totalPaymentCount === 0 ? (
            <View style={styles.emptyNotice}>
              <Text style={styles.emptyNoticeText}>
                No payment records recorded for {monthLabel} yet.
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="All Recorded Months"
            subtitle="Tap any month to inspect its breakdown"
          />
          {monthlyComparison.map((month) => (
            <Pressable
              key={month.billingKey}
              onPress={() => setReportMonthByKey(month.billingKey)}
              style={[
                styles.monthRowCard,
                month.billingKey === selectedBillingKey &&
                  styles.monthRowCardActive,
              ]}
            >
              <View style={styles.monthRowInfo}>
                <Text style={styles.monthRowTitle}>{month.label}</Text>
                <Text style={styles.monthRowSub}>
                  Cash: ₹{month.cashCollected} • UPI: ₹{month.upiCollected} (
                  {month.paymentCount} payments)
                </Text>
              </View>
              <Text style={styles.monthRowTotal}>₹{month.totalCollected}</Text>
            </Pressable>
          ))}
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
  chipsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.textOnPrimary,
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  label: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  value: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  progressWrap: {
    paddingTop: SPACING.xs,
  },
  emptyNotice: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  emptyNoticeText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.warning,
  },
  section: {
    gap: SPACING.md,
  },
  monthRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
  },
  monthRowCardActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  monthRowInfo: {
    flex: 1,
    gap: 3,
  },
  monthRowTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  monthRowSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  monthRowTotal: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
