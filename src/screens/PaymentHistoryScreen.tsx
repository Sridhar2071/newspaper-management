import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { PaymentHistoryCard, ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { PaymentManagementState } from '@/hooks/usePaymentManagement';
import type { PaymentRecord } from '@/types';
import { formatBillingKeyLabel } from '@/utils/paymentUtils';

interface PaymentHistoryScreenProps {
  paymentState: PaymentManagementState;
  initialMode?: 'month' | 'customer';
  onBack: () => void;
}

export function PaymentHistoryScreen({
  paymentState,
  initialMode = 'month',
  onBack,
}: PaymentHistoryScreenProps) {
  const {
    paymentRecords,
    availableBillingKeys,
    customers,
    getCustomerById,
  } = paymentState;

  const [viewMode, setViewMode] = useState<'month' | 'customer'>(initialMode);
  const [selectedBillingKey, setSelectedBillingKey] = useState<string>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('all');

  const filteredRecords = useMemo(() => {
    const list = paymentRecords.filter((record) => {
      if (viewMode === 'month') {
        return (
          selectedBillingKey === 'all' || record.billingKey === selectedBillingKey
        );
      }
      return (
        selectedCustomerId === 'all' || record.customerId === selectedCustomerId
      );
    });

    return [...list].sort((a, b) =>
      (b.paymentDate ?? '').localeCompare(a.paymentDate ?? ''),
    );
  }, [paymentRecords, selectedBillingKey, selectedCustomerId, viewMode]);

  const totalCollected = useMemo(
    () => filteredRecords.reduce((sum, record) => sum + record.amount, 0),
    [filteredRecords],
  );

  const renderRecord = ({ item }: { item: PaymentRecord }) => {
    const customer = getCustomerById(item.customerId);
    return (
      <PaymentHistoryCard
        record={item}
        customerName={customer?.fullName ?? 'Unknown Customer'}
        customerMobile={customer?.mobileNumber ?? ''}
      />
    );
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Payment History"
        subtitle={`${filteredRecords.length} payment records`}
        onBack={onBack}
      />

      <View style={styles.controls}>
        <View style={styles.modeRow}>
          <Pressable
            onPress={() => setViewMode('month')}
            style={[
              styles.modeBtn,
              viewMode === 'month' && styles.modeBtnActive,
            ]}
          >
            <Text
              style={[
                styles.modeBtnText,
                viewMode === 'month' && styles.modeBtnTextActive,
              ]}
            >
              Month-wise
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setViewMode('customer')}
            style={[
              styles.modeBtn,
              viewMode === 'customer' && styles.modeBtnActive,
            ]}
          >
            <Text
              style={[
                styles.modeBtnText,
                viewMode === 'customer' && styles.modeBtnTextActive,
              ]}
            >
              Customer-wise
            </Text>
          </Pressable>
        </View>

        {viewMode === 'month' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipsRow}>
              <Pressable
                onPress={() => setSelectedBillingKey('all')}
                style={[
                  styles.chip,
                  selectedBillingKey === 'all' && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedBillingKey === 'all' && styles.chipTextActive,
                  ]}
                >
                  All Months
                </Text>
              </Pressable>
              {availableBillingKeys.map((key) => (
                <Pressable
                  key={key}
                  onPress={() => setSelectedBillingKey(key)}
                  style={[
                    styles.chip,
                    selectedBillingKey === key && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedBillingKey === key && styles.chipTextActive,
                    ]}
                  >
                    {formatBillingKeyLabel(key)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipsRow}>
              <Pressable
                onPress={() => setSelectedCustomerId('all')}
                style={[
                  styles.chip,
                  selectedCustomerId === 'all' && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedCustomerId === 'all' && styles.chipTextActive,
                  ]}
                >
                  All Customers
                </Text>
              </Pressable>
              {customers.map((customer) => (
                <Pressable
                  key={customer.id}
                  onPress={() => setSelectedCustomerId(customer.id)}
                  style={[
                    styles.chip,
                    selectedCustomerId === customer.id && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedCustomerId === customer.id &&
                        styles.chipTextActive,
                    ]}
                  >
                    {customer.fullName}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        )}

        <View style={styles.summaryStrip}>
          <Text style={styles.summaryText}>
            Records: {filteredRecords.length}
          </Text>
          <Text style={styles.summaryAmount}>
            Total Collected: ₹{totalCollected}
          </Text>
        </View>

        <Text style={styles.snapshotNote}>
          Historical payment amounts are preserved as snapshots and never change if
          the subscription rate is updated later.
        </Text>
      </View>

      <FlatList
        data={filteredRecords}
        keyExtractor={(item) => item.id}
        renderItem={renderRecord}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Payment History</Text>
            <Text style={styles.emptyText}>
              No recorded payments match the current filter.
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
  controls: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    gap: SPACING.md,
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: COLORS.primary,
  },
  modeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modeBtnTextActive: {
    color: COLORS.textOnPrimary,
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
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
  },
  summaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  summaryAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
  },
  snapshotNote: {
    fontSize: 11,
    color: COLORS.textMuted,
    lineHeight: 16,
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
