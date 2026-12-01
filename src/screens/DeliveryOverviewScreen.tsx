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
  DeliveryBoyCard,
  ScreenHeader,
  SectionHeader,
} from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { DeliveryRoute, IconName } from '@/types';
import { getTodayIsoDate } from '@/utils/customerValidation';

interface DeliveryOverviewScreenProps {
  deliveryState: DeliveryManagementState;
  onNavigate: (route: DeliveryRoute) => void;
}

interface QuickModuleTile {
  title: string;
  subtitle: string;
  icon: IconName;
  route: DeliveryRoute;
}

const DELIVERY_MODULES: readonly QuickModuleTile[] = [
  {
    title: 'Daily Tracking',
    subtitle: 'Mark Delivered / Missed',
    icon: 'check',
    route: { name: 'tracking' },
  },
  {
    title: 'Assignments',
    subtitle: 'Assign & reassign routes',
    icon: 'route',
    route: { name: 'assignments' },
  },
  {
    title: 'Area Groups',
    subtitle: 'Customers by area',
    icon: 'mapPin',
    route: { name: 'areas' },
  },
  {
    title: 'Delivery History',
    subtitle: 'Filter past records',
    icon: 'calendar',
    route: { name: 'history' },
  },
];

export function DeliveryOverviewScreen({
  deliveryState,
  onNavigate,
}: DeliveryOverviewScreenProps) {
  const { width } = useWindowDimensions();
  const {
    deliveryBoys,
    deliveryBoyCounts,
    loading,
    refreshing,
    error,
    refresh,
    activeCustomers,
    unassignedActiveCustomers,
    getAssignedCustomersForBoy,
    getStatsForDate,
    deliveryRecords,
  } = deliveryState;

  const today = getTodayIsoDate();
  const todayStats = getStatsForDate(today);
  const hasTodayRecords = todayStats.delivered + todayStats.missed > 0;

  const tileWidth = useMemo(() => {
    const usable = Math.max(width - SPACING.lg * 2, 260);
    const cols = width >= 600 ? 4 : 2;
    return Math.floor((usable - SPACING.md * (cols - 1)) / cols);
  }, [width]);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Delivery Management"
        subtitle={`${deliveryBoyCounts.active} active delivery boys • ${activeCustomers.length} active subscribers`}
        rightLabel="Track Today"
        rightIcon="check"
        onRightPress={() => onNavigate({ name: 'tracking' })}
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
              accessibilityRole="button"
              accessibilityLabel="Retry loading delivery boys"
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.section}>
          <SectionHeader
            title="Today's Delivery Status"
            subtitle={`Date: ${today}`}
            actionLabel="History"
            onActionPress={() => onNavigate({ name: 'history' })}
          />
          <View style={styles.statsCard}>
            <View style={styles.statsRow}>
              <View style={styles.statCol}>
                <Text style={styles.statValue}>{todayStats.totalActive}</Text>
                <Text style={styles.statLabel}>Active</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={[styles.statValue, { color: COLORS.success }]}>
                  {todayStats.delivered}
                </Text>
                <Text style={styles.statLabel}>Delivered</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={[styles.statValue, { color: '#B91C1C' }]}>
                  {todayStats.missed}
                </Text>
                <Text style={styles.statLabel}>Missed</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={[styles.statValue, { color: COLORS.warning }]}>
                  {todayStats.unmarked}
                </Text>
                <Text style={styles.statLabel}>Pending</Text>
              </View>
            </View>
            <Text style={styles.statsHint}>
              {hasTodayRecords
                ? `Today's records updated manually by Admin (${deliveryRecords.length} total logs in history).`
                : `No deliveries marked yet for today. ${deliveryRecords.length} past records available in Delivery History.`}
            </Text>
          </View>
        </View>

        <View style={styles.unassignedCard}>
          <View style={styles.unassignedInfo}>
            <Text style={styles.unassignedTitle}>
              Unassigned Active Customers: {unassignedActiveCustomers.length}
            </Text>
            <Text style={styles.unassignedSubtitle}>
              {unassignedActiveCustomers.length > 0
                ? 'Every active customer requires one assigned delivery boy.'
                : 'All active customers are currently assigned to a delivery boy.'}
            </Text>
          </View>
          <Pressable
            onPress={() => onNavigate({ name: 'assignments' })}
            android_ripple={{ color: COLORS.primaryMuted }}
            style={styles.assignBtn}
          >
            <Text style={styles.assignBtnText}>
              {unassignedActiveCustomers.length > 0 ? 'Assign Now' : 'Manage'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Delivery Modules"
            subtitle="Manage routes, areas & daily logs"
          />
          <View style={styles.tilesGrid}>
            {DELIVERY_MODULES.map((item) => (
              <Pressable
                key={item.title}
                onPress={() => onNavigate(item.route)}
                android_ripple={{ color: COLORS.primaryMuted }}
                style={({ pressed }) => [
                  styles.moduleTile,
                  { width: tileWidth },
                  pressed && styles.moduleTilePressed,
                ]}
              >
                <View style={styles.tileIconBox}>
                  <AppIcon name={item.icon} size={18} color={COLORS.primary} />
                </View>
                <Text style={styles.tileTitle}>{item.title}</Text>
                <Text style={styles.tileSubtitle} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title={`Delivery Boys (${deliveryBoyCounts.total})`}
            subtitle="Tap a delivery boy to view, edit, or change status"
            actionLabel="Add Delivery Boy"
            onActionPress={() => onNavigate({ name: 'addBoy' })}
          />

          <View style={styles.countsStrip}>
            <View style={styles.countChip}>
              <Text style={[styles.countChipText, { color: COLORS.success }]}>
                Active: {deliveryBoyCounts.active}
              </Text>
            </View>
            <View style={styles.countChip}>
              <Text style={[styles.countChipText, { color: COLORS.textMuted }]}>
                Inactive: {deliveryBoyCounts.inactive}
              </Text>
            </View>
            <View style={styles.countChip}>
              <Text style={[styles.countChipText, { color: COLORS.primary }]}>
                Total: {deliveryBoyCounts.total}
              </Text>
            </View>
          </View>

          {loading && deliveryBoys.length === 0 ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.loadingText}>Loading delivery boys...</Text>
            </View>
          ) : deliveryBoys.length === 0 ? (
            <View style={styles.emptyBoysCard}>
              <Text style={styles.emptyBoysTitle}>No Delivery Boys Yet</Text>
              <Text style={styles.emptyBoysText}>
                Add at least one active delivery boy so Customer Management can
                assign subscribers.
              </Text>
              <Pressable
                onPress={() => onNavigate({ name: 'addBoy' })}
                accessibilityRole="button"
                android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
                style={styles.emptyAddBtn}
              >
                <AppIcon name="plus" size={14} color={COLORS.textOnPrimary} />
                <Text style={styles.emptyAddBtnText}>Add Delivery Boy</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.boysList}>
              {deliveryBoys.map((boy) => (
                <DeliveryBoyCard
                  key={boy.id}
                  deliveryBoy={boy}
                  assignedCount={getAssignedCustomersForBoy(boy.id).length}
                  onPress={(deliveryBoyId) =>
                    onNavigate({ name: 'boyDetails', deliveryBoyId })
                  }
                />
              ))}
            </View>
          )}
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
  section: {
    gap: SPACING.md,
  },
  statsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primary,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.divider,
  },
  statsHint: {
    fontSize: 12,
    color: COLORS.textSecondary,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm + 2,
  },
  unassignedCard: {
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
  unassignedInfo: {
    flex: 1,
    gap: 3,
  },
  unassignedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  unassignedSubtitle: {
    fontSize: 12,
    color: COLORS.primary,
  },
  assignBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  assignBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  tilesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  moduleTile: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: 6,
  },
  moduleTilePressed: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  tileIconBox: {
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
  tileTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  tileSubtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  boysList: {
    gap: SPACING.md,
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
  countsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  countChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  countChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  loadingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  emptyBoysCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emptyBoysTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptyBoysText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyAddBtn: {
    marginTop: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 3,
  },
  emptyAddBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
});
