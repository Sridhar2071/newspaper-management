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
  CustomerPaymentCard,
  MonthSelectorBar,
  ScreenHeader,
} from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { PaymentManagementState } from '@/hooks/usePaymentManagement';
import type { CustomerMonthlyPaymentItem, PaymentListFilter } from '@/types';
import { formatBillingKey } from '@/utils/paymentUtils';

interface CustomerPaymentListScreenProps {
  paymentState: PaymentManagementState;
  initialFilter?: PaymentListFilter;
  onBack: () => void;
  onRecordPayment: (
    customerId: string,
    periodStartDate: string,
    periodEndDate: string,
    dueDate: string,
    amount: number,
  ) => void;
}

export function CustomerPaymentListScreen({
  paymentState,
  initialFilter = 'all',
  onBack,
  onRecordPayment,
}: CustomerPaymentListScreenProps) {
  const {
    selectedYear,
    selectedMonth,
    monthlyPaymentItems,
    loading,
    refreshing,
    error,
    refresh,
    stepMonth,
  } = paymentState;

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<PaymentListFilter>(initialFilter);
  const [scope, setScope] = useState<'all_due' | 'month'>('all_due');

  const selectedBillingKey = formatBillingKey(selectedYear, selectedMonth);

  const scopedItems = useMemo(() => {
    if (scope === 'all_due') {
      return monthlyPaymentItems;
    }
    return monthlyPaymentItems.filter(
      (item) => item.billingKey === selectedBillingKey,
    );
  }, [monthlyPaymentItems, scope, selectedBillingKey]);

  const counts = useMemo(() => {
    let paid = 0;
    let pending = 0;
    for (const item of scopedItems) {
      if (item.status === 'paid') {
        paid += 1;
      } else {
        pending += 1;
      }
    }
    return { total: scopedItems.length, paid, pending };
  }, [scopedItems]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return scopedItems.filter((item) => {
      if (filter !== 'all' && item.status !== filter) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        item.customer.fullName.toLowerCase().includes(query) ||
        item.customer.mobileNumber.includes(query)
      );
    });
  }, [filter, scopedItems, searchQuery]);

  const filterOptions: readonly { key: PaymentListFilter; label: string }[] = [
    { key: 'all', label: `All (${counts.total})` },
    { key: 'paid', label: `Paid (${counts.paid})` },
    { key: 'pending', label: `Pending (${counts.pending})` },
  ];

  const renderItem = ({ item }: { item: CustomerMonthlyPaymentItem }) => (
    <CustomerPaymentCard
      item={item}
      onRecordPayment={(selected) =>
        onRecordPayment(
          selected.customer.id,
          selected.periodStartDate,
          selected.periodEndDate,
          selected.dueDate,
          selected.amount,
        )
      }
    />
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Customer Payments"
        subtitle={`${counts.paid} paid • ${counts.pending} completed dues pending`}
        onBack={onBack}
      />

      <View style={styles.controls}>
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

        <View style={styles.scopeRow}>
          <Pressable
            onPress={() => setScope('all_due')}
            style={[
              styles.scopeBtn,
              scope === 'all_due' && styles.scopeBtnActive,
            ]}
          >
            <Text
              style={[
                styles.scopeBtnText,
                scope === 'all_due' && styles.scopeBtnTextActive,
              ]}
            >
              All Completed Periods
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setScope('month')}
            style={[styles.scopeBtn, scope === 'month' && styles.scopeBtnActive]}
          >
            <Text
              style={[
                styles.scopeBtnText,
                scope === 'month' && styles.scopeBtnTextActive,
              ]}
            >
              Filter by Due Month
            </Text>
          </Pressable>
        </View>

        {scope === 'month' ? (
          <MonthSelectorBar
            year={selectedYear}
            month={selectedMonth}
            onPrevMonth={() => stepMonth(-1)}
            onNextMonth={() => stepMonth(1)}
          />
        ) : null}

        <View style={styles.searchBox}>
          <AppIcon name="search" size={17} color={COLORS.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by customer name or mobile..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {searchQuery ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              style={styles.clearBtn}
            >
              <AppIcon name="x" size={15} color={COLORS.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {filterOptions.map((option) => {
            const active = option.key === filter;
            return (
              <Pressable
                key={option.key}
                onPress={() => setFilter(option.key)}
                android_ripple={{ color: COLORS.primaryMuted }}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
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
          loading && filteredItems.length === 0 ? (
            <View style={styles.emptyCard}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.emptyTitle}>Loading Billing Periods...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Completed Billing Periods</Text>
              <Text style={styles.emptyText}>
                Pending charges appear only after a customer&apos;s full rolling
                subscription month is completed.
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
  controls: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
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
  scopeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  scopeBtnTextActive: {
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
  clearBtn: {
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
  },
});
