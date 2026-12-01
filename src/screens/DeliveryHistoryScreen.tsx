import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { DeliveryHistoryCard, ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { DeliveryRecord, DeliveryStatus } from '@/types';

interface DeliveryHistoryScreenProps {
  deliveryState: DeliveryManagementState;
  onBack: () => void;
}

type StatusFilter = 'all' | DeliveryStatus;

export function DeliveryHistoryScreen({
  deliveryState,
  onBack,
}: DeliveryHistoryScreenProps) {
  const {
    deliveryBoys,
    availableHistoryDates,
    getFilteredHistory,
    getCustomerById,
    getDeliveryBoyById,
  } = deliveryState;

  const [selectedDate, setSelectedDate] = useState<string>('all');
  const [selectedBoyId, setSelectedBoyId] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('all');

  const filteredRecords = useMemo(
    () =>
      getFilteredHistory({
        date: selectedDate === 'all' ? undefined : selectedDate,
        deliveryBoyId: selectedBoyId,
        status: selectedStatus,
      }),
    [getFilteredHistory, selectedBoyId, selectedDate, selectedStatus],
  );

  const deliveredCount = useMemo(
    () => filteredRecords.filter((r) => r.status === 'delivered').length,
    [filteredRecords],
  );
  const missedCount = filteredRecords.length - deliveredCount;

  const renderRecord = ({ item }: { item: DeliveryRecord }) => {
    const customer = getCustomerById(item.customerId);
    const boy = getDeliveryBoyById(item.deliveryBoyId);

    return (
      <DeliveryHistoryCard
        record={item}
        customerName={customer?.fullName ?? 'Customer'}
        customerArea={customer?.area ?? 'Unknown Area'}
        deliveryBoyName={boy?.name ?? 'Unassigned'}
      />
    );
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Delivery History"
        subtitle={`${filteredRecords.length} matching records`}
        onBack={onBack}
      />

      <View style={styles.filtersContainer}>
        <View style={styles.countsRow}>
          <View style={styles.countCard}>
            <Text style={[styles.countValue, { color: COLORS.success }]}>
              {deliveredCount}
            </Text>
            <Text style={styles.countLabel}>Delivered</Text>
          </View>
          <View style={styles.countCard}>
            <Text style={[styles.countValue, { color: '#B91C1C' }]}>
              {missedCount}
            </Text>
            <Text style={styles.countLabel}>Missed</Text>
          </View>
          <View style={styles.countCard}>
            <Text style={styles.countValue}>{filteredRecords.length}</Text>
            <Text style={styles.countLabel}>Total</Text>
          </View>
        </View>

        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>Date</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipsRow}>
              <Pressable
                onPress={() => setSelectedDate('all')}
                style={[
                  styles.chip,
                  selectedDate === 'all' && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedDate === 'all' && styles.chipTextActive,
                  ]}
                >
                  All Dates
                </Text>
              </Pressable>
              {availableHistoryDates.map((date) => (
                <Pressable
                  key={date}
                  onPress={() => setSelectedDate(date)}
                  style={[styles.chip, selectedDate === date && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedDate === date && styles.chipTextActive,
                    ]}
                  >
                    {date}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>

        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>Delivery Boy</Text>
          <View style={styles.chipsRow}>
            <Pressable
              onPress={() => setSelectedBoyId('all')}
              style={[styles.chip, selectedBoyId === 'all' && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedBoyId === 'all' && styles.chipTextActive,
                ]}
              >
                All
              </Text>
            </Pressable>
            {deliveryBoys.map((boy) => (
              <Pressable
                key={boy.id}
                onPress={() => setSelectedBoyId(boy.id)}
                style={[
                  styles.chip,
                  selectedBoyId === boy.id && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedBoyId === boy.id && styles.chipTextActive,
                  ]}
                >
                  {boy.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>Status</Text>
          <View style={styles.chipsRow}>
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'delivered', label: 'Delivered' },
                { key: 'missed', label: 'Missed' },
              ] as const
            ).map((statusOption) => (
              <Pressable
                key={statusOption.key}
                onPress={() => setSelectedStatus(statusOption.key)}
                style={[
                  styles.chip,
                  selectedStatus === statusOption.key && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedStatus === statusOption.key && styles.chipTextActive,
                  ]}
                >
                  {statusOption.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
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
            <Text style={styles.emptyTitle}>No Delivery Records Found</Text>
            <Text style={styles.emptyText}>
              Try changing the date, delivery boy, or status filter.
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
  filtersContainer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    gap: SPACING.sm + 2,
  },
  countsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  countCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.sm + 2,
    alignItems: 'center',
  },
  countValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primary,
  },
  countLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  filterGroup: {
    gap: 5,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
