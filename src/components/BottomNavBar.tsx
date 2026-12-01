import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { BottomNavItem, DashboardTabKey } from '@/types';

interface BottomNavBarProps {
  items: readonly BottomNavItem[];
  activeTab: DashboardTabKey;
  onSelectTab: (tab: DashboardTabKey) => void;
}

export function BottomNavBar({ items, activeTab, onSelectTab }: BottomNavBarProps) {
  return (
    <View style={styles.container}>
      {items.map((item) => {
        const isActive = item.key === activeTab;
        const color = isActive ? COLORS.primary : COLORS.textMuted;

        return (
          <Pressable
            key={item.key}
            onPress={() => onSelectTab(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={item.label}
            android_ripple={{ color: COLORS.primaryMuted, borderless: true }}
            style={styles.tabItem}
          >
            <View style={[styles.iconPill, isActive && styles.activeIconPill]}>
              <AppIcon name={item.icon} size={20} color={color} />
            </View>
            <Text
              style={[styles.label, isActive && styles.activeLabel]}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    paddingBottom: Platform.OS === 'android' ? SPACING.md : SPACING.lg,
    paddingHorizontal: SPACING.xs,
    elevation: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    gap: 3,
  },
  iconPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  activeIconPill: {
    backgroundColor: COLORS.primarySoft,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  activeLabel: {
    color: COLORS.primary,
    fontWeight: '700',
  },
});
