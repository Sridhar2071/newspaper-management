import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon, ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { Customer } from '@/types';

interface CustomerAssignmentsScreenProps {
  deliveryState: DeliveryManagementState;
  onBack: () => void;
}

export function CustomerAssignmentsScreen({
  deliveryState,
  onBack,
}: CustomerAssignmentsScreenProps) {
  const {
    deliveryBoys,
    activeDeliveryBoys,
    activeCustomers,
    unassignedActiveCustomers,
    assignDeliveryBoy,
  } = deliveryState;

  const [searchQuery, setSearchQuery] = useState('');
  const [assigningCustomerId, setAssigningCustomerId] = useState<string | null>(
    null,
  );
  const assigningRef = useRef(false);

  const filteredActive = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return activeCustomers;
    }
    return activeCustomers.filter(
      (customer) =>
        customer.fullName.toLowerCase().includes(query) ||
        customer.area.toLowerCase().includes(query),
    );
  }, [activeCustomers, searchQuery]);

  const validActiveBoyIds = useMemo(
    () => new Set(activeDeliveryBoys.map((boy) => boy.id)),
    [activeDeliveryBoys],
  );

  const unassignedFiltered = useMemo(
    () => filteredActive.filter((c) => !validActiveBoyIds.has(c.deliveryBoyId)),
    [filteredActive, validActiveBoyIds],
  );

  const groupedByBoy = useMemo(
    () =>
      deliveryBoys
        .filter(
          (boy) =>
            boy.isActive !== false ||
            filteredActive.some((c) => c.deliveryBoyId === boy.id),
        )
        .map((boy) => ({
          boy,
          customers: filteredActive.filter((c) => c.deliveryBoyId === boy.id),
        })),
    [deliveryBoys, filteredActive],
  );

  const handleAssign = async (customerId: string, boyId: string) => {
    if (assigningRef.current) {
      return;
    }
    assigningRef.current = true;
    setAssigningCustomerId(customerId);
    try {
      const result = await assignDeliveryBoy(customerId, boyId);
      if (!result.ok) {
        Alert.alert(
          'Assignment Failed',
          result.error ?? 'Unable to update delivery boy assignment.',
        );
      }
    } finally {
      assigningRef.current = false;
      setAssigningCustomerId(null);
    }
  };

  const renderAssignmentCard = (customer: Customer) => {
    const isAssigning = assigningCustomerId === customer.id;
    return (
      <View key={customer.id} style={styles.customerCard}>
        <View style={styles.customerHeader}>
          <View style={styles.customerInfo}>
            <Text style={styles.customerName}>{customer.fullName}</Text>
            <Text style={styles.customerAddress}>
              {customer.houseNumber}, {customer.streetName} • {customer.area}
            </Text>
          </View>
        </View>

        <Text style={styles.assignPrompt}>Assign Delivery Boy:</Text>
        {activeDeliveryBoys.length === 0 ? (
          <Text style={styles.emptyGroupText}>
            No active delivery boys available. Add or activate a delivery boy first.
          </Text>
        ) : (
          <View style={styles.boyButtonsRow}>
            {activeDeliveryBoys.map((boy) => {
              const isAssigned = customer.deliveryBoyId === boy.id;
              return (
                <Pressable
                  key={boy.id}
                  disabled={isAssigning || isAssigned}
                  onPress={() => {
                    void handleAssign(customer.id, boy.id);
                  }}
                  accessibilityRole="button"
                  android_ripple={{ color: COLORS.primaryMuted }}
                  style={[
                    styles.boyButton,
                    isAssigned ? styles.boyButtonActive : styles.boyButtonIdle,
                    isAssigning && { opacity: 0.65 },
                  ]}
                >
                  <AppIcon
                    name={isAssigned ? 'check' : 'truck'}
                    size={13}
                    color={isAssigned ? COLORS.textOnPrimary : COLORS.primary}
                  />
                  <Text
                    style={[
                      styles.boyButtonText,
                      isAssigned
                        ? styles.boyButtonTextActive
                        : styles.boyButtonTextIdle,
                    ]}
                    numberOfLines={1}
                  >
                    {boy.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Customer Assignments"
        subtitle={`${activeCustomers.length} active • ${unassignedActiveCustomers.length} unassigned`}
        onBack={onBack}
      />

      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <AppIcon name="search" size={17} color={COLORS.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search active customers by name or area..."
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
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {unassignedFiltered.length > 0 ? (
          <View style={styles.groupSection}>
            <View style={styles.groupHeader}>
              <Text style={styles.groupTitle}>Unassigned Active Customers</Text>
              <View style={styles.warningPill}>
                <Text style={styles.warningPillText}>
                  {unassignedFiltered.length} unassigned
                </Text>
              </View>
            </View>
            {unassignedFiltered.map(renderAssignmentCard)}
          </View>
        ) : null}

        {groupedByBoy.map(({ boy, customers }) => (
          <View key={boy.id} style={styles.groupSection}>
            <View style={styles.groupHeader}>
              <View style={styles.groupTitleWrap}>
                <Text style={styles.groupTitle}>{boy.name}</Text>
                <Text style={styles.groupSubtitle}>{boy.routeName}</Text>
              </View>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{customers.length}</Text>
              </View>
            </View>

            {customers.length > 0 ? (
              customers.map(renderAssignmentCard)
            ) : (
              <View style={styles.emptyGroupCard}>
                <Text style={styles.emptyGroupText}>
                  No matching active customers assigned to {boy.name}.
                </Text>
              </View>
            )}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  searchWrap: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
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
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.xl,
    paddingBottom: SPACING.xl + SPACING.md,
  },
  groupSection: {
    gap: SPACING.md,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  groupTitleWrap: {
    flex: 1,
    gap: 2,
  },
  groupTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  groupSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  countPill: {
    minWidth: 28,
    height: 26,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  warningPill: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  warningPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.warning,
  },
  customerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: SPACING.sm,
  },
  customerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customerInfo: {
    flex: 1,
    gap: 2,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  customerAddress: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  assignPrompt: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginTop: 2,
  },
  boyButtonsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  boyButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm,
  },
  boyButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  boyButtonIdle: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  boyButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  boyButtonTextActive: {
    color: COLORS.textOnPrimary,
  },
  boyButtonTextIdle: {
    color: COLORS.primary,
  },
  emptyGroupCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  emptyGroupText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
});
