import { useMemo } from 'react';
import {
  ActivityIndicator,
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
import type { PaymentManagementState } from '@/hooks/usePaymentManagement';
import type { IconName, PaymentRoute } from '@/types';

interface PaymentDashboardScreenProps {
  paymentState: PaymentManagementState;
  onNavigate: (route: PaymentRoute) => void;
}

interface PaymentNavTile {
  title: string;
  subtitle: string;
  icon: IconName;
  route: PaymentRoute;
}

const PAYMENT_TILES: readonly PaymentNavTile[] = [
  {
    title: 'Customer Payments',
    subtitle: 'All Paid & Pending status',
    icon: 'users',
    route: { name: 'list', initialFilter: 'all' },
  },
  {
    title: 'Record Pending',
    subtitle: 'Collect Cash or UPI',
    icon: 'creditCard',
    route: { name: 'list', initialFilter: 'pending' },
  },
  {
    title: 'Payment History',
    subtitle: 'Month & customer logs',
    icon: 'calendar',
    route: { name: 'history' },
  },
  {
    title: 'Billing Settings',
    subtitle: 'Global monthly rate config',
    icon: 'settings',
    route: { name: 'settings' },
  },
];

export function PaymentDashboardScreen({
  paymentState,
  onNavigate,
}: PaymentDashboardScreenProps) {
  const { width } = useWindowDimensions();
  const {
    selectedYear,
    selectedMonth,
    effectiveMonthlyAmount,
    monthlySummary,
    loading,
    refreshing,
    error,
    refresh,
    stepMonth,
  } = paymentState;

  const rateText =
    effectiveMonthlyAmount > 0 ? `₹${effectiveMonthlyAmount}/full month` : 'Rate not set';

  const cardWidth = useMemo(() => {
    const usable = Math.max(width - SPACING.lg * 2, 260);
    const cols = width >= 600 ? 4 : 2;
    return Math.floor((usable - SPACING.md * (cols - 1)) / cols);
  }, [width]);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Payment Management"
        subtitle={`Rate: ${rateText} • Rolling customer cycle`}
        rightLabel="Settings"
        rightIcon="settings"
        onRightPress={() => onNavigate({ name: 'settings' })}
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

        {loading && effectiveMonthlyAmount <= 0 ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading Supabase billing...</Text>
          </View>
        ) : null}
        <MonthSelectorBar
          year={selectedYear}
          month={selectedMonth}
          onPrevMonth={() => stepMonth(-1)}
          onNextMonth={() => stepMonth(1)}
        />

        <View style={styles.section}>
          <SectionHeader
            title="Monthly Summary"
            subtitle="Active customer billing overview"
            actionLabel="View List"
            onActionPress={() => onNavigate({ name: 'list', initialFilter: 'all' })}
          />

          <View style={styles.metricsGrid}>
            <View style={[styles.metricCard, { width: cardWidth }]}>
              <View style={[styles.iconWrap, { backgroundColor: COLORS.primarySoft }]}>
                <AppIcon name="users" size={18} color={COLORS.primary} />
              </View>
              <Text style={styles.metricValue}>
                {monthlySummary.totalActiveCustomers}
              </Text>
              <Text style={styles.metricLabel}>Active Customers</Text>
              <Text style={styles.metricHint}>1 newspaper each</Text>
            </View>

            <View style={[styles.metricCard, { width: cardWidth }]}>
              <View style={[styles.iconWrap, { backgroundColor: COLORS.successSoft }]}>
                <AppIcon name="wallet" size={18} color={COLORS.success} />
              </View>
              <Text style={[styles.metricValue, { color: COLORS.success }]}>
                ₹{monthlySummary.totalCollected}
              </Text>
              <Text style={styles.metricLabel}>Collected</Text>
              <Text style={styles.metricHint}>
                {monthlySummary.paidCount} customers paid
              </Text>
            </View>

            <View style={[styles.metricCard, { width: cardWidth }]}>
              <View style={[styles.iconWrap, { backgroundColor: COLORS.warningSoft }]}>
                <AppIcon name="clock" size={18} color={COLORS.warning} />
              </View>
              <Text style={[styles.metricValue, { color: COLORS.warning }]}>
                ₹{monthlySummary.totalPendingAmount}
              </Text>
              <Text style={styles.metricLabel}>Pending Dues</Text>
              <Text style={styles.metricHint}>
                {monthlySummary.pendingCount} completed unpaid periods
              </Text>
            </View>

            <View style={[styles.metricCard, { width: cardWidth }]}>
              <View style={[styles.iconWrap, { backgroundColor: COLORS.infoSoft }]}>
                <AppIcon name="check" size={18} color={COLORS.info} />
              </View>
              <Text style={[styles.metricValue, { color: COLORS.info }]}>
                {monthlySummary.paidCount} / {monthlySummary.pendingCount}
              </Text>
              <Text style={styles.metricLabel}>Paid / Due</Text>
              <Text style={styles.metricHint}>
                Month paid vs all due
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.settingsBanner}>
          <View style={styles.settingsInfo}>
            <Text style={styles.settingsTitle}>
              Global Subscription Rate: {rateText}
            </Text>
            <Text style={styles.settingsSub}>
              Rolling anniversary billing per customer • Cash &amp; UPI manual entry
            </Text>
          </View>
          <Pressable
            onPress={() => onNavigate({ name: 'settings' })}
            android_ripple={{ color: COLORS.primaryMuted }}
            style={styles.settingsBtn}
          >
            <Text style={styles.settingsBtnText}>Edit</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Payment Actions"
            subtitle="Manage collections, history & settings"
          />
          <View style={styles.metricsGrid}>
            {PAYMENT_TILES.map((tile) => (
              <Pressable
                key={tile.title}
                onPress={() => onNavigate(tile.route)}
                android_ripple={{ color: COLORS.primaryMuted }}
                style={({ pressed }) => [
                  styles.navTile,
                  { width: cardWidth },
                  pressed && styles.navTilePressed,
                ]}
              >
                <View style={styles.navIconBox}>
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
    gap: SPACING.md,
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
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  section: {
    gap: SPACING.md,
  },
  metricsGrid: {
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
    gap: 5,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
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
  settingsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.md + 2,
  },
  settingsInfo: {
    flex: 1,
    gap: 3,
  },
  settingsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  settingsSub: {
    fontSize: 12,
    color: COLORS.primary,
    lineHeight: 17,
  },
  settingsBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm,
  },
  settingsBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  navTile: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: 6,
  },
  navTilePressed: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  navIconBox: {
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
