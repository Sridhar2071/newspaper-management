import type { Customer } from './customer';

export type PaymentMethod = 'cash' | 'upi';
export type PaymentStatus = 'paid' | 'pending';
export type PaymentListFilter = 'all' | PaymentStatus;
export type PaymentPeriodType = 'rolling' | 'legacy_calendar';

export interface BillingSettings {
  monthlySubscriptionAmount: number;
}

export interface PaymentRecord {
  id: string;
  customerId: string;
  billingYear: number;
  billingMonth: number;
  billingKey: string;
  periodType: PaymentPeriodType;
  periodStartDate: string | null;
  periodEndDate: string | null;
  dueDate: string | null;
  amount: number;
  status: PaymentStatus;
  method: PaymentMethod | null;
  paymentDate: string | null;
  recordedAt: string;
}

export interface CustomerMonthlyPaymentItem {
  id: string;
  customer: Customer;
  periodKey: string;
  billingKey: string;
  billingYear: number;
  billingMonth: number;
  periodStartDate: string;
  periodEndDate: string;
  dueDate: string;
  status: PaymentStatus;
  amount: number;
  record?: PaymentRecord;
}

export interface MonthlyPaymentSummary {
  billingKey: string;
  billingYear: number;
  billingMonth: number;
  totalActiveCustomers: number;
  paidCount: number;
  pendingCount: number;
  totalCollected: number;
  totalPendingAmount: number;
}

export interface RecordPaymentInput {
  customerId: string;
  periodStartDate: string;
  periodEndDate: string;
  dueDate: string;
  method: PaymentMethod;
  paymentDate: string;
}

export type PaymentRoute =
  | { name: 'dashboard' }
  | { name: 'list'; initialFilter?: PaymentListFilter }
  | {
      name: 'record';
      customerId: string;
      periodStartDate: string;
      periodEndDate: string;
      dueDate: string;
      amount: number;
    }
  | { name: 'history'; initialMode?: 'month' | 'customer' }
  | { name: 'settings' };
