import type { Customer } from './customer';

export type DeliveryStatus = 'delivered' | 'missed';

export interface DeliveryRecord {
  id: string;
  customerId: string;
  deliveryBoyId: string;
  date: string;
  status: DeliveryStatus;
  note?: string;
  updatedAt: string;
}

export interface UpsertDeliveryInput {
  customerId: string;
  deliveryBoyId: string;
  date: string;
  status: DeliveryStatus;
  note?: string;
}

export interface DeliveryHistoryFilters {
  date?: string;
  deliveryBoyId?: string;
  status?: DeliveryStatus | 'all';
}

export interface AreaGroupSummary {
  area: string;
  totalCount: number;
  activeCount: number;
  inactiveCount: number;
  customers: Customer[];
}

export interface DeliveryBoyFormValues {
  name: string;
  phone: string;
  isActive: boolean;
}

export type DeliveryBoyFormErrors = Partial<Record<'name' | 'phone', string>>;

export type DeliveryRoute =
  | { name: 'overview' }
  | { name: 'boyDetails'; deliveryBoyId: string }
  | { name: 'addBoy' }
  | { name: 'editBoy'; deliveryBoyId: string }
  | { name: 'assignments' }
  | { name: 'areas'; selectedArea?: string }
  | { name: 'tracking'; initialDate?: string }
  | { name: 'history' };
