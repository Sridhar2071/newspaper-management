import { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  ActivityItemRow,
  DashboardHeader,
  QuickActionCard,
  SectionHeader,
  StatCard,
} from '@/components';
import { APP_INFO } from '@/constants/app';
import { ADMIN_PROFILE, QUICK_ACTIONS } from '@/constants/dashboardData';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { PaymentManagementState } from '@/hooks/usePaymentManagement';
import type {
  ActivityCategory,
  ActivityItem,
  CustomerRoute,
  DeliveryRoute,
  PaymentRoute,
  QuickActionItem,
  ReportRoute,
  StatCardItem,
  VerifiedAdminProfile,
} from '@/types';
import {
  formatBillingKey,
  formatBillingMonthLabel,
  getCurrentBillingPeriod,
} from '@/utils/paymentUtils';

type ActivityFilter = 'all' | ActivityCategory;

interface AdminDashboardScreenProps {
  adminProfile?: VerifiedAdminProfile | null;
  customerState: CustomerManagementState;
  deliveryState: DeliveryManagementState;
  paymentState: PaymentManagementState;
  onOpenCustomerRoute?: (route: CustomerRoute) => void;
  onOpenDeliveryRoute?: (route: DeliveryRoute) => void;
  onOpenPaymentRoute?: (route: PaymentRoute) => void;
  onOpenReportsRoute?: (route: ReportRoute) => void;
}

const ACTIVITY_FILTERS: readonly { key: ActivityFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'registration', label: 'Registrations' },
  { key: 'payment', label: 'Payments' },
  { key: 'delivery', label: 'Deliveries' },
];

function computeInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) {
    return ADMIN_PROFILE.initials;
  }
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function AdminDashboardScreen({
  adminProfile = null,
  customerState,
  deliveryState,
  paymentState,
  onOpenCustomerRoute,
  onOpenDeliveryRoute,
  onOpenPaymentRoute,
  onOpenReportsRoute,
}: AdminDashboardScreenProps) {
  const { width } = useWindowDimensions();
  const [selectedFilter, setSelectedFilter] = useState<ActivityFilter>('all');

  const {
    customers,
    requests,
    counts,
    loading: customerLoading,
    refreshing: customerRefreshing,
    error: customerError,
    getCustomerById,
  } = customerState;

  const { deliveryBoyCounts } = deliveryState;

  const {
    rawPaymentRecords,
    monthlySummary,
    loading: paymentLoading,
    refreshing: paymentRefreshing,
    error: paymentError,
    refresh: refreshAll,
  } = paymentState;

  const layout = useMemo(() => {
    const horizontalPadding = SPACING.lg;
    const gap = SPACING.md;
    const usableWidth = Math.max(width - horizontalPadding * 2, 260);
    const isTablet = width >= 600;
    const statCols = isTablet ? 4 : 2;
    const actionCols = isTablet ? 3 : 2;

    return {
      statCardWidth: Math.floor((usableWidth - gap * (statCols - 1)) / statCols),
      actionCardWidth: Math.floor((usableWidth - gap * (actionCols - 1)) / actionCols),
    };
  }, [width]);

  const currentMonthMetrics = useMemo(() => {
    const period = getCurrentBillingPeriod();
    const billingKey = formatBillingKey(period.year, period.month);
    const monthLabel = formatBillingMonthLabel(period.year, period.month);

    let collected = 0;
    let paidCount = 0;
    for (const record of rawPaymentRecords) {
      if (record.status === 'paid' && record.billingKey === billingKey) {
        collected += record.amount;
        paidCount += 1;
      }
    }

    return { collected, paidCount, monthLabel };
  }, [rawPaymentRecords]);

  const dashboardStats: readonly StatCardItem[] = useMemo(
    () => [
      {
        id: 'total-customers',
        label: 'Total Customers',
        value:
          customerLoading && counts.total === 0 ? '...' : String(counts.total),
        subtitle: `${counts.active} active • ${counts.inactive} inactive`,
        trend: customerLoading ? 'Syncing' : 'Live',
        icon: 'users',
        tone: 'primary',
      },
      {
        id: 'monthly-collection',
        label: 'Monthly Collection',
        value:
          paymentLoading && rawPaymentRecords.length === 0
            ? '...'
            : `₹${currentMonthMetrics.collected}`,
        subtitle: `${currentMonthMetrics.paidCount} payment${currentMonthMetrics.paidCount === 1 ? '' : 's'} • ${currentMonthMetrics.monthLabel}`,
        trend: paymentLoading ? 'Syncing' : 'Live',
        icon: 'wallet',
        tone: 'success',
      },
      {
        id: 'pending-payments',
        label: 'Pending Payments',
        value:
          paymentLoading && customers.length === 0
            ? '...'
            : `₹${monthlySummary.totalPendingAmount}`,
        subtitle: `${monthlySummary.pendingCount} completed due${monthlySummary.pendingCount === 1 ? '' : 's'}`,
        trend: paymentLoading ? 'Syncing' : 'Live',
        icon: 'clock',
        tone: 'warning',
      },
      {
        id: 'active-delivery-boys',
        label: 'Active Delivery Boys',
        value:
          customerLoading && deliveryBoyCounts.total === 0
            ? '...'
            : String(deliveryBoyCounts.active),
        subtitle: `${deliveryBoyCounts.active} of ${deliveryBoyCounts.total} active`,
        trend: customerLoading ? 'Syncing' : 'Live',
        icon: 'truck',
        tone: 'info',
      },
    ],
    [
      counts.active,
      counts.inactive,
      counts.total,
      currentMonthMetrics.collected,
      currentMonthMetrics.monthLabel,
      currentMonthMetrics.paidCount,
      customerLoading,
      customers.length,
      deliveryBoyCounts.active,
      deliveryBoyCounts.total,
      monthlySummary.pendingCount,
      monthlySummary.totalPendingAmount,
      paymentLoading,
      rawPaymentRecords.length,
    ],
  );

  const quickActions: readonly QuickActionItem[] = useMemo(
    () =>
      QUICK_ACTIONS.map((action) => {
        if (action.id === 'approve-requests') {
          return {
            ...action,
            subtitle:
              counts.pendingRequests > 0
                ? `${counts.pendingRequests} pending approval${counts.pendingRequests === 1 ? '' : 's'}`
                : 'No pending requests',
            badgeCount:
              counts.pendingRequests > 0 ? counts.pendingRequests : undefined,
          };
        }
        return action;
      }),
    [counts.pendingRequests],
  );

  const recentActivities: readonly ActivityItem[] = useMemo(() => {
    const items: (ActivityItem & { sortKey: string })[] = [];

    for (const payment of rawPaymentRecords) {
      if (payment.status !== 'paid') {
        continue;
      }
      const customer = getCustomerById(payment.customerId);
      const dateStr = payment.paymentDate ?? payment.dueDate ?? '';
      items.push({
        id: `pay-${payment.id}`,
        category: 'payment',
        title: 'Payment Recorded',
        description: `${customer?.fullName ?? 'Subscriber'} • ${(payment.method ?? 'cash').toUpperCase()} (${payment.billingKey})`,
        timestamp: dateStr || payment.billingKey,
        badgeText: `₹${payment.amount} Paid`,
        sortKey: dateStr || payment.billingKey,
      });
    }

    for (const req of requests) {
      items.push({
        id: `req-${req.id}`,
        category: 'registration',
        title: 'Pending Subscription Request',
        description: `${req.fullName} • ${req.mobileNumber}`,
        timestamp: req.requestedDate,
        badgeText: 'Pending',
        sortKey: req.requestedDate,
      });
    }

    for (const customer of customers) {
      items.push({
        id: `cust-${customer.id}`,
        category: 'registration',
        title:
          customer.status === 'active'
            ? 'Active Subscriber'
            : 'Inactive Subscriber',
        description: `${customer.fullName} • ${customer.area}`,
        timestamp: customer.joiningDate,
        badgeText: customer.status === 'active' ? 'Active' : 'Inactive',
        sortKey: customer.joiningDate,
      });
    }

    return items
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .slice(0, 15)
      .map(({ sortKey: _sortKey, ...rest }) => rest);
  }, [customers, getCustomerById, rawPaymentRecords, requests]);

  const filteredActivities = useMemo(() => {
    if (selectedFilter === 'all') {
      return recentActivities;
    }
    return recentActivities.filter((item) => item.category === selectedFilter);
  }, [recentActivities, selectedFilter]);

  const adminDisplayName = adminProfile?.fullName ?? ADMIN_PROFILE.name;
  const adminRoleLabel = adminProfile?.roleLabel ?? ADMIN_PROFILE.role;
  const adminAgencyName = adminProfile?.agencyName ?? APP_INFO.name;
  const adminInitials = adminProfile
    ? computeInitials(adminProfile.fullName)
    : ADMIN_PROFILE.initials;

  const combinedError = customerError ?? paymentError ?? null;
  const isRefreshing = customerRefreshing || paymentRefreshing;

  const handleProfilePress = () => {
    Alert.alert(
      adminDisplayName,
      `${adminRoleLabel} • ${adminAgencyName}`,
    );
  };

  const handleQuickActionPress = (action: QuickActionItem) => {
    if (onOpenCustomerRoute) {
      if (action.id === 'approve-requests') {
        onOpenCustomerRoute({ name: 'requests' });
        return;
      }
      if (action.id === 'add-customer') {
        onOpenCustomerRoute({ name: 'add' });
        return;
      }
      if (action.id === 'assign-delivery-boy') {
        if (onOpenDeliveryRoute) {
          onOpenDeliveryRoute({ name: 'assignments' });
          return;
        }
        onOpenCustomerRoute({ name: 'list' });
        return;
      }
    }

    if (onOpenPaymentRoute) {
      if (action.id === 'record-payment') {
        onOpenPaymentRoute({ name: 'list', initialFilter: 'pending' });
        return;
      }
      if (action.id === 'generate-monthly-bill') {
        onOpenPaymentRoute({ name: 'dashboard' });
        return;
      }
    }

    if (onOpenReportsRoute && action.id === 'view-reports') {
      onOpenReportsRoute({ name: 'dashboard' });
      return;
    }

    Alert.alert(action.title, action.subtitle);
  };

  const renderHeaderContent = () => (
    <View style={styles.sectionsContainer}>
      {combinedError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{combinedError}</Text>
          <Pressable
            onPress={() => {
              void refreshAll();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Retry loading dashboard"
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Key Overview"
          subtitle={`Live Supabase data • ${currentMonthMetrics.monthLabel}`}
        />
        <View style={styles.grid}>
          {dashboardStats.map((stat) => (
            <StatCard key={stat.id} item={stat} width={layout.statCardWidth} />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Quick Actions"
          subtitle="Frequent daily admin tasks"
        />
        <View style={styles.grid}>
          {quickActions.map((action) => (
            <QuickActionCard
              key={action.id}
              item={action}
              width={layout.actionCardWidth}
              onPress={handleQuickActionPress}
            />
          ))}
        </View>
      </View>

      <View style={styles.activitiesHeader}>
        <SectionHeader
          title="Recent Activities"
          subtitle="Live customer, request & payment records"
        />
        <View style={styles.filterRow}>
          {ACTIVITY_FILTERS.map((filter) => {
            const active = filter.key === selectedFilter;
            return (
              <Pressable
                key={filter.key}
                onPress={() => setSelectedFilter(filter.key)}
                android_ripple={{ color: COLORS.primaryMuted }}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );

  const renderActivityItem = ({
    item,
    index,
  }: {
    item: ActivityItem;
    index: number;
  }) => (
    <ActivityItemRow
      item={item}
      isFirst={index === 0}
      isLast={index === filteredActivities.length - 1}
    />
  );

  return (
    <View style={styles.screen}>
      <DashboardHeader
        appTitle={adminAgencyName}
        greeting={`Welcome, ${adminDisplayName}`}
        roleLabel={adminRoleLabel}
        initials={adminInitials}
        onProfilePress={handleProfilePress}
      />

      <FlatList
        data={filteredActivities}
        keyExtractor={(item) => item.id}
        renderItem={renderActivityItem}
        ListHeaderComponent={renderHeaderContent}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void refreshAll();
            }}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {selectedFilter === 'delivery'
                ? 'No Delivery Logs in Database'
                : 'No Recorded Activity Yet'}
            </Text>
            <Text style={styles.emptyText}>
              {selectedFilter === 'delivery'
                ? 'Daily delivery tracking is not stored in Supabase. Active delivery boy counts are shown above.'
                : 'Real customer, registration request, and payment records will appear here once recorded.'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  sectionsContainer: {
    gap: SPACING.xl,
    marginBottom: SPACING.md,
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
  section: {
    gap: SPACING.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  activitiesHeader: {
    gap: SPACING.md,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  filterChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 3,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: COLORS.textOnPrimary,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptyText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});
