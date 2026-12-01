import type { CustomerManagementState } from '@/hooks/useCustomerManagement';
import { AddCustomerScreen } from '@/screens/AddCustomerScreen';
import { CustomerDetailsScreen } from '@/screens/CustomerDetailsScreen';
import { CustomerRequestsScreen } from '@/screens/CustomerRequestsScreen';
import { CustomersListScreen } from '@/screens/CustomersListScreen';
import { EditCustomerScreen } from '@/screens/EditCustomerScreen';
import type { CustomerRoute } from '@/types';

interface CustomerNavigatorProps {
  currentRoute: CustomerRoute;
  customerState: CustomerManagementState;
  onNavigate: (route: CustomerRoute) => void;
  onReplace: (route: CustomerRoute) => void;
  onBack: () => void;
}

export function CustomerNavigator({
  currentRoute,
  customerState,
  onNavigate,
  onReplace,
  onBack,
}: CustomerNavigatorProps) {
  switch (currentRoute.name) {
    case 'list':
      return (
        <CustomersListScreen
          customerState={customerState}
          onOpenDetails={(customerId) =>
            onNavigate({ name: 'details', customerId })
          }
          onAddCustomer={() => onNavigate({ name: 'add' })}
          onOpenRequests={() => onNavigate({ name: 'requests' })}
        />
      );

    case 'add':
      return (
        <AddCustomerScreen
          customerState={customerState}
          onBack={onBack}
          onCustomerCreated={(customerId) =>
            onReplace({ name: 'details', customerId })
          }
        />
      );

    case 'details':
      return (
        <CustomerDetailsScreen
          customerId={currentRoute.customerId}
          customerState={customerState}
          onBack={onBack}
          onEdit={(customerId) => onNavigate({ name: 'edit', customerId })}
        />
      );

    case 'edit':
      return (
        <EditCustomerScreen
          customerId={currentRoute.customerId}
          customerState={customerState}
          onBack={onBack}
          onSaved={onBack}
        />
      );

    case 'requests':
      return (
        <CustomerRequestsScreen
          customerState={customerState}
          onBack={onBack}
        />
      );
  }
}
