import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon, DeliveryBoySelector, ScreenHeader } from '@/components';
import { SUBSCRIPTION_POLICY } from '@/constants/customerData';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { CustomerManagementState } from '@/hooks/useCustomerManagement';

interface CustomerDetailsScreenProps {
  customerId: string;
  customerState: CustomerManagementState;
  onBack: () => void;
  onEdit: (customerId: string) => void;
}

interface DetailRowProps {
  label: string;
  value: string;
}

function DetailRow({ label, value }: DetailRowProps) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export function CustomerDetailsScreen({
  customerId,
  customerState,
  onBack,
  onEdit,
}: CustomerDetailsScreenProps) {
  const {
    deliveryBoys,
    credentialStatusesByCustomerId,
    getCustomerById,
    getDeliveryBoyById,
    assignDeliveryBoy,
    toggleCustomerStatus,
    setCustomerCredentials,
  } = customerState;

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [reassigning, setReassigning] = useState(false);
  const [credentialPassword, setCredentialPassword] = useState('');
  const [savingCredentials, setSavingCredentials] = useState(false);
  const busyRef = useRef(false);

  const customer = getCustomerById(customerId);

  if (!customer) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Customer Details" onBack={onBack} />
        <View style={styles.notFoundBox}>
          <Text style={styles.notFoundText}>Customer record not found.</Text>
        </View>
      </View>
    );
  }

  const assignedBoy = getDeliveryBoyById(customer.deliveryBoyId);
  const credentialStatus = credentialStatusesByCustomerId[customer.id];
  const isActive = customer.status === 'active';
  const busy = updatingStatus || reassigning || savingCredentials;

  const handleSaveCredentials = async () => {
    if (busyRef.current || busy) {
      return;
    }

    if (credentialPassword.length === 0) {
      Alert.alert(
        'Password Required',
        credentialStatus?.hasCredentials
          ? 'Enter a new password of at least 6 characters to update customer login.'
          : 'Enter a password of at least 6 characters to create login access for this customer.',
      );
      return;
    }

    if (credentialPassword.trim().length === 0) {
      Alert.alert(
        'Invalid Password',
        'Customer login password cannot be empty or whitespace only.',
      );
      return;
    }

    if (credentialPassword.length < 6) {
      Alert.alert(
        'Password Too Short',
        'Customer login password must be at least 6 characters.',
      );
      return;
    }

    busyRef.current = true;
    setSavingCredentials(true);
    try {
      const targetEnabled = credentialStatus?.hasCredentials
        ? credentialStatus.isEnabled
        : true;
      const result = await setCustomerCredentials(
        customer.id,
        credentialPassword,
        targetEnabled,
      );
      if (!result.ok) {
        Alert.alert(
          'Unable to Save Credentials',
          result.error ?? 'Failed to save customer login credentials.',
        );
        return;
      }

      setCredentialPassword('');
      Alert.alert(
        'Customer Login Updated',
        `${customer.fullName} can sign in with mobile number ${customer.mobileNumber}.`,
      );
    } finally {
      busyRef.current = false;
      setSavingCredentials(false);
    }
  };

  const handleToggleCredentials = async () => {
    if (!credentialStatus?.hasCredentials || busyRef.current || busy) {
      return;
    }

    busyRef.current = true;
    setSavingCredentials(true);
    try {
      const nextEnabled = !credentialStatus.isEnabled;
      const result = await setCustomerCredentials(
        customer.id,
        null,
        nextEnabled,
      );
      if (!result.ok) {
        Alert.alert(
          'Status Update Failed',
          result.error ?? 'Unable to update customer login status.',
        );
        return;
      }
      Alert.alert(
        nextEnabled ? 'Customer Login Enabled' : 'Customer Login Disabled',
        nextEnabled
          ? `${customer.fullName} can now sign in to the Customer Portal.`
          : `${customer.fullName} has been signed out and login access is disabled.`,
      );
    } finally {
      busyRef.current = false;
      setSavingCredentials(false);
    }
  };

  const handleAssignDeliveryBoy = async (boyId: string) => {
    if (boyId === customer.deliveryBoyId || busyRef.current || busy) {
      return;
    }

    busyRef.current = true;
    setReassigning(true);
    try {
      const result = await assignDeliveryBoy(customer.id, boyId);
      if (!result.ok) {
        Alert.alert(
          'Assignment Failed',
          result.error ?? 'Unable to update delivery boy assignment.',
        );
      }
    } finally {
      busyRef.current = false;
      setReassigning(false);
    }
  };

  const handleToggleStatus = () => {
    if (busyRef.current || busy) {
      return;
    }

    const actionLabel = isActive ? 'Deactivate' : 'Reactivate';
    Alert.alert(
      `${actionLabel} Customer`,
      isActive
        ? `Mark ${customer.fullName} as inactive? Daily billing and delivery will pause.`
        : `Reactivate ${customer.fullName}'s newspaper subscription?`,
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
                const result = await toggleCustomerStatus(customer.id);
                if (!result.ok) {
                  Alert.alert(
                    'Status Update Failed',
                    result.error ?? 'Unable to update customer status.',
                  );
                }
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

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Customer Details"
        subtitle={customer.area}
        onBack={onBack}
        rightLabel="Edit"
        rightIcon="edit"
        onRightPress={() => {
          if (!busyRef.current && !busy) {
            onEdit(customer.id);
          }
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {customer.fullName
                  .split(' ')
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase() ?? '')
                  .join('')}
              </Text>
            </View>
            <View style={styles.heroInfo}>
              <Text style={styles.heroName}>{customer.fullName}</Text>
              <Text style={styles.heroPhone}>{customer.mobileNumber}</Text>
            </View>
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
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Address &amp; Joining Info</Text>
          <DetailRow label="House Number" value={customer.houseNumber} />
          <DetailRow label="Street Name" value={customer.streetName} />
          <DetailRow label="Area" value={customer.area} />
          <DetailRow label="Joining Date" value={customer.joiningDate} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Subscription &amp; Billing Policy</Text>
          <DetailRow
            label="Subscription Status"
            value={isActive ? 'Active Subscriber' : 'Inactive'}
          />
          <DetailRow
            label="Subscription Start Date"
            value={customer.subscriptionStartDate}
          />
          <DetailRow
            label="Newspaper Quantity"
            value={`${customer.newspapersCount} Newspaper (Fixed)`}
          />
          <DetailRow
            label="Billing Amount"
            value={`${SUBSCRIPTION_POLICY.currencySymbol}${customer.monthlyBillAmount} / full month`}
          />
          <View style={styles.policyNoteBox}>
            <Text style={styles.policyNoteText}>
              {SUBSCRIPTION_POLICY.billingCycleNote}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Assigned Delivery Boy</Text>
          <Text style={styles.cardSubtitle}>
            {reassigning
              ? 'Updating delivery boy assignment...'
              : `Currently assigned: ${assignedBoy?.name ?? 'Unassigned'}. Tap below to change assignment.`}
          </Text>
          {deliveryBoys.length === 0 ? (
            <Text style={styles.emptyBoysText}>
              No active delivery boys available.
            </Text>
          ) : (
            <DeliveryBoySelector
              deliveryBoys={deliveryBoys}
              selectedId={customer.deliveryBoyId}
              onSelect={(boyId) => {
                void handleAssignDeliveryBoy(boyId);
              }}
            />
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Customer App Login</Text>
          <DetailRow
            label="Login Mobile Number"
            value={customer.mobileNumber}
          />
          <DetailRow
            label="Portal Access"
            value={
              credentialStatus?.hasCredentials
                ? credentialStatus.isEnabled
                  ? 'Enabled'
                  : 'Disabled'
                : 'Not Created'
            }
          />
          <TextInput
            value={credentialPassword}
            onChangeText={setCredentialPassword}
            placeholder={
              credentialStatus?.hasCredentials
                ? 'Enter new password to reset (min 6 chars)'
                : 'Create login password (min 6 chars)'
            }
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            autoCapitalize="none"
            editable={!busy}
            style={styles.credentialInput}
          />
          <View style={styles.credentialActions}>
            <Pressable
              onPress={() => {
                void handleSaveCredentials();
              }}
              disabled={busy}
              accessibilityRole="button"
              style={[styles.credentialSaveBtn, busy && styles.buttonDisabled]}
            >
              {savingCredentials ? (
                <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
              ) : (
                <Text style={styles.credentialSaveText}>
                  {credentialStatus?.hasCredentials
                    ? 'Update Password'
                    : 'Create Login'}
                </Text>
              )}
            </Pressable>
            {credentialStatus?.hasCredentials ? (
              <Pressable
                onPress={() => {
                  void handleToggleCredentials();
                }}
                disabled={busy}
                accessibilityRole="button"
                style={[styles.credentialToggleBtn, busy && styles.buttonDisabled]}
              >
                <Text style={styles.credentialToggleText}>
                  {credentialStatus.isEnabled ? 'Disable Login' : 'Enable Login'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => {
              if (!busyRef.current && !busy) {
                onEdit(customer.id);
              }
            }}
            disabled={busy}
            accessibilityRole="button"
            android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
            style={[styles.editButton, busy && styles.buttonDisabled]}
          >
            <AppIcon name="edit" size={16} color={COLORS.textOnPrimary} />
            <Text style={styles.editButtonText}>Edit Customer</Text>
          </Pressable>

          <Pressable
            onPress={handleToggleStatus}
            disabled={busy}
            accessibilityRole="button"
            android_ripple={{ color: COLORS.border }}
            style={[
              styles.statusButton,
              isActive ? styles.deactivateButton : styles.reactivateButton,
              busy && styles.buttonDisabled,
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
                {isActive ? 'Deactivate' : 'Reactivate'}
              </Text>
            )}
          </Pressable>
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
  notFoundBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  notFoundText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: SPACING.xl + SPACING.md,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.primary,
  },
  heroInfo: {
    flex: 1,
    gap: 3,
  },
  heroName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  heroPhone: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  activeBadge: {
    backgroundColor: COLORS.successSoft,
  },
  inactiveBadge: {
    backgroundColor: COLORS.surfaceAlt,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  activeText: {
    color: COLORS.success,
  },
  inactiveText: {
    color: COLORS.textMuted,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cardSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: -6,
  },
  emptyBoysText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  detailLabel: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  policyNoteBox: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  policyNoteText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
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
    minHeight: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  statusButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.65,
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
    fontSize: 14,
    fontWeight: '700',
  },
  deactivateText: {
    color: '#B91C1C',
  },
  reactivateText: {
    color: COLORS.success,
  },
  credentialInput: {
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.md,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  credentialActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  credentialSaveBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  credentialSaveText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  credentialToggleBtn: {
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  credentialToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
});
