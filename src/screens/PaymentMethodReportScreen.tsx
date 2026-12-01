import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MonthSelectorBar, ReportBarRow, ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ReportsAnalyticsState } from '@/hooks/useReportsAnalytics';
import { formatBillingMonthLabel } from '@/utils/paymentUtils';

interface PaymentMethodReportScreenProps {
  reportsState: ReportsAnalyticsState;
  onBack: () => void;
}

export function PaymentMethodReportScreen({
  reportsState,
  onBack,
}: PaymentMethodReportScreenProps) {
  const {
    selectedYear,
    selectedMonth,
    selectedMonthMethods,
    allTimeMethods,
    stepReportMonth,
  } = reportsState;

  const [scope, setScope] = useState<'month' | 'all'>('month');

  const summary = scope === 'month' ? selectedMonthMethods : allTimeMethods;
  const scopeLabel =
    scope === 'month'
      ? formatBillingMonthLabel(selectedYear, selectedMonth)
      : 'All Recorded Months';

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Payment Method Report"
        subtitle={scopeLabel}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.scopeRow}>
          <Pressable
            onPress={() => setScope('month')}
            style={[styles.scopeBtn, scope === 'month' && styles.scopeBtnActive]}
          >
            <Text
              style={[
                styles.scopeText,
                scope === 'month' && styles.scopeTextActive,
              ]}
            >
              Selected Month
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setScope('all')}
            style={[styles.scopeBtn, scope === 'all' && styles.scopeBtnActive]}
          >
            <Text
              style={[
                styles.scopeText,
                scope === 'all' && styles.scopeTextActive,
              ]}
            >
              All Recorded Months
            </Text>
          </Pressable>
        </View>

        {scope === 'month' ? (
          <MonthSelectorBar
            year={selectedYear}
            month={selectedMonth}
            onPrevMonth={() => stepReportMonth(-1)}
            onNextMonth={() => stepReportMonth(1)}
          />
        ) : null}

        <View style={styles.cardsRow}>
          <View style={styles.methodCard}>
            <Text style={styles.methodLabel}>Cash Collection</Text>
            <Text style={styles.methodAmount}>₹{summary.cashAmount}</Text>
            <Text style={styles.methodCount}>
              {summary.cashCount} {summary.cashCount === 1 ? 'payment' : 'payments'}
            </Text>
          </View>

          <View style={styles.methodCard}>
            <Text style={styles.methodLabel}>UPI Collection</Text>
            <Text style={[styles.methodAmount, { color: COLORS.info }]}>
              ₹{summary.upiAmount}
            </Text>
            <Text style={styles.methodCount}>
              {summary.upiCount} {summary.upiCount === 1 ? 'payment' : 'payments'}
            </Text>
          </View>
        </View>

        <View style={styles.visualCard}>
          <Text style={styles.visualTitle}>
            Cash vs UPI Comparison ({scopeLabel})
          </Text>
          <Text style={styles.visualTotal}>
            Total Collected: ₹{summary.totalCollected} ({summary.totalCount}{' '}
            payments)
          </Text>

          {summary.totalCollected > 0 ? (
            <View style={styles.stackedBar}>
              <View
                style={[
                  styles.stackedCash,
                  { flex: Math.max(summary.cashAmount, 0) },
                ]}
              />
              <View
                style={[
                  styles.stackedUpi,
                  { flex: Math.max(summary.upiAmount, 0) },
                ]}
              />
            </View>
          ) : (
            <View style={styles.emptyNotice}>
              <Text style={styles.emptyText}>
                No Cash or UPI payments recorded for {scopeLabel}.
              </Text>
            </View>
          )}

          <View style={styles.barsList}>
            <ReportBarRow
              label="Cash"
              valueText={`₹${summary.cashAmount} (${summary.cashPercent}%)`}
              subText={`${summary.cashCount} payments`}
              ratio={
                summary.totalCollected > 0
                  ? summary.cashAmount / summary.totalCollected
                  : 0
              }
              barColor={COLORS.primary}
            />
            <ReportBarRow
              label="UPI"
              valueText={`₹${summary.upiAmount} (${summary.upiPercent}%)`}
              subText={`${summary.upiCount} payments`}
              ratio={
                summary.totalCollected > 0
                  ? summary.upiAmount / summary.totalCollected
                  : 0
              }
              barColor={COLORS.info}
            />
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
  scopeRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  scopeBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scopeBtnActive: {
    backgroundColor: COLORS.primary,
  },
  scopeText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  scopeTextActive: {
    color: COLORS.textOnPrimary,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  methodCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 4,
  },
  methodLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  methodAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primary,
  },
  methodCount: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  visualCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  visualTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  visualTotal: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: -6,
  },
  stackedBar: {
    flexDirection: 'row',
    height: 14,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceAlt,
  },
  stackedCash: {
    backgroundColor: COLORS.primary,
  },
  stackedUpi: {
    backgroundColor: COLORS.info,
  },
  barsList: {
    gap: SPACING.md,
    paddingTop: SPACING.xs,
  },
  emptyNotice: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.warning,
  },
});
