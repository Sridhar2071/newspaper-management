export type CustomerStatus = 'active' | 'inactive';

export interface DeliveryBoy {
  id: string;
  name: string;
  phone: string;
  routeName: string;
  isActive?: boolean;
}

export interface Customer {
  id: string;
  fullName: string;
  mobileNumber: string;
  houseNumber: string;
  streetName: string;
  area: string;
  joiningDate: string;
  subscriptionStartDate: string;
  deliveryBoyId: string;
  status: CustomerStatus;
  newspapersCount: 1;
  monthlyBillAmount: number;
}

export interface CustomerRegistrationRequest {
  id: string;
  fullName: string;
  mobileNumber: string;
  houseNumber: string;
  streetName: string;
  area: string;
  requestedDate: string;
  preferredDeliveryBoyId: string;
  notes?: string;
}

export interface CustomerFormValues {
  fullName: string;
  mobileNumber: string;
  houseNumber: string;
  streetName: string;
  area: string;
  joiningDate: string;
  subscriptionStartDate: string;
  deliveryBoyId: string;
}

export type CustomerFormErrors = Partial<Record<keyof CustomerFormValues, string>>;

export type CustomerRoute =
  | { name: 'list' }
  | { name: 'details'; customerId: string }
  | { name: 'add' }
  | { name: 'edit'; customerId: string }
  | { name: 'requests' };
