import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppIcon } from '@/components';
import { APP_INFO } from '@/constants/app';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import type { CustomerPortalSession } from '@/types';

interface CustomerPortalDashboardScreenProps {
  session: CustomerPortalSession;
  refreshing: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const TOP_INSET =
  Platform.OS === 'android' ? Math.max(RNStatusBar.currentHeight ?? 24, 24) : 44;

export function CustomerPortalDashboardScreen({
  session,
  refreshing,
  error,
  onRefresh,
  onSignOut,
}: CustomerPortalDashboardScreenProps) {
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    void (async () => {
      try {
        await onSignOut();
      } finally {
        setSigningOut(false);
      }
    })();
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.appTitle}>{APP_INFO.name}</Text>
        <Text style={styles.welcomeLabel}>Customer Portal</Text>
        <Text style={styles.customerName}>{session.fullName}</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void onRefresh();
            }}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.metricsRow}>
          <View style={styles.metricCard}>
            <View style={[styles.iconWrap, { backgroundColor: COLORS.successSoft }]}>
              <AppIcon name="check" size={20} color={COLORS.success} />
            </View>
            <Text style={[styles.metricValue, { color: COLORS.success }]}>
              {session.paidMonthsCount}
            </Text>
            <Text style={styles.metricLabel}>Paid Months</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={[styles.iconWrap, { backgroundColor: COLORS.warningSoft }]}>
              <AppIcon name="clock" size={20} color={COLORS.warning} />
            </View>
            <Text style={[styles.metricValue, { color: COLORS.warning }]}>
              {session.pendingMonthsCount}
            </Text>
            <Text style={styles.metricLabel}>Pending Months</Text>
          </View>
        </View>

        <Pressable
          onPress={handleLogout}
          disabled={signingOut}
          accessibilityRole="button"
          accessibilityLabel="Log Out"
          android_ripple={{ color: '#FECACA' }}
          style={[styles.logoutButton, signingOut && styles.buttonDisabled]}
        >
          {signingOut ? (
            <ActivityIndicator size="small" color="#B91C1C" />
          ) : (
            <Text style={styles.logoutText}>Log Out</Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: TOP_INSET + SPACING.lg,
    paddingBottom: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    borderBottomLeftRadius: RADIUS.xl,
    borderBottomRightRadius: RADIUS.xl,
    gap: 4,
  },
  appTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.8)',
  },
  welcomeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
    marginTop: 4,
  },
  customerName: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.xl,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#B91C1C',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  metricCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: 8,
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: {
    fontSize: 28,
    fontWeight: '800',
  },
  metricLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  logoutButton: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#B91C1C',
  },
});
