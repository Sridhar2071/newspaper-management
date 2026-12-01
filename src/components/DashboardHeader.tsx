import { Platform, Pressable, StatusBar as RNStatusBar, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';

interface DashboardHeaderProps {
  appTitle: string;
  greeting: string;
  roleLabel: string;
  initials: string;
  onProfilePress: () => void;
}

const TOP_INSET = Platform.OS === 'android' ? Math.max(RNStatusBar.currentHeight ?? 24, 24) : 44;

export function DashboardHeader({
  appTitle,
  greeting,
  roleLabel,
  initials,
  onProfilePress,
}: DashboardHeaderProps) {
  return (
    <View style={styles.headerContainer}>
      <View style={styles.topRow}>
        <View style={styles.brandBlock}>
          <View style={styles.brandPill}>
            <View style={styles.statusDot} />
            <Text style={styles.appTitle} numberOfLines={1}>
              {appTitle}
            </Text>
          </View>
          <Text style={styles.greeting} numberOfLines={1}>
            {greeting}
          </Text>
          <Text style={styles.roleSubtitle} numberOfLines={1}>
            {roleLabel} • Today&apos;s Operations Overview
          </Text>
        </View>

        <Pressable
          onPress={onProfilePress}
          accessibilityRole="button"
          accessibilityLabel="Open admin profile"
          android_ripple={{ color: 'rgba(255,255,255,0.25)', borderless: true }}
          style={({ pressed }) => [styles.profileButton, pressed && styles.profilePressed]}
        >
          <View style={styles.profileInner}>
            <AppIcon name="user" size={20} color={COLORS.primary} />
          </View>
          <View style={styles.initialsBadge}>
            <Text style={styles.initialsText}>{initials}</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: COLORS.primary,
    paddingTop: TOP_INSET + SPACING.md,
    paddingBottom: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    borderBottomLeftRadius: RADIUS.xl,
    borderBottomRightRadius: RADIUS.xl,
    elevation: 4,
    shadowColor: COLORS.primaryDark,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  brandBlock: {
    flex: 1,
    gap: 4,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginBottom: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#93C5FD',
  },
  appTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
    letterSpacing: -0.3,
  },
  roleSubtitle: {
    fontSize: 13,
    color: COLORS.primaryMuted,
  },
  profileButton: {
    position: 'relative',
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
  },
  profilePressed: {
    opacity: 0.85,
  },
  profileInner: {
    width: '100%',
    height: '100%',
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: COLORS.primaryDark,
    borderWidth: 1.5,
    borderColor: COLORS.surface,
    borderRadius: RADIUS.full,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  initialsText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
  },
});
