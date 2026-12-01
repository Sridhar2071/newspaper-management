import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  AppIcon,
  CustomerCard,
  ScreenHeader,
} from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import type { Customer, CustomerStatus } from '@/types';

type CustomerFilter = 'all' | CustomerStatus;

interface CustomersListScreenProps {
  customerState: CustomerManagementState;
  onOpenDetails: (customerId: string) => void;
  onAddCustomer: () => void;
  onOpenRequests: () => void;
}

export function CustomersListScreen({
  customerState,
  onOpenDetails,
  onAddCustomer,
  onOpenRequests,
}: CustomersListScreenProps) {
  const {
    customers,
    counts,
    loading,
    refreshing,
    error,
    refresh,
    getDeliveryBoyById,
  } = customerState;
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomerFilter>('all');

  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return customers.filter((customer) => {
      const matchesStatus =
        statusFilter === 'all' || customer.status === statusFilter;

      if (!matchesStatus) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        customer.fullName.toLowerCase().includes(query) ||
        customer.mobileNumber.includes(query)
      );
    });
  }, [customers, searchQuery, statusFilter]);

  const filters: readonly { key: CustomerFilter; label: string }[] = [
    { key: 'all', label: `All (${counts.total})` },
    { key: 'active', label: `Active (${counts.active})` },
    { key: 'inactive', label: `Inactive (${counts.inactive})` },
  ];

  const renderCustomer = ({ item }: { item: Customer }) => {
    const deliveryBoy = getDeliveryBoyById(item.deliveryBoyId);
    return (
      <CustomerCard
        customer={item}
        deliveryBoyName={deliveryBoy?.name ?? 'Unassigned'}
        onOpenDetails={onOpenDetails}
      />
    );
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Customers"
        subtitle={`${counts.active} active • ${counts.total} total subscribers`}
        rightLabel="Add"
        rightIcon="plus"
        onRightPress={onAddCustomer}
      />

      <View style={styles.controlsContainer}>
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{error}</Text>
            <Pressable
              onPress={() => {
                void refresh();
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Retry loading customers"
            >
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={onOpenRequests}
          accessibilityRole="button"
          android_ripple={{ color: COLORS.primaryMuted }}
          style={styles.requestsBanner}
        >
          <View style={styles.requestsLeft}>
            <View style={styles.requestsIcon}>
              <AppIcon name="userCheck" size={18} color={COLORS.primary} />
            </View>
            <View style={styles.requestsTextGroup}>
              <Text style={styles.requestsTitle}>Customer Registration Requests</Text>
              <Text style={styles.requestsSubtitle}>
                {counts.pendingRequests > 0
                  ? `${counts.pendingRequests} awaiting admin approval`
                  : 'All registration requests reviewed'}
              </Text>
            </View>
          </View>

          <View style={styles.requestsRight}>
            {counts.pendingRequests > 0 ? (
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{counts.pendingRequests}</Text>
              </View>
            ) : null}
            <AppIcon name="chevronRight" size={16} color={COLORS.primary} />
          </View>
        </Pressable>

        <View style={styles.searchBox}>
          <AppIcon name="search" size={17} color={COLORS.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by customer name or phone..."
            placeholderTextColor={COLORS.textMuted}
            returnKeyType="search"
            style={styles.searchInput}
          />
          {searchQuery ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              accessibilityLabel="Clear search"
              style={styles.clearButton}
            >
              <AppIcon name="x" size={15} color={COLORS.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {filters.map((filter) => {
            const active = filter.key === statusFilter;
            return (
              <Pressable
                key={filter.key}
                onPress={() => setStatusFilter(filter.key)}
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

      <FlatList
        data={filteredCustomers}
        keyExtractor={(item) => item.id}
        renderItem={renderCustomer}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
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
        ListEmptyComponent={
          loading && customers.length === 0 ? (
            <View style={styles.emptyCard}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.emptyTitle}>Loading Customers...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Matching Customers</Text>
              <Text style={styles.emptyText}>
                Try adjusting your search query or status filter, or add a new customer.
              </Text>
            </View>
          )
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
  controlsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    gap: SPACING.md,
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
  requestsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  requestsLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  requestsIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestsTextGroup: {
    flex: 1,
    gap: 2,
  },
  requestsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  requestsSubtitle: {
    fontSize: 12,
    color: COLORS.primary,
  },
  requestsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 8,
  },
  clearButton: {
    padding: 4,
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
  listContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  separator: {
    height: SPACING.md,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
});
