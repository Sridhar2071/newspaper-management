import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { ReportsAnalyticsState } from '@/hooks/useReportsAnalytics';
import type { CustomerStatus } from '@/types';

interface CustomerReportScreenProps {
  reportsState: ReportsAnalyticsState;
  onBack: () => void;
}

type StatusFilter = 'all' | CustomerStatus;

export function CustomerReportScreen({
  reportsState,
  onBack,
}: CustomerReportScreenProps) {
  const { customerReport } = reportsState;
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Customer Report"
        subtitle={`${customerReport.totalCustomers} total • ${customerReport.activeCustomers} active`}
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>
              {customerReport.totalCustomers}
            </Text>
            <Text style={styles.summaryLabel}>Total</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, { color: COLORS.success }]}>
              {customerReport.activeCustomers}
            </Text>
            <Text style={styles.summaryLabel}>Active</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, { color: COLORS.textSecondary }]}>
              {customerReport.inactiveCustomers}
            </Text>
            <Text style={styles.summaryLabel}>Inactive</Text>
          </View>
        </View>

        <View style={styles.noteBox}>
          <Text style={styles.noteText}>
            Grouped by assigned delivery boy. Delivery boys are assignment
            records managed by the Admin only (no app accounts or login roles).
          </Text>
        </View>

        <View style={styles.filterRow}>
          {(
            [
              { key: 'all', label: `All (${customerReport.totalCustomers})` },
              {
                key: 'active',
                label: `Active (${customerReport.activeCustomers})`,
              },
              {
                key: 'inactive',
                label: `Inactive (${customerReport.inactiveCustomers})`,
              },
            ] as const
          ).map((option) => {
            const active = statusFilter === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setStatusFilter(option.key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {customerReport.groups.map((group) => {
          const visibleCustomers =
            statusFilter === 'all'
              ? group.customers
              : group.customers.filter((c) => c.status === statusFilter);

          return (
            <View key={group.groupTitle} style={styles.groupCard}>
              <View style={styles.groupHeader}>
                <View style={styles.groupInfo}>
                  <Text style={styles.groupTitle}>{group.groupTitle}</Text>
                  <Text style={styles.groupSub}>{group.groupSubtitle}</Text>
                </View>
                <View style={styles.groupBadge}>
                  <Text style={styles.groupBadgeText}>
                    {visibleCustomers.length}
                  </Text>
                </View>
              </View>

              {visibleCustomers.length > 0 ? (
                visibleCustomers.map((customer, index) => {
                  const isActive = customer.status === 'active';
                  return (
                    <View
                      key={customer.id}
                      style={[
                        styles.customerRow,
                        index < visibleCustomers.length - 1 &&
                          styles.customerRowBorder,
                      ]}
                    >
                      <View style={styles.customerInfo}>
                        <Text style={styles.customerName}>
                          {customer.fullName}
                        </Text>
                        <Text style={styles.customerMeta}>
                          {customer.mobileNumber} • {customer.area}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          isActive ? styles.activePill : styles.inactivePill,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            isActive ? styles.activeText : styles.inactiveText,
                          ]}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </Text>
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.emptyGroupText}>
                  No customers match the selected status filter.
                </Text>
              )}
            </View>
          );
        })}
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
  summaryRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primary,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  noteBox: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  noteText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  filterRow: {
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
  groupCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  groupInfo: {
    flex: 1,
    gap: 2,
  },
  groupTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  groupSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  groupBadge: {
    minWidth: 28,
    height: 26,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  groupBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
  },
  customerRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  customerInfo: {
    flex: 1,
    gap: 2,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  customerMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  activePill: {
    backgroundColor: COLORS.successSoft,
  },
  inactivePill: {
    backgroundColor: COLORS.surfaceAlt,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  activeText: {
    color: COLORS.success,
  },
  inactiveText: {
    color: COLORS.textMuted,
  },
  emptyGroupText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
