import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppIcon, ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { Customer } from '@/types';

interface DeliveryBoyDetailsScreenProps {
  deliveryBoyId: string;
  deliveryState: DeliveryManagementState;
  onBack: () => void;
  onEdit: (deliveryBoyId: string) => void;
  onManageAssignments: () => void;
}

export function DeliveryBoyDetailsScreen({
  deliveryBoyId,
  deliveryState,
  onBack,
  onEdit,
  onManageAssignments,
}: DeliveryBoyDetailsScreenProps) {
  const {
    getDeliveryBoyById,
    getAssignedCustomersForBoy,
    toggleDeliveryBoyStatus,
  } = deliveryState;
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const busyRef = useRef(false);

  const deliveryBoy = getDeliveryBoyById(deliveryBoyId);

  if (!deliveryBoy) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Delivery Boy Details" onBack={onBack} />
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Delivery boy record not found.</Text>
        </View>
      </View>
    );
  }

  const assignedCustomers = getAssignedCustomersForBoy(deliveryBoy.id);
  const isActive = deliveryBoy.isActive !== false;

  const handleToggleStatus = () => {
    if (busyRef.current || updatingStatus) {
      return;
    }

    if (isActive && assignedCustomers.length > 0) {
      Alert.alert(
        'Cannot Deactivate Delivery Boy',
        `${deliveryBoy.name} currently has ${assignedCustomers.length} active customer(s) assigned. Reassign active customers before deactivating.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Reassign Customers', onPress: onManageAssignments },
        ],
      );
      return;
    }

    const actionLabel = isActive ? 'Deactivate' : 'Activate';
    Alert.alert(
      `${actionLabel} Delivery Boy`,
      isActive
        ? `Mark ${deliveryBoy.name} as inactive? They will no longer appear for new customer assignments.`
        : `Activate ${deliveryBoy.name}? They will be available for customer assignments.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: actionLabel,
          style: isActive ? 'destructive' : 'default',
          onPress: () => {
            if (busyRef.current) {
              return;
            }
            busyRef.current = true;
            setUpdatingStatus(true);
            void (async () => {
              try {
                const result = await toggleDeliveryBoyStatus(deliveryBoy.id);
                if (!result.ok) {
                  Alert.alert(
                    'Status Update Failed',
                    result.error ?? 'Unable to update delivery boy status.',
                  );
                  return;
                }

                Alert.alert(
                  'Status Updated',
                  `${result.data.name} is now ${result.data.isActive ? 'Active' : 'Inactive'}.`,
                );
              } finally {
                busyRef.current = false;
                setUpdatingStatus(false);
              }
            })();
          },
        },
      ],
    );
  };

  const renderCustomer = ({ item }: { item: Customer }) => (
    <View style={styles.customerCard}>
      <View style={styles.customerHeader}>
        <Text style={styles.customerName}>{item.fullName}</Text>
        <View style={styles.areaPill}>
          <Text style={styles.areaPillText}>{item.area}</Text>
        </View>
      </View>
      <Text style={styles.customerAddress}>
        {item.houseNumber}, {item.streetName}, {item.area}
      </Text>
      <Text style={styles.customerPhone}>Mobile: {item.mobileNumber}</Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={deliveryBoy.name}
        subtitle={deliveryBoy.routeName}
        onBack={onBack}
        rightLabel="Reassign"
        rightIcon="route"
        onRightPress={onManageAssignments}
      />

      <FlatList
        data={assignedCustomers}
        keyExtractor={(item) => item.id}
        renderItem={renderCustomer}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.headerSection}>
            <View style={styles.profileCard}>
              <View style={styles.profileRow}>
                <View style={styles.iconCircle}>
                  <AppIcon name="truck" size={22} color={COLORS.primary} />
                </View>
                <View style={styles.profileInfo}>
                  <View style={styles.nameStatusRow}>
                    <Text style={styles.boyName}>{deliveryBoy.name}</Text>
                    <View
                      style={[
                        styles.statusBadge,
                        isActive ? styles.activeBadge : styles.inactiveBadge,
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
                  <Text style={styles.boyRoute}>{deliveryBoy.routeName}</Text>
                  <View style={styles.phoneRow}>
                    <AppIcon name="phone" size={13} color={COLORS.textMuted} />
                    <Text style={styles.boyPhone}>{deliveryBoy.phone}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.totalBanner}>
                <Text style={styles.totalLabel}>Total Assigned Active Customers</Text>
                <Text style={styles.totalValue}>{assignedCustomers.length}</Text>
              </View>

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => onEdit(deliveryBoy.id)}
                  disabled={updatingStatus}
                  accessibilityRole="button"
                  android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
                  style={[
                    styles.editButton,
                    updatingStatus && styles.actionDisabled,
                  ]}
                >
                  <AppIcon name="edit" size={15} color={COLORS.textOnPrimary} />
                  <Text style={styles.editButtonText}>Edit Details</Text>
                </Pressable>

                <Pressable
                  onPress={handleToggleStatus}
                  disabled={updatingStatus}
                  accessibilityRole="button"
                  android_ripple={{ color: COLORS.border }}
                  style={[
                    styles.statusButton,
                    isActive ? styles.deactivateButton : styles.reactivateButton,
                    updatingStatus && styles.actionDisabled,
                  ]}
                >
                  {updatingStatus ? (
                    <ActivityIndicator
                      size="small"
                      color={isActive ? '#B91C1C' : COLORS.success}
                    />
                  ) : (
                    <Text
                      style={[
                        styles.statusButtonText,
                        isActive ? styles.deactivateText : styles.reactivateText,
                      ]}
                    >
                      {isActive ? 'Deactivate' : 'Activate'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Assigned Customers</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Active Customers Assigned</Text>
            <Text style={styles.emptyText}>
              Use Customer Assignments to assign active subscribers to {deliveryBoy.name}.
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
  headerSection: {
    gap: SPACING.lg,
    marginBottom: SPACING.md,
  },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
    gap: 3,
  },
  nameStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  boyName: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  activeBadge: {
    backgroundColor: COLORS.successSoft,
  },
  inactiveBadge: {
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
  boyRoute: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  boyPhone: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  totalBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  editButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  statusButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deactivateButton: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  reactivateButton: {
    backgroundColor: COLORS.successSoft,
    borderColor: '#BBF7D0',
  },
  statusButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  deactivateText: {
    color: '#B91C1C',
  },
  reactivateText: {
    color: COLORS.success,
  },
  actionDisabled: {
    opacity: 0.65,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  customerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: 4,
  },
  customerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  customerName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  areaPill: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  areaPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  customerAddress: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  customerPhone: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  separator: {
    height: SPACING.md,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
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
