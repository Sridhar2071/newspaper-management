import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { Customer } from '@/types';

interface CustomerCardProps {
  customer: Customer;
  deliveryBoyName: string;
  onOpenDetails: (customerId: string) => void;
}

export function CustomerCard({
  customer,
  deliveryBoyName,
  onOpenDetails,
}: CustomerCardProps) {
  const isActive = customer.status === 'active';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {customer.fullName
              .split(' ')
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() ?? '')
              .join('')}
          </Text>
        </View>

        <View style={styles.mainInfo}>
          <Text style={styles.name} numberOfLines={1}>
            {customer.fullName}
          </Text>
          <View style={styles.metaRow}>
            <AppIcon name="phone" size={13} color={COLORS.textMuted} />
            <Text style={styles.metaText}>{customer.mobileNumber}</Text>
          </View>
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

      <View style={styles.detailsRow}>
        <View style={styles.metaChip}>
          <AppIcon name="mapPin" size={13} color={COLORS.primary} />
          <Text style={styles.metaChipText} numberOfLines={1}>
            {customer.area}
          </Text>
        </View>

        <View style={styles.metaChip}>
          <AppIcon name="truck" size={13} color={COLORS.info} />
          <Text style={styles.metaChipText} numberOfLines={1}>
            {deliveryBoyName}
          </Text>
        </View>
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.billingHint}>
          1 Newspaper • ₹{customer.monthlyBillAmount}/mo
        </Text>

        <Pressable
          onPress={() => onOpenDetails(customer.id)}
          accessibilityRole="button"
          accessibilityLabel={`Open details for ${customer.fullName}`}
          android_ripple={{ color: COLORS.primaryMuted }}
          style={styles.detailsButton}
        >
          <Text style={styles.detailsButtonText}>View Details</Text>
          <AppIcon name="chevronRight" size={14} color={COLORS.primary} />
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
    padding: SPACING.md + 2,
    gap: SPACING.md,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primary,
  },
  mainInfo: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 13,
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
  detailsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  metaChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  billingHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  detailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
  },
  detailsButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
