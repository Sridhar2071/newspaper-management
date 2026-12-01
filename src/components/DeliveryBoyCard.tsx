import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryBoy } from '@/types';

interface DeliveryBoyCardProps {
  deliveryBoy: DeliveryBoy;
  assignedCount: number;
  onPress: (deliveryBoyId: string) => void;
}

export function DeliveryBoyCard({
  deliveryBoy,
  assignedCount,
  onPress,
}: DeliveryBoyCardProps) {
  const isActive = deliveryBoy.isActive !== false;

  return (
    <Pressable
      onPress={() => onPress(deliveryBoy.id)}
      accessibilityRole="button"
      android_ripple={{ color: COLORS.primaryMuted }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.iconBox}>
          <AppIcon name="truck" size={20} color={COLORS.primary} />
        </View>

        <View style={styles.infoBlock}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {deliveryBoy.name}
            </Text>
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
          <View style={styles.phoneRow}>
            <AppIcon name="phone" size={13} color={COLORS.textMuted} />
            <Text style={styles.phoneText}>{deliveryBoy.phone}</Text>
          </View>
        </View>

        <View style={styles.countPill}>
          <Text style={styles.countNumber}>{assignedCount}</Text>
          <Text style={styles.countLabel}>Active</Text>
        </View>
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.routeText} numberOfLines={1}>
          {deliveryBoy.routeName}
        </Text>
        <View style={styles.viewLink}>
          <Text style={styles.viewLinkText}>Details</Text>
          <AppIcon name="chevronRight" size={14} color={COLORS.primary} />
        </View>
      </View>
    </Pressable>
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
  pressed: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBlock: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs + 2,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  activePill: {
    backgroundColor: COLORS.successSoft,
  },
  inactivePill: {
    backgroundColor: COLORS.surfaceAlt,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  activeText: {
    color: COLORS.success,
  },
  inactiveText: {
    color: COLORS.textMuted,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  phoneText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  countPill: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
  },
  countNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.primary,
  },
  countLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  routeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  viewLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  viewLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
