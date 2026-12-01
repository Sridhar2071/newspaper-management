import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CustomerRequestCard, ScreenHeader } from '@/components';
import { SUBSCRIPTION_POLICY } from '@/constants/customerData';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import type { CustomerRegistrationRequest } from '@/types';

interface CustomerRequestsScreenProps {
  customerState: CustomerManagementState;
  onBack: () => void;
}

export function CustomerRequestsScreen({
  customerState,
  onBack,
}: CustomerRequestsScreenProps) {
  const {
    requests,
    deliveryBoys,
    monthlySubscriptionAmount,
    loading,
    refreshing,
    error,
    refresh,
    approveRequest,
    rejectRequest,
  } = customerState;

  const [busyState, setBusyState] = useState<{
    requestId: string;
    action: 'approve' | 'reject';
  } | null>(null);
  const busyRef = useRef(false);

  const handleApprove = (
    requestId: string,
    deliveryBoyId: string,
    subscriptionStartDate: string,
  ) => {
    if (busyRef.current || busyState) {
      return;
    }
    if (!deliveryBoyId) {
      Alert.alert(
        'Delivery Boy Required',
        'Please ensure an active delivery boy is available before approving.',
      );
      return;
    }

    busyRef.current = true;
    setBusyState({ requestId, action: 'approve' });
    void (async () => {
      try {
        const result = await approveRequest(
          requestId,
          deliveryBoyId,
          subscriptionStartDate,
        );
        if (!result.ok) {
          Alert.alert(
            'Approval Failed',
            result.error ?? 'Unable to approve this registration request.',
          );
          return;
        }

        Alert.alert(
          'Customer Approved',
          `${result.data.fullName} has been approved and added to the Active customers list.`,
        );
      } finally {
        busyRef.current = false;
        setBusyState(null);
      }
    })();
  };

  const handleReject = (requestId: string) => {
    if (busyRef.current || busyState) {
      return;
    }

    const request = requests.find((item) => item.id === requestId);
    Alert.alert(
      'Reject Registration Request',
      `Are you sure you want to reject ${request?.fullName ?? 'this applicant'}'s request?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: () => {
            if (busyRef.current) {
              return;
            }
            busyRef.current = true;
            setBusyState({ requestId, action: 'reject' });
            void (async () => {
              try {
                const result = await rejectRequest(requestId);
                if (!result.ok) {
                  Alert.alert(
                    'Rejection Failed',
                    result.error ?? 'Unable to reject this registration request.',
                  );
                }
              } finally {
                busyRef.current = false;
                setBusyState(null);
              }
            })();
          },
        },
      ],
    );
  };

  const renderRequest = ({ item }: { item: CustomerRegistrationRequest }) => (
    <CustomerRequestCard
      request={item}
      deliveryBoys={deliveryBoys}
      processingAction={
        busyState?.requestId === item.id ? busyState.action : null
      }
      onApprove={handleApprove}
      onReject={handleReject}
    />
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Registration Requests"
        subtitle={`${requests.length} pending approval`}
        onBack={onBack}
      />

      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        renderItem={renderRequest}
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
        ListHeaderComponent={
          <View>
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
            <View style={styles.policyBox}>
              <Text style={styles.policyTitle}>Approval Rule</Text>
              <Text style={styles.policyText}>
                {SUBSCRIPTION_POLICY.approvalNote} Approved customers become active
                subscribers ({SUBSCRIPTION_POLICY.newspapersPerCustomer} newspaper •{' '}
                {SUBSCRIPTION_POLICY.currencySymbol}
                {monthlySubscriptionAmount ?? SUBSCRIPTION_POLICY.fixedMonthlyBill}
                /full month, rolling cycle).
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading && requests.length === 0 ? (
            <View style={styles.emptyCard}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.emptyTitle}>Loading Requests...</Text>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Pending Requests</Text>
              <Text style={styles.emptyText}>
                All customer registration requests have been processed.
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
  listContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xl,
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
    marginBottom: SPACING.md,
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
  policyBox: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.md + 2,
    gap: 4,
    marginBottom: SPACING.md,
  },
  policyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  policyText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.primary,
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
