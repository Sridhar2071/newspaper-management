import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppIcon, BottomNavBar, DashboardHeader } from '@/components';
import { APP_INFO } from '@/constants/app';
import { ADMIN_PROFILE, BOTTOM_NAV_ITEMS } from '@/constants/dashboardData';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { useAdminAuth } from '@/hooks/useAdminAuth';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { useCustomerManagement } from '@/hooks/useCustomerManagement';
import { useDeliveryManagement } from '@/hooks/useDeliveryManagement';
import { usePaymentManagement } from '@/hooks/usePaymentManagement';
import { useReportsAnalytics } from '@/hooks/useReportsAnalytics';
import { CustomerNavigator } from '@/navigation/CustomerNavigator';
import { DeliveryNavigator } from '@/navigation/DeliveryNavigator';
import { PaymentNavigator } from '@/navigation/PaymentNavigator';
import { ReportsNavigator } from '@/navigation/ReportsNavigator';
import { AdminDashboardScreen } from '@/screens/AdminDashboardScreen';
import { AdminLoginScreen } from '@/screens/AdminLoginScreen';
import { CustomerLoginScreen } from '@/screens/CustomerLoginScreen';
import { CustomerPortalDashboardScreen } from '@/screens/CustomerPortalDashboardScreen';
import { CustomerRequestSubmitScreen } from '@/screens/CustomerRequestSubmitScreen';
import { ForgotPasswordScreen } from '@/screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from '@/screens/ResetPasswordScreen';
import type {
  CustomerRoute,
  DashboardTabKey,
  DeliveryRoute,
  PaymentRoute,
  ReportRoute,
} from '@/types';
import { installWebAlertPolyfill } from '@/utils/webAlertPolyfill';

installWebAlertPolyfill();

export default function App() {
  const {
    status,
    adminProfile,
    recoveryStatus,
    recoveryError,
    resendCooldownSeconds,
    clearRecoveryError,
    signIn,
    sendPasswordReset,
    completePasswordUpdate,
    cancelRecovery,
    signOut,
  } = useAdminAuth();
  const {
    customerSession,
    restoringCustomerSession,
    refreshingCustomerDashboard,
    customerDashboardError,
    signInCustomer,
    refreshCustomerDashboard,
    signOutCustomer,
  } = useCustomerAuth(status === 'authenticated');

  const [signingOut, setSigningOut] = useState(false);
  const [unauthView, setUnauthView] = useState<
    'login' | 'forgotPassword' | 'customerLogin' | 'requestSubscription'
  >('login');

  const [activeTab, setActiveTab] = useState<DashboardTabKey>('dashboard');
  const [customerStack, setCustomerStack] = useState<CustomerRoute[]>([
    { name: 'list' },
  ]);
  const [deliveryStack, setDeliveryStack] = useState<DeliveryRoute[]>([
    { name: 'overview' },
  ]);
  const [paymentStack, setPaymentStack] = useState<PaymentRoute[]>([
    { name: 'dashboard' },
  ]);
  const [reportsStack, setReportsStack] = useState<ReportRoute[]>([]);

  const customerState = useCustomerManagement({
    isAuthenticated: status === 'authenticated',
    adminProfileId: adminProfile?.id ?? null,
  });
  const deliveryState = useDeliveryManagement(customerState);
  const paymentState = usePaymentManagement(customerState);
  const reportsState = useReportsAnalytics(customerState, paymentState);

  const currentCustomerRoute =
    customerStack[customerStack.length - 1] ?? { name: 'list' };
  const currentDeliveryRoute =
    deliveryStack[deliveryStack.length - 1] ?? { name: 'overview' };
  const currentPaymentRoute =
    paymentStack[paymentStack.length - 1] ?? { name: 'dashboard' };
  const currentReportRoute = reportsStack[reportsStack.length - 1];

  const resetAllNavigation = useCallback(() => {
    setActiveTab('dashboard');
    setCustomerStack([{ name: 'list' }]);
    setDeliveryStack([{ name: 'overview' }]);
    setPaymentStack([{ name: 'dashboard' }]);
    setReportsStack([]);
  }, []);

  const pushCustomerRoute = useCallback((route: CustomerRoute) => {
    setCustomerStack((prev) => [...prev, route]);
  }, []);

  const replaceCustomerRoute = useCallback((route: CustomerRoute) => {
    setCustomerStack((prev) => [...prev.slice(0, -1), route]);
  }, []);

  const popCustomerRoute = useCallback(() => {
    setCustomerStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const pushDeliveryRoute = useCallback((route: DeliveryRoute) => {
    setDeliveryStack((prev) => [...prev, route]);
  }, []);

  const popDeliveryRoute = useCallback(() => {
    setDeliveryStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const pushPaymentRoute = useCallback((route: PaymentRoute) => {
    setPaymentStack((prev) => [...prev, route]);
  }, []);

  const popPaymentRoute = useCallback(() => {
    setPaymentStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const pushReportRoute = useCallback((route: ReportRoute) => {
    setReportsStack((prev) => [...prev, route]);
  }, []);

  const popReportRoute = useCallback(() => {
    setReportsStack((prev) => prev.slice(0, -1));
  }, []);

  const handleSelectTab = useCallback((tab: DashboardTabKey) => {
    if (tab === 'dashboard') {
      setReportsStack([]);
    } else if (tab === 'customers') {
      setCustomerStack([{ name: 'list' }]);
    } else if (tab === 'delivery') {
      setDeliveryStack([{ name: 'overview' }]);
    } else if (tab === 'payments') {
      setPaymentStack([{ name: 'dashboard' }]);
    }
    setActiveTab(tab);
  }, []);

  const handleOpenCustomerFromDashboard = useCallback((route: CustomerRoute) => {
    setCustomerStack(
      route.name === 'list' ? [{ name: 'list' }] : [{ name: 'list' }, route],
    );
    setActiveTab('customers');
  }, []);

  const handleOpenDeliveryFromDashboard = useCallback((route: DeliveryRoute) => {
    setDeliveryStack(
      route.name === 'overview'
        ? [{ name: 'overview' }]
        : [{ name: 'overview' }, route],
    );
    setActiveTab('delivery');
  }, []);

  const handleOpenPaymentFromDashboard = useCallback((route: PaymentRoute) => {
    setPaymentStack(
      route.name === 'dashboard'
        ? [{ name: 'dashboard' }]
        : [{ name: 'dashboard' }, route],
    );
    setActiveTab('payments');
  }, []);

  const handleOpenReportsFromDashboard = useCallback((route: ReportRoute) => {
    setReportsStack(
      route.name === 'dashboard'
        ? [{ name: 'dashboard' }]
        : [{ name: 'dashboard' }, route],
    );
    setActiveTab('dashboard');
  }, []);

  const handleSignOut = useCallback(() => {
    if (signingOut) {
      return;
    }

    Alert.alert('Sign Out', 'Sign out from the Admin session on this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setSigningOut(true);
            try {
              await signOut();
              resetAllNavigation();
            } finally {
              setSigningOut(false);
            }
          })();
        },
      },
    ]);
  }, [resetAllNavigation, signOut, signingOut]);

  useEffect(() => {
    if (Platform.OS === 'web' || recoveryStatus !== 'idle' || status !== 'authenticated') {
      return;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeTab === 'dashboard' && reportsStack.length > 0) {
        popReportRoute();
        return true;
      }
      if (activeTab === 'customers' && customerStack.length > 1) {
        popCustomerRoute();
        return true;
      }
      if (activeTab === 'delivery' && deliveryStack.length > 1) {
        popDeliveryRoute();
        return true;
      }
      if (activeTab === 'payments' && paymentStack.length > 1) {
        popPaymentRoute();
        return true;
      }
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return true;
      }
      return false;
    });

    return () => subscription.remove();
  }, [
    recoveryStatus,
    status,
    activeTab,
    customerStack.length,
    deliveryStack.length,
    paymentStack.length,
    reportsStack.length,
    popCustomerRoute,
    popDeliveryRoute,
    popPaymentRoute,
    popReportRoute,
  ]);

  useEffect(() => {
    if (
      Platform.OS === 'web' ||
      recoveryStatus !== 'idle' ||
      status !== 'unauthenticated' ||
      customerSession !== null ||
      unauthView === 'login'
    ) {
      return;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      clearRecoveryError();
      if (unauthView === 'requestSubscription') {
        setUnauthView('customerLogin');
      } else {
        setUnauthView('login');
      }
      return true;
    });

    return () => subscription.remove();
  }, [clearRecoveryError, customerSession, recoveryStatus, status, unauthView]);

  if (recoveryStatus === 'processing') {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Verifying password reset link...</Text>
      </View>
    );
  }

  if (recoveryStatus === 'ready') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <ResetPasswordScreen
          adminProfile={adminProfile}
          onUpdatePassword={async (newPassword) => {
            const result = await completePasswordUpdate(newPassword);
            if (result.ok) {
              setUnauthView('login');
            }
            return result;
          }}
          onCancelRecovery={async () => {
            setUnauthView('login');
            await cancelRecovery();
          }}
          onRequestNewLink={async () => {
            await cancelRecovery();
            setUnauthView('forgotPassword');
          }}
        />
      </View>
    );
  }

  if (status === 'loading' || (status === 'unauthenticated' && restoringCustomerSession)) {
    return (
      <View style={styles.loadingScreen}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Verifying session...</Text>
      </View>
    );
  }

  if (status === 'unauthenticated') {
    if (customerSession) {
      return (
        <View style={styles.root}>
          <StatusBar style="light" />
          <CustomerPortalDashboardScreen
            session={customerSession}
            refreshing={refreshingCustomerDashboard}
            error={customerDashboardError}
            onRefresh={refreshCustomerDashboard}
            onSignOut={async () => {
              await signOutCustomer();
              setUnauthView('customerLogin');
            }}
          />
        </View>
      );
    }

    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        {unauthView === 'forgotPassword' ? (
          <ForgotPasswordScreen
            cooldownSeconds={resendCooldownSeconds}
            onSendResetLink={sendPasswordReset}
            onBackToSignIn={() => {
              clearRecoveryError();
              setUnauthView('login');
            }}
            externalError={recoveryError}
            onDismissExternalError={clearRecoveryError}
          />
        ) : unauthView === 'customerLogin' ? (
          <CustomerLoginScreen
            onSignIn={signInCustomer}
            onOpenRequestSubscription={() => setUnauthView('requestSubscription')}
            onBackToAdminLogin={() => setUnauthView('login')}
          />
        ) : unauthView === 'requestSubscription' ? (
          <CustomerRequestSubmitScreen
            onBackToLogin={() => setUnauthView('customerLogin')}
          />
        ) : (
          <AdminLoginScreen
            onSignIn={signIn}
            onForgotPassword={() => {
              clearRecoveryError();
              setUnauthView('forgotPassword');
            }}
            onOpenCustomerLogin={() => {
              clearRecoveryError();
              setUnauthView('customerLogin');
            }}
            onOpenRequestSubscription={() => {
              clearRecoveryError();
              setUnauthView('requestSubscription');
            }}
            recoveryError={recoveryError}
            onDismissRecoveryError={clearRecoveryError}
          />
        )}
      </View>
    );
  }

  const renderBody = () => {
    if (activeTab === 'dashboard') {
      if (currentReportRoute) {
        return (
          <ReportsNavigator
            currentRoute={currentReportRoute}
            reportsState={reportsState}
            onNavigate={pushReportRoute}
            onBack={popReportRoute}
          />
        );
      }

      return (
        <AdminDashboardScreen
          adminProfile={adminProfile}
          customerState={customerState}
          deliveryState={deliveryState}
          paymentState={paymentState}
          onOpenCustomerRoute={handleOpenCustomerFromDashboard}
          onOpenDeliveryRoute={handleOpenDeliveryFromDashboard}
          onOpenPaymentRoute={handleOpenPaymentFromDashboard}
          onOpenReportsRoute={handleOpenReportsFromDashboard}
        />
      );
    }

    if (activeTab === 'customers') {
      return (
        <CustomerNavigator
          currentRoute={currentCustomerRoute}
          customerState={customerState}
          onNavigate={pushCustomerRoute}
          onReplace={replaceCustomerRoute}
          onBack={popCustomerRoute}
        />
      );
    }

    if (activeTab === 'delivery') {
      return (
        <DeliveryNavigator
          currentRoute={currentDeliveryRoute}
          deliveryState={deliveryState}
          onNavigate={pushDeliveryRoute}
          onBack={popDeliveryRoute}
        />
      );
    }

    if (activeTab === 'payments') {
      return (
        <PaymentNavigator
          currentRoute={currentPaymentRoute}
          paymentState={paymentState}
          onNavigate={pushPaymentRoute}
          onBack={popPaymentRoute}
        />
      );
    }

    const adminInitials = adminProfile?.fullName
      ? adminProfile.fullName
          .trim()
          .split(/\s+/)
          .filter((part) => part.length > 0)
          .slice(0, 2)
          .map((part) => part[0].toUpperCase())
          .join('')
      : ADMIN_PROFILE.initials;

    return (
      <View style={styles.placeholderScreen}>
        <DashboardHeader
          appTitle={APP_INFO.name}
          greeting="Settings"
          roleLabel={adminProfile?.roleLabel ?? ADMIN_PROFILE.role}
          initials={adminInitials || ADMIN_PROFILE.initials}
          onProfilePress={() => setActiveTab('dashboard')}
        />
        <View style={styles.placeholderBody}>
          <View style={styles.placeholderCard}>
            <View style={styles.placeholderIcon}>
              <AppIcon name="settings" size={26} color={COLORS.primary} />
            </View>
            <Text style={styles.placeholderTitle}>Settings Module</Text>
            {adminProfile ? (
              <Text style={styles.adminSessionMeta}>
                Signed in as {adminProfile.fullName} ({adminProfile.agencyName})
              </Text>
            ) : null}
            <Text style={styles.placeholderText}>
              Use Billing Settings inside the Payments tab to configure the
              monthly subscription rate and due date.
            </Text>
            <View style={styles.settingsActions}>
              <Pressable
                onPress={() => setActiveTab('dashboard')}
                android_ripple={{ color: 'rgba(255,255,255,0.2)' }}
                style={styles.backButton}
              >
                <Text style={styles.backButtonText}>Back to Dashboard</Text>
              </Pressable>

              <Pressable
                onPress={handleSignOut}
                disabled={signingOut}
                accessibilityRole="button"
                accessibilityLabel="Sign Out"
                android_ripple={{ color: '#FECACA' }}
                style={styles.signOutButton}
              >
                <Text style={styles.signOutButtonText}>
                  {signingOut ? 'Signing Out...' : 'Sign Out'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.content}>{renderBody()}</View>
      <BottomNavBar
        items={BOTTOM_NAV_ITEMS}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    padding: SPACING.xl,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  content: {
    flex: 1,
  },
  placeholderScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  placeholderBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  placeholderCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  placeholderIcon: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  adminSessionMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    textAlign: 'center',
  },
  placeholderText: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  settingsActions: {
    width: '100%',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  backButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  signOutButton: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  signOutButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#B91C1C',
  },
});
