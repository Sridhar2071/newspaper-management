import type { DeliveryManagementState } from '@/hooks/useDeliveryManagement';
import { AddDeliveryBoyScreen } from '@/screens/AddDeliveryBoyScreen';
import { AreaManagementScreen } from '@/screens/AreaManagementScreen';
import { CustomerAssignmentsScreen } from '@/screens/CustomerAssignmentsScreen';
import { DailyDeliveryTrackingScreen } from '@/screens/DailyDeliveryTrackingScreen';
import { DeliveryBoyDetailsScreen } from '@/screens/DeliveryBoyDetailsScreen';
import { DeliveryHistoryScreen } from '@/screens/DeliveryHistoryScreen';
import { DeliveryOverviewScreen } from '@/screens/DeliveryOverviewScreen';
import { EditDeliveryBoyScreen } from '@/screens/EditDeliveryBoyScreen';
import type { DeliveryRoute } from '@/types';

interface DeliveryNavigatorProps {
  currentRoute: DeliveryRoute;
  deliveryState: DeliveryManagementState;
  onNavigate: (route: DeliveryRoute) => void;
  onBack: () => void;
}

export function DeliveryNavigator({
  currentRoute,
  deliveryState,
  onNavigate,
  onBack,
}: DeliveryNavigatorProps) {
  switch (currentRoute.name) {
    case 'overview':
      return (
        <DeliveryOverviewScreen
          deliveryState={deliveryState}
          onNavigate={onNavigate}
        />
      );

    case 'boyDetails':
      return (
        <DeliveryBoyDetailsScreen
          deliveryBoyId={currentRoute.deliveryBoyId}
          deliveryState={deliveryState}
          onBack={onBack}
          onEdit={(deliveryBoyId) => onNavigate({ name: 'editBoy', deliveryBoyId })}
          onManageAssignments={() => onNavigate({ name: 'assignments' })}
        />
      );

    case 'addBoy':
      return (
        <AddDeliveryBoyScreen
          deliveryState={deliveryState}
          onBack={onBack}
          onCreated={onBack}
        />
      );

    case 'editBoy':
      return (
        <EditDeliveryBoyScreen
          deliveryBoyId={currentRoute.deliveryBoyId}
          deliveryState={deliveryState}
          onBack={onBack}
          onSaved={onBack}
        />
      );

    case 'assignments':
      return (
        <CustomerAssignmentsScreen
          deliveryState={deliveryState}
          onBack={onBack}
        />
      );

    case 'areas':
      return (
        <AreaManagementScreen
          deliveryState={deliveryState}
          initialArea={currentRoute.selectedArea}
          onBack={onBack}
        />
      );

    case 'tracking':
      return (
        <DailyDeliveryTrackingScreen
          deliveryState={deliveryState}
          initialDate={currentRoute.initialDate}
          onBack={onBack}
          onOpenHistory={() => onNavigate({ name: 'history' })}
        />
      );

    case 'history':
      return (
        <DeliveryHistoryScreen
          deliveryState={deliveryState}
          onBack={onBack}
        />
      );
  }
}
