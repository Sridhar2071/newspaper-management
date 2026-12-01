import { useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DeliveryTrackingRow, ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { Customer, DeliveryStatus } from '@/types';
import { getTodayIsoDate, isValidIsoDate } from '@/utils/customerValidation';
import { shiftIsoDate } from '@/utils/deliveryUtils';

interface DailyDeliveryTrackingScreenProps {
  deliveryState: DeliveryManagementState;
  initialDate?: string;
  onBack: () => void;
  onOpenHistory: () => void;
}

export function DailyDeliveryTrackingScreen({
  deliveryState,
  initialDate,
  onBack,
  onOpenHistory,
}: DailyDeliveryTrackingScreenProps) {
  const {
    activeCustomers,
    getDeliveryBoyById,
    getRecordForCustomerDate,
    getStatsForDate,
    markDeliveryStatus,
  } = deliveryState;

  const today = getTodayIsoDate();
  const [selectedDate, setSelectedDate] = useState(initialDate ?? today);
  const [dateInput, setDateInput] = useState(initialDate ?? today);
  const [dateError, setDateError] = useState<string | undefined>();

  const stats = getStatsForDate(selectedDate);

  const applyDate = (nextDate: string) => {
    setSelectedDate(nextDate);
    setDateInput(nextDate);
    setDateError(undefined);
  };

  const handleDateInputChange = (value: string) => {
    setDateInput(value);
    if (isValidIsoDate(value.trim())) {
      setSelectedDate(value.trim());
      setDateError(undefined);
    } else {
      setDateError('Enter valid YYYY-MM-DD date');
    }
  };

  const handleMarkStatus = (
    customer: Customer,
    status: DeliveryStatus,
    note?: string,
  ) => {
    markDeliveryStatus({
      customerId: customer.id,
      deliveryBoyId: customer.deliveryBoyId,
      date: selectedDate,
      status,
      note,
    });
  };

  const renderCustomerRow = ({ item }: { item: Customer }) => {
    const boy = getDeliveryBoyById(item.deliveryBoyId);
    const record = getRecordForCustomerDate(item.id, selectedDate);
    return (
      <DeliveryTrackingRow
        customer={item}
        deliveryBoyName={boy?.name ?? 'Unassigned'}
        record={record}
        onMarkStatus={(status, note) => handleMarkStatus(item, status, note)}
      />
    );
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Daily Delivery Tracking"
        subtitle={`Active subscribers • ${selectedDate}`}
        onBack={onBack}
        rightLabel="History"
        rightIcon="calendar"
        onRightPress={onOpenHistory}
      />

      <FlatList
        data={activeCustomers}
        keyExtractor={(item) => item.id}
        renderItem={renderCustomerRow}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.dateCard}>
              <Text style={styles.dateHeading}>Select Delivery Date</Text>
              <View style={styles.dateControlsRow}>
                <Pressable
                  onPress={() => applyDate(shiftIsoDate(selectedDate, -1))}
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>&lt; Prev</Text>
                </Pressable>
                <TextInput
                  value={dateInput}
                  onChangeText={handleDateInputChange}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.textMuted}
                  maxLength={10}
                  style={styles.dateInput}
                />
                <Pressable
                  onPress={() => applyDate(shiftIsoDate(selectedDate, 1))}
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>Next &gt;</Text>
                </Pressable>
              </View>

              <View style={styles.quickDatesRow}>
                <Pressable
                  onPress={() => applyDate(shiftIsoDate(today, -1))}
                  style={[
                    styles.quickDateChip,
                    selectedDate === shiftIsoDate(today, -1) &&
                      styles.quickDateChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.quickDateText,
                      selectedDate === shiftIsoDate(today, -1) &&
                        styles.quickDateTextActive,
                    ]}
                  >
                    Yesterday
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => applyDate(today)}
                  style={[
                    styles.quickDateChip,
                    selectedDate === today && styles.quickDateChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.quickDateText,
                      selectedDate === today && styles.quickDateTextActive,
                    ]}
                  >
                    Today ({today})
                  </Text>
                </Pressable>
              </View>

              {dateError ? <Text style={styles.errorText}>{dateError}</Text> : null}
            </View>

            <View style={styles.summaryBar}>
              <Text style={styles.summaryItem}>Active: {stats.totalActive}</Text>
              <Text style={[styles.summaryItem, { color: COLORS.success }]}>
                Delivered: {stats.delivered}
              </Text>
              <Text style={[styles.summaryItem, { color: '#B91C1C' }]}>
                Missed: {stats.missed}
              </Text>
              <Text style={[styles.summaryItem, { color: COLORS.warning }]}>
                Pending: {stats.unmarked}
              </Text>
            </View>

            <View style={styles.policyNote}>
              <Text style={styles.policyNoteText}>
                Customer billing is independent of daily delivery status. Monthly
                billing continues on holidays.
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Active Customers</Text>
            <Text style={styles.emptyText}>
              Inactive customers are excluded from daily delivery tracking.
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
    padding: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  headerBlock: {
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  dateCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: SPACING.sm + 2,
  },
  dateHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  dateControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  stepBtn: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  dateInput: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 40,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  quickDatesRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  quickDateChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickDateChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  quickDateText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  quickDateTextActive: {
    color: COLORS.textOnPrimary,
  },
  errorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#DC2626',
  },
  summaryBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
  },
  summaryItem: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  policyNote: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  policyNoteText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: COLORS.primaryDark,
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
