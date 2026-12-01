import { Platform, Pressable, StatusBar as RNStatusBar, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/AppIcon';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { IconName } from '@/types';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightLabel?: string;
  rightIcon?: IconName;
  onRightPress?: () => void;
}

const TOP_INSET =
  Platform.OS === 'web'
    ? 16
    : Platform.OS === 'android'
      ? Math.max(RNStatusBar.currentHeight ?? 24, 24)
      : 44;

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  rightLabel,
  rightIcon,
  onRightPress,
}: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            android_ripple={{ color: 'rgba(255,255,255,0.25)', borderless: true }}
            style={styles.backButton}
          >
            <AppIcon name="arrowLeft" size={20} color={COLORS.textOnPrimary} />
          </Pressable>
        ) : null}

        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {onRightPress && (rightLabel || rightIcon) ? (
          <Pressable
            onPress={onRightPress}
            accessibilityRole="button"
            accessibilityLabel={rightLabel ?? 'Header action'}
            android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
            style={styles.rightButton}
          >
            {rightIcon ? (
              <AppIcon name={rightIcon} size={16} color={COLORS.primary} />
            ) : null}
            {rightLabel ? <Text style={styles.rightLabel}>{rightLabel}</Text> : null}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.primaryMuted,
  },
  rightButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
  },
  rightLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
