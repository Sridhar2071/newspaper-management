import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, ScreenHeader } from '@/components';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import type { AreaGroupSummary } from '@/types';

interface AreaManagementScreenProps {
  deliveryState: DeliveryManagementState;
  initialArea?: string;
  onBack: () => void;
}

export function AreaManagementScreen({
  deliveryState,
  initialArea,
  onBack,
}: AreaManagementScreenProps) {
  const { areaGroups, getDeliveryBoyById } = deliveryState;
  const [selectedAreaName, setSelectedAreaName] = useState<string | undefined>(
    initialArea,
  );

  const selectedGroup = areaGroups.find(
    (group) => group.area === selectedAreaName,
  );

  if (selectedGroup) {
    return (
      <View style={styles.screen}>
        <ScreenHeader
          title={selectedGroup.area}
          subtitle={`${selectedGroup.totalCount} total • ${selectedGroup.activeCount} active`}
          onBack={() => setSelectedAreaName(undefined)}
        />

        <FlatList
          data={selectedGroup.customers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const boy = getDeliveryBoyById(item.deliveryBoyId);
            const isActive = item.status === 'active';
            return (
              <View style={styles.customerCard}>
                <View style={styles.cardTop}>
                  <Text style={styles.customerName}>{item.fullName}</Text>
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
                <Text style={styles.addressText}>
                  {item.houseNumber}, {item.streetName}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>Mobile: {item.mobileNumber}</Text>
                  <Text style={styles.metaText}>
                    Delivery: {boy?.name ?? 'Unassigned'}
                  </Text>
                </View>
              </View>
            );
          }}
        />
      </View>
    );
  }

  const renderAreaGroup = ({ item }: { item: AreaGroupSummary }) => (
    <Pressable
      onPress={() => setSelectedAreaName(item.area)}
      accessibilityRole="button"
      android_ripple={{ color: COLORS.primaryMuted }}
      style={({ pressed }) => [styles.areaCard, pressed && styles.areaCardPressed]}
    >
      <View style={styles.areaIcon}>
        <AppIcon name="mapPin" size={18} color={COLORS.primary} />
      </View>
      <View style={styles.areaInfo}>
        <Text style={styles.areaName}>{item.area}</Text>
        <Text style={styles.areaSub}>
          {item.activeCount} active • {item.inactiveCount} inactive
        </Text>
      </View>
      <View style={styles.areaCountPill}>
        <Text style={styles.areaCountText}>{item.totalCount}</Text>
      </View>
      <AppIcon name="chevronRight" size={15} color={COLORS.textMuted} />
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Area Management"
        subtitle={`${areaGroups.length} areas derived from customer records`}
        onBack={onBack}
      />

      <FlatList
        data={areaGroups}
        keyExtractor={(item) => item.area}
        renderItem={renderAreaGroup}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.infoBanner}>
            <Text style={styles.infoBannerText}>
              Areas are grouped dynamically from existing customer address records.
              Tap an area to view its customers.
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
  infoBanner: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  infoBannerText: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.primaryDark,
    fontWeight: '600',
  },
  areaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
  },
  areaCardPressed: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  areaIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaInfo: {
    flex: 1,
    gap: 2,
  },
  areaName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  areaSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  areaCountPill: {
    minWidth: 28,
    height: 26,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  areaCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  separator: {
    height: SPACING.md,
  },
  customerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md + 2,
    gap: 6,
  },
  cardTop: {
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
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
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
  addressText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
});
