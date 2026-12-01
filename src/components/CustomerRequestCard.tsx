import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { DeliveryBoySelector } from '@/components/DeliveryBoySelector';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { CustomerRegistrationRequest, DeliveryBoy } from '@/types';
import { getTodayIsoDate, isValidIsoDate } from '@/utils/customerValidation';

interface CustomerRequestCardProps {
  request: CustomerRegistrationRequest;
  deliveryBoys: readonly DeliveryBoy[];
  processingAction?: 'approve' | 'reject' | null;
  onApprove: (
    requestId: string,
    deliveryBoyId: string,
    subscriptionStartDate: string,
  ) => void;
  onReject: (requestId: string) => void;
}

export function CustomerRequestCard({
  request,
  deliveryBoys,
  processingAction = null,
  onApprove,
  onReject,
}: CustomerRequestCardProps) {
  const [selectedDeliveryBoyId, setSelectedDeliveryBoyId] = useState(
    request.preferredDeliveryBoyId || deliveryBoys[0]?.id || '',
  );
  const [subscriptionStartDate, setSubscriptionStartDate] = useState(
    getTodayIsoDate(),
  );
  const [startDateError, setStartDateError] = useState<string | undefined>();

  useEffect(() => {
    const hasValidSelection = deliveryBoys.some(
      (boy) => boy.id === selectedDeliveryBoyId,
    );
    if (!hasValidSelection && deliveryBoys.length > 0) {
      const preferredAvailable = deliveryBoys.some(
        (boy) => boy.id === request.preferredDeliveryBoyId,
      );
      setSelectedDeliveryBoyId(
        preferredAvailable
          ? request.preferredDeliveryBoyId
          : (deliveryBoys[0]?.id ?? ''),
      );
    }
  }, [deliveryBoys, request.preferredDeliveryBoyId, selectedDeliveryBoyId]);

  const isBusy = processingAction !== null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.applicantInfo}>
          <Text style={styles.name}>{request.fullName}</Text>
          <View style={styles.inlineMeta}>
            <AppIcon name="phone" size={13} color={COLORS.textMuted} />
            <Text style={styles.metaText}>{request.mobileNumber}</Text>
          </View>
        </View>

        <View style={styles.pendingPill}>
          <Text style={styles.pendingText}>Pending Approval</Text>
        </View>
      </View>

      <View style={styles.addressBox}>
        <View style={styles.inlineMeta}>
          <AppIcon name="mapPin" size={14} color={COLORS.primary} />
          <Text style={styles.addressText}>
            {request.houseNumber}, {request.streetName}, {request.area}
          </Text>
        </View>
        <View style={styles.inlineMeta}>
          <AppIcon name="calendar" size={14} color={COLORS.textMuted} />
          <Text style={styles.dateText}>Requested on {request.requestedDate}</Text>
        </View>
        {request.notes ? (
          <Text style={styles.notesText}>Note: {request.notes}</Text>
        ) : null}
      </View>

      <View style={styles.assignSection}>
        <Text style={styles.assignLabel}>Subscription Start Date *</Text>
        <TextInput
          value={subscriptionStartDate}
          onChangeText={(text) => {
            setSubscriptionStartDate(text);
            if (startDateError) {
              setStartDateError(undefined);
            }
          }}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={COLORS.textMuted}
          maxLength={10}
          keyboardType="numbers-and-punctuation"
          editable={!isBusy}
          style={[
            styles.startDateInput,
            startDateError ? styles.startDateInputError : undefined,
          ]}
        />
        {startDateError ? (
          <Text style={styles.startDateErrorText}>{startDateError}</Text>
        ) : null}

        <Text style={styles.assignLabel}>Assign Delivery Boy Before Approval</Text>
        {deliveryBoys.length === 0 ? (
          <Text style={styles.emptyBoysText}>
            No active delivery boys available for assignment.
          </Text>
        ) : (
          <DeliveryBoySelector
            deliveryBoys={deliveryBoys}
            selectedId={selectedDeliveryBoyId}
            onSelect={(boyId) => {
              if (!isBusy) {
                setSelectedDeliveryBoyId(boyId);
              }
            }}
            compact
          />
        )}
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => onReject(request.id)}
          disabled={isBusy}
          accessibilityRole="button"
          accessibilityLabel={`Reject ${request.fullName}`}
          android_ripple={{ color: COLORS.border }}
          style={[styles.rejectButton, isBusy && styles.buttonDisabled]}
        >
          {processingAction === 'reject' ? (
            <ActivityIndicator size="small" color={COLORS.textSecondary} />
          ) : (
            <>
              <AppIcon name="x" size={15} color={COLORS.textSecondary} />
              <Text style={styles.rejectText}>Reject</Text>
            </>
          )}
        </Pressable>

        <Pressable
          onPress={() => {
            const trimmedStart = subscriptionStartDate.trim();
            if (!isValidIsoDate(trimmedStart)) {
              setStartDateError(
                'Enter valid YYYY-MM-DD start date (e.g. 2026-12-15).',
              );
              return;
            }
            onApprove(request.id, selectedDeliveryBoyId, trimmedStart);
          }}
          disabled={isBusy || !selectedDeliveryBoyId}
          accessibilityRole="button"
          accessibilityLabel={`Approve ${request.fullName}`}
          android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
          style={[
            styles.approveButton,
            (isBusy || !selectedDeliveryBoyId) && styles.buttonDisabled,
          ]}
        >
          {processingAction === 'approve' ? (
            <ActivityIndicator size="small" color={COLORS.textOnPrimary} />
          ) : (
            <>
              <AppIcon name="check" size={15} color={COLORS.textOnPrimary} />
              <Text style={styles.approveText}>Approve &amp; Activate</Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  applicantInfo: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  inlineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  pendingPill: {
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  pendingText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.warning,
  },
  addressBox: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 6,
  },
  addressText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  dateText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  notesText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  assignSection: {
    gap: SPACING.sm,
  },
  assignLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  emptyBoysText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  startDateInput: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  startDateInputError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  startDateErrorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#DC2626',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    paddingTop: SPACING.xs,
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceAlt,
  },
  rejectText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  approveButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  approveText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
});
