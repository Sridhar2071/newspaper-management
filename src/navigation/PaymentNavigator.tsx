import type { PaymentManagementState } from '@/hooks/usePaymentManagement';
import { BillingSettingsScreen } from '@/screens/BillingSettingsScreen';
import { CustomerPaymentListScreen } from '@/screens/CustomerPaymentListScreen';
import { PaymentDashboardScreen } from '@/screens/PaymentDashboardScreen';
import { PaymentHistoryScreen } from '@/screens/PaymentHistoryScreen';
import { RecordPaymentScreen } from '@/screens/RecordPaymentScreen';
import type { PaymentRoute } from '@/types';

interface PaymentNavigatorProps {
  currentRoute: PaymentRoute;
  paymentState: PaymentManagementState;
  onNavigate: (route: PaymentRoute) => void;
  onBack: () => void;
}

export function PaymentNavigator({
  currentRoute,
  paymentState,
  onNavigate,
  onBack,
}: PaymentNavigatorProps) {
  switch (currentRoute.name) {
    case 'dashboard':
      return (
        <PaymentDashboardScreen
          paymentState={paymentState}
          onNavigate={onNavigate}
        />
      );

    case 'list':
      return (
        <CustomerPaymentListScreen
          paymentState={paymentState}
          initialFilter={currentRoute.initialFilter}
          onBack={onBack}
          onRecordPayment={(
            customerId,
            periodStartDate,
            periodEndDate,
            dueDate,
            amount,
          ) =>
            onNavigate({
              name: 'record',
              customerId,
              periodStartDate,
              periodEndDate,
              dueDate,
              amount,
            })
          }
        />
      );

    case 'record':
      return (
        <RecordPaymentScreen
          customerId={currentRoute.customerId}
          periodStartDate={currentRoute.periodStartDate}
          periodEndDate={currentRoute.periodEndDate}
          dueDate={currentRoute.dueDate}
          amount={currentRoute.amount}
          paymentState={paymentState}
          onBack={onBack}
          onSuccess={onBack}
        />
      );

    case 'history':
      return (
        <PaymentHistoryScreen
          paymentState={paymentState}
          initialMode={currentRoute.initialMode}
          onBack={onBack}
        />
      );

    case 'settings':
      return (
        <BillingSettingsScreen
          paymentState={paymentState}
          onBack={onBack}
        />
      );
  }
}
