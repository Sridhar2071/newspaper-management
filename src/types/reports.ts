import type { Customer, DeliveryBoy } from './customer';

export interface MonthlyCollectionReportData {
  billingKey: string;
  billingYear: number;
  billingMonth: number;
  totalActiveCustomers: number;
  totalInactiveCustomers: number;
  totalCollected: number;
  cashCollected: number;
  upiCollected: number;
  cashCount: number;
  upiCount: number;
  totalPaymentCount: number;
  paidCustomersCount: number;
  pendingCustomersCount: number;
  totalPendingAmount: number;
}

export interface PaymentMethodSummary {
  totalCollected: number;
  totalCount: number;
  cashAmount: number;
  cashCount: number;
  cashPercent: number;
  upiAmount: number;
  upiCount: number;
  upiPercent: number;
}

export interface CustomerDeliveryGroup {
  deliveryBoy: DeliveryBoy | null;
  groupTitle: string;
  groupSubtitle: string;
  totalCount: number;
  activeCount: number;
  inactiveCount: number;
  customers: Customer[];
}

export interface CustomerReportSummary {
  totalCustomers: number;
  activeCustomers: number;
  inactiveCustomers: number;
  groups: CustomerDeliveryGroup[];
}

export interface MonthlyComparisonItem {
  billingKey: string;
  label: string;
  totalCollected: number;
  cashCollected: number;
  upiCollected: number;
  paymentCount: number;
  barRatio: number;
}

export type ReportRoute =
  | { name: 'dashboard' }
  | { name: 'monthlyCollection' }
  | { name: 'paymentMethods' }
  | { name: 'customers' }
  | { name: 'monthlyComparison' };
