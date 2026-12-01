import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryBoy } from '@/types';

interface DeliveryBoySelectorProps {
  deliveryBoys: readonly DeliveryBoy[];
  selectedId: string;
  onSelect: (deliveryBoyId: string) => void;
  compact?: boolean;
}

export function DeliveryBoySelector({
  deliveryBoys,
  selectedId,
  onSelect,
  compact = false,
}: DeliveryBoySelectorProps) {
  return (
    <View style={styles.list}>
      {deliveryBoys.map((boy) => {
        const selected = boy.id === selectedId;
        return (
          <Pressable
            key={boy.id}
            onPress={() => onSelect(boy.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            android_ripple={{ color: COLORS.primaryMuted }}
            style={[
              styles.optionCard,
              compact && styles.optionCardCompact,
              selected && styles.optionCardSelected,
            ]}
          >
            <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
              {selected ? <View style={styles.radioInner} /> : null}
            </View>

            <View style={styles.infoBlock}>
              <Text style={[styles.name, selected && styles.nameSelected]}>
                {boy.name}
              </Text>
              <Text style={styles.route} numberOfLines={1}>
                {boy.routeName}
              </Text>
            </View>

            <View style={[styles.iconBadge, selected && styles.iconBadgeSelected]}>
              <AppIcon
                name="truck"
                size={16}
                color={selected ? COLORS.textOnPrimary : COLORS.primary}
              />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: SPACING.sm,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  optionCardCompact: {
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.md,
  },
  optionCardSelected: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.full,
    borderWidth: 2,
    borderColor: COLORS.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: COLORS.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
  },
  infoBlock: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  nameSelected: {
    color: COLORS.primaryDark,
  },
  route: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeSelected: {
    backgroundColor: COLORS.primary,
  },
});
