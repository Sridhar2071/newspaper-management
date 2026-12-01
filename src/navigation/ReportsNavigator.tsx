import type { ReportsAnalyticsState } from '@/hooks/useReportsAnalytics';
import { CustomerReportScreen } from '@/screens/CustomerReportScreen';
import { MonthlyCollectionReportScreen } from '@/screens/MonthlyCollectionReportScreen';
import { MonthlyComparisonScreen } from '@/screens/MonthlyComparisonScreen';
import { PaymentMethodReportScreen } from '@/screens/PaymentMethodReportScreen';
import { ReportsDashboardScreen } from '@/screens/ReportsDashboardScreen';
import type { ReportRoute } from '@/types';

interface ReportsNavigatorProps {
  currentRoute: ReportRoute;
  reportsState: ReportsAnalyticsState;
  onNavigate: (route: ReportRoute) => void;
  onBack: () => void;
}

export function ReportsNavigator({
  currentRoute,
  reportsState,
  onNavigate,
  onBack,
}: ReportsNavigatorProps) {
  switch (currentRoute.name) {
    case 'dashboard':
      return (
        <ReportsDashboardScreen
          reportsState={reportsState}
          onBack={onBack}
          onNavigate={onNavigate}
        />
      );

    case 'monthlyCollection':
      return (
        <MonthlyCollectionReportScreen
          reportsState={reportsState}
          onBack={onBack}
        />
      );

    case 'paymentMethods':
      return (
        <PaymentMethodReportScreen
          reportsState={reportsState}
          onBack={onBack}
        />
      );

    case 'customers':
      return (
        <CustomerReportScreen
          reportsState={reportsState}
          onBack={onBack}
        />
      );

    case 'monthlyComparison':
      return (
        <MonthlyComparisonScreen
          reportsState={reportsState}
          onBack={onBack}
        />
      );
  }
}
