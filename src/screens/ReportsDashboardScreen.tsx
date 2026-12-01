import { useMemo } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  AppIcon,
  MonthSelectorBar,
  ScreenHeader,
  SectionHeader,
} from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ReportsAnalyticsState } from '@/hooks/useReportsAnalytics';
import type { IconName, ReportRoute } from '@/types';
import { formatBillingMonthLabel } from '@/utils/paymentUtils';

interface ReportsDashboardScreenProps {
  reportsState: ReportsAnalyticsState;
  onBack: () => void;
  onNavigate: (route: ReportRoute) => void;
}

interface ReportTile {
  title: string;
  subtitle: string;
  icon: IconName;
  route: ReportRoute;
}

const REPORT_TILES: readonly ReportTile[] = [
  {
    title: 'Monthly Collection',
    subtitle: 'Cash, UPI & pending',
    icon: 'wallet',
    route: { name: 'monthlyCollection' },
  },
  {
    title: 'Payment Methods',
    subtitle: 'Cash vs UPI breakdown',
    icon: 'creditCard',
    route: { name: 'paymentMethods' },
  },
  {
    title: 'Customer Report',
    subtitle: 'By status & delivery boy',
    icon: 'users',
    route: { name: 'customers' },
  },
  {
    title: 'Monthly Comparison',
    subtitle: 'Compare across months',
    icon: 'barChart',
    route: { name: 'monthlyComparison' },
  },
];

export function ReportsDashboardScreen({
  reportsState,
  onBack,
  onNavigate,
}: ReportsDashboardScreenProps) {
  const { width } = useWindowDimensions();
  const {
    selectedYear,
    selectedMonth,
    monthlyReport,
    refreshing,
    error,
    refresh,
    stepReportMonth,
  } = reportsState;

  const cardWidth = useMemo(() => {
    const usable = Math.max(width - SPACING.lg * 2, 260);
    const cols = width >= 600 ? 3 : 2;
    return Math.floor((usable - SPACING.md * (cols - 1)) / cols);
  }, [width]);

  const monthLabel = formatBillingMonthLabel(selectedYear, selectedMonth);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Reports & Analytics"
        subtitle={`Admin Only • ${monthLabel}`}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void refresh();
            }}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{error}</Text>
            <Pressable
              onPress={() => {
                void refresh();
              }}
              hitSlop={8}
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.sampleBanner}>
          <Text style={styles.sampleTitle}>Live Billing &amp; Collection Metrics</Text>
          <Text style={styles.sampleText}>
            Totals below are calculated from live Supabase customer,
            rolling-cycle dues, and payment records without altering stored
            snapshots.
          </Text>
        </View>

        <MonthSelectorBar
          year={selectedYear}
          month={selectedMonth}
          onPrevMonth={() => stepReportMonth(-1)}
          onNextMonth={() => stepReportMonth(1)}
        />

        <View style={styles.section}>
          <SectionHeader
            title="Key Report Metrics"
            subtitle={`Calculated for ${monthLabel}`}
          />

          <View style={styles.grid}>
            <View style={[styles.metricCard, { width: cardWidth }]}>
              <Text style={styles.metricValue}>
                {monthlyReport.totalActiveCustomers}
              </Text>
              <Text style={styles.metricLabel}>Active Customers</Text>
              <Text style={styles.metricHint}>Subscribed accounts</Text>
            </View>

            <View style={[styles.metricCard, { width: cardWidth }]}>
              <Text style={[styles.metricValue, { color: COLORS.textSecondary }]}>
                {monthlyReport.totalInactiveCustomers}
              </Text>
              <Text style={styles.metricLabel}>Inactive Customers</Text>
              <Text style={styles.metricHint}>Excluded from active bills</Text>
            </View>

            <View style={[styles.metricCard, { width: cardWidth }]}>
              <Text style={[styles.metricValue, { color: COLORS.success }]}>
                ₹{monthlyReport.totalCollected}
              </Text>
              <Text style={styles.metricLabel}>Collected Amount</Text>
              <Text style={styles.metricHint}>
                {monthlyReport.totalPaymentCount} payments logged
              </Text>
            </View>

            <View style={[styles.metricCard, { width: cardWidth }]}>
              <Text style={[styles.metricValue, { color: COLORS.warning }]}>
                ₹{monthlyReport.totalPendingAmount}
              </Text>
              <Text style={styles.metricLabel}>Pending Dues</Text>
              <Text style={styles.metricHint}>Completed unpaid periods</Text>
            </View>

            <View style={[styles.metricCard, { width: cardWidth }]}>
              <Text style={[styles.metricValue, { color: COLORS.primary }]}>
                {monthlyReport.paidCustomersCount}
              </Text>
              <Text style={styles.metricLabel}>Customers Paid</Text>
              <Text style={styles.metricHint}>Active paid this month</Text>
            </View>

            <View style={[styles.metricCard, { width: cardWidth }]}>
              <Text style={[styles.metricValue, { color: '#B91C1C' }]}>
                {monthlyReport.pendingCustomersCount}
              </Text>
              <Text style={styles.metricLabel}>Pending Periods</Text>
              <Text style={styles.metricHint}>Completed cycles due</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Detailed Reports"
            subtitle="Explore month, method & customer breakdowns"
          />

          <View style={styles.grid}>
            {REPORT_TILES.map((tile) => (
              <Pressable
                key={tile.title}
                onPress={() => onNavigate(tile.route)}
                android_ripple={{ color: COLORS.primaryMuted }}
                style={({ pressed }) => [
                  styles.navCard,
                  { width: cardWidth },
                  pressed && styles.navCardPressed,
                ]}
              >
                <View style={styles.navIcon}>
                  <AppIcon name={tile.icon} size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.navTitle}>{tile.title}</Text>
                <Text style={styles.navSub} numberOfLines={1}>
                  {tile.subtitle}
                </Text>
              </Pressable>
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
    gap: SPACING.xl,
    paddingBottom: SPACING.xl + SPACING.md,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  sampleBanner: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.md + 2,
    gap: 4,
  },
  sampleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  sampleText: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.primary,
  },
  section: {
    gap: SPACING.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  metricCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: 4,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primary,
  },
  metricLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metricHint: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  navCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: 6,
  },
  navCardPressed: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  navIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  navTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  navSub: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
