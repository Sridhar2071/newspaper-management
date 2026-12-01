/// <reference types="jest" />

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { useCustomerManagement } from '@/hooks/useCustomerManagement';
import { usePaymentManagement } from '@/hooks/usePaymentManagement';
import { useReportsAnalytics } from '@/hooks/useReportsAnalytics';
import { AddCustomerScreen } from '@/screens/AddCustomerScreen';
import { AdminLoginScreen } from '@/screens/AdminLoginScreen';
import { BillingSettingsScreen } from '@/screens/BillingSettingsScreen';
import { CustomerDetailsScreen } from '@/screens/CustomerDetailsScreen';
import { CustomerPaymentListScreen } from '@/screens/CustomerPaymentListScreen';
import { CustomersListScreen } from '@/screens/CustomersListScreen';
import { MonthlyCollectionReportScreen } from '@/screens/MonthlyCollectionReportScreen';
import { PaymentHistoryScreen } from '@/screens/PaymentHistoryScreen';
import { RecordPaymentScreen } from '@/screens/RecordPaymentScreen';
import { ReportsDashboardScreen } from '@/screens/ReportsDashboardScreen';
import { supabase } from '@/services/supabaseClient';
import * as customerValidation from '@/utils/customerValidation';
import * as paymentUtils from '@/utils/paymentUtils';

const ADMIN_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const BOY_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ROUTE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const CUST_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const PAY_1_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const PAY_2_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

interface MockDbState {
  monthlyAmount: number;
  customers: {
    id: string;
    full_name: string;
    mobile_number: string;
    house_number: string;
    street_name: string;
    area: string;
    joining_date: string;
    subscription_start_date: string;
    status: 'active' | 'inactive';
    newspapers_count: number;
    customer_route_assignments: {
      delivery_boy_id: string;
      delivery_route_id: string | null;
    };
  }[];
  payments: {
    id: string;
    customer_id: string;
    billing_year: number;
    billing_month: number;
    billing_key: string;
    period_type: 'rolling';
    period_start_date: string;
    period_end_date: string;
    due_date: string;
    amount: number;
    status: 'paid' | 'pending';
    method: 'cash' | 'upi' | null;
    payment_date: string | null;
    created_at: string;
  }[];
}

function createInMemorySupabaseMock() {
  const state: MockDbState = {
    monthlyAmount: 220,
    customers: [],
    payments: [],
  };

  const fromMock = supabase.from as jest.Mock;
  const rpcMock = supabase.rpc as jest.Mock;

  fromMock.mockImplementation((table: string) => {
    const chain: Record<string, unknown> = {
      select: jest.fn(() => chain),
      eq: jest.fn(() => chain),
      order: jest.fn(() => {
        if (table === 'delivery_boys') {
          return Promise.resolve({
            data: [
              {
                id: BOY_ID,
                name: 'Suresh Kumar',
                phone: '9876543210',
                is_active: true,
              },
            ],
            error: null,
          });
        }
        if (table === 'delivery_routes') {
          return Promise.resolve({
            data: [
              {
                id: ROUTE_ID,
                route_name: 'Route 1',
                delivery_boy_id: BOY_ID,
              },
            ],
            error: null,
          });
        }
        if (table === 'customers') {
          return Promise.resolve({ data: [...state.customers], error: null });
        }
        if (table === 'customer_registration_requests') {
          return Promise.resolve({ data: [], error: null });
        }
        if (table === 'monthly_payments') {
          return chain;
        }
        return Promise.resolve({ data: [], error: null });
      }),
      limit: jest.fn(() => chain),
      maybeSingle: jest.fn(async () => {
        if (table === 'billing_settings') {
          return {
            data: { monthly_subscription_amount: state.monthlyAmount },
            error: null,
          };
        }
        return { data: null, error: null };
      }),
      update: jest.fn((payload: { monthly_subscription_amount?: number }) => {
        if (
          table === 'billing_settings' &&
          typeof payload.monthly_subscription_amount === 'number'
        ) {
          state.monthlyAmount = payload.monthly_subscription_amount;
        }
        return chain;
      }),
      then: (resolve: (value: unknown) => unknown) => {
        if (table === 'monthly_payments') {
          return Promise.resolve({
            data: [...state.payments],
            error: null,
          }).then(resolve);
        }
        return Promise.resolve({ data: [], error: null }).then(resolve);
      },
    };
    return chain;
  });

  rpcMock.mockImplementation(
    async (fnName: string, params: Record<string, string>) => {
      if (fnName === 'admin_create_customer') {
        const created = {
          id: CUST_ID,
          full_name: params.p_full_name,
          mobile_number: params.p_mobile_number,
          house_number: params.p_house_number,
          street_name: params.p_street_name,
          area: params.p_area,
          joining_date: params.p_joining_date,
          subscription_start_date: params.p_subscription_start_date,
          status: 'active' as const,
          newspapers_count: 1,
          customer_route_assignments: {
            delivery_boy_id: params.p_delivery_boy_id,
            delivery_route_id: ROUTE_ID,
          },
        };
        state.customers.unshift(created);
        return {
          data: [
            {
              ...created,
              delivery_boy_id: params.p_delivery_boy_id,
            },
          ],
          error: null,
        };
      }

      if (fnName === 'admin_record_rolling_payment') {
        const [yStr, mStr] = params.p_due_date.split('-');
        const id = state.payments.length === 0 ? PAY_1_ID : PAY_2_ID;
        const created = {
          id,
          customer_id: params.p_customer_id,
          billing_year: Number(yStr),
          billing_month: Number(mStr),
          billing_key: `${yStr}-${mStr}`,
          period_type: 'rolling' as const,
          period_start_date: params.p_period_start_date,
          period_end_date: params.p_period_end_date,
          due_date: params.p_due_date,
          amount: state.monthlyAmount,
          status: 'paid' as const,
          method: params.p_method as 'cash' | 'upi',
          payment_date: params.p_payment_date,
          created_at: `${params.p_payment_date}T10:00:00.000Z`,
        };
        state.payments.unshift(created);
        return { data: [created], error: null };
      }

      return { data: null, error: null };
    },
  );

  return state;
}

describe('App workflow automation (mocked isolated Supabase)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .spyOn(customerValidation, 'getTodayIsoDate')
      .mockReturnValue('2027-02-20');
    jest
      .spyOn(paymentUtils, 'getCurrentBillingPeriod')
      .mockReturnValue({ year: 2027, month: 2 });
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      const okButton = buttons?.find((b) => b.text === 'OK');
      okButton?.onPress?.();
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('Admin Login workflow validates and submits credentials', async () => {
    const onSignIn = jest.fn(async () => ({ ok: true }));
    const { getByPlaceholderText, getByText } = await render(
      <AdminLoginScreen onSignIn={onSignIn} onForgotPassword={jest.fn()} />,
    );

    await fireEvent.changeText(
      getByPlaceholderText('admin@example.com'),
      'admin@newspaper.test',
    );
    await fireEvent.changeText(
      getByPlaceholderText('Enter password'),
      'TestPass#123',
    );
    await fireEvent.press(getByText('Sign In'));

    await waitFor(() => {
      expect(onSignIn).toHaveBeenCalledWith(
        'admin@newspaper.test',
        'TestPass#123',
      );
    });
  });

  test('End-to-end Customer -> Billing Settings -> Cash/UPI Payments -> History -> Reports flow', async () => {
    const dbState = createInMemorySupabaseMock();

    type Stage =
      | 'addCustomer'
      | 'customerList'
      | 'customerDetails'
      | 'paymentList'
      | 'recordCash'
      | 'recordUpi'
      | 'billingSettings'
      | 'history'
      | 'reportsDashboard'
      | 'monthlyReport';

    function WorkflowHarness({ initialStage }: { initialStage: Stage }) {
      const [stage, setStage] = useState<Stage>(initialStage);
      useEffect(() => {
        setStage(initialStage);
      }, [initialStage]);
      const customerState = useCustomerManagement({
        isAuthenticated: true,
        adminProfileId: ADMIN_ID,
      });
      const paymentState = usePaymentManagement(customerState);
      const reportsState = useReportsAnalytics(customerState, paymentState);

      return (
        <View style={{ flex: 1 }}>
          {stage === 'addCustomer' ? (
            <AddCustomerScreen
              customerState={customerState}
              onBack={jest.fn()}
              onCustomerCreated={() => setStage('customerList')}
            />
          ) : null}

          {stage === 'customerList' ? (
            <CustomersListScreen
              customerState={customerState}
              onOpenDetails={() => setStage('customerDetails')}
              onAddCustomer={() => setStage('addCustomer')}
              onOpenRequests={jest.fn()}
            />
          ) : null}

          {stage === 'customerDetails' ? (
            <CustomerDetailsScreen
              customerId={CUST_ID}
              customerState={customerState}
              onBack={() => setStage('customerList')}
              onEdit={jest.fn()}
            />
          ) : null}

          {stage === 'paymentList' ? (
            <CustomerPaymentListScreen
              paymentState={paymentState}
              initialFilter="pending"
              onBack={jest.fn()}
              onRecordPayment={(
                _custId,
                start,
              ) => {
                setStage(start === '2026-12-15' ? 'recordCash' : 'recordUpi');
              }}
            />
          ) : null}

          {stage === 'recordCash' ? (
            <RecordPaymentScreen
              customerId={CUST_ID}
              periodStartDate="2026-12-15"
              periodEndDate="2027-01-15"
              dueDate="2027-01-15"
              amount={paymentState.effectiveMonthlyAmount}
              paymentState={paymentState}
              onBack={jest.fn()}
              onSuccess={() => setStage('recordUpi')}
            />
          ) : null}

          {stage === 'recordUpi' ? (
            <RecordPaymentScreen
              customerId={CUST_ID}
              periodStartDate="2027-01-15"
              periodEndDate="2027-02-15"
              dueDate="2027-02-15"
              amount={paymentState.effectiveMonthlyAmount}
              paymentState={paymentState}
              onBack={jest.fn()}
              onSuccess={() => setStage('billingSettings')}
            />
          ) : null}

          {stage === 'billingSettings' ? (
            <BillingSettingsScreen
              paymentState={paymentState}
              onBack={() => setStage('history')}
            />
          ) : null}

          {stage === 'history' ? (
            <PaymentHistoryScreen
              paymentState={paymentState}
              onBack={() => setStage('reportsDashboard')}
            />
          ) : null}

          {stage === 'reportsDashboard' ? (
            <ReportsDashboardScreen
              reportsState={reportsState}
              onBack={jest.fn()}
              onNavigate={() => setStage('monthlyReport')}
            />
          ) : null}

          {stage === 'monthlyReport' ? (
            <MonthlyCollectionReportScreen
              reportsState={reportsState}
              onBack={jest.fn()}
            />
          ) : null}
        </View>
      );
    }

    const screen = await render(<WorkflowHarness initialStage="addCustomer" />);

    // Wait for initial snapshot delivery boy load
    await waitFor(() => {
      expect(screen.getByText('Suresh Kumar')).toBeTruthy();
    });

    // 2. Add Customer (subscriptionStartDate = 2026-12-15)
    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Rohan Verma'),
      'Ananya Rao',
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText('10-digit mobile number'),
      '9811112222',
    );
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. B-12'), '12-C');
    await fireEvent.changeText(
      screen.getByPlaceholderText('YYYY-MM-DD (e.g. 2026-12-15)'),
      '2026-12-15',
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Rosewood Lane'),
      'Cedar Street',
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText('e.g. Green Park'),
      'Lakeview',
    );

    await fireEvent.press(screen.getByText('Save Customer'));

    // 3. Customer List renders & filters
    await waitFor(() => {
      expect(screen.getByText('Ananya Rao')).toBeTruthy();
    });
    expect(dbState.customers[0].subscription_start_date).toBe('2026-12-15');

    // Navigate to Customer Details & verify rolling policy
    await fireEvent.press(screen.getByText('View Details'));
    expect(screen.getByText('2026-12-15')).toBeTruthy();
    expect(screen.getByText('₹220 / full month')).toBeTruthy();

    // Render Payment List (2 completed periods as of 2027-02-20: Jan 15 & Feb 15)
    await screen.rerender(<WorkflowHarness initialStage="paymentList" />);
    await waitFor(() => {
      expect(screen.getByText('2026-12-15 → 2027-01-15')).toBeTruthy();
      expect(screen.getByText('2027-01-15 → 2027-02-15')).toBeTruthy();
    });

    // 6. Record Cash Payment for first period
    const recordButtons = screen.getAllByText('Record Payment');
    await fireEvent.press(recordButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Due: 2027-01-15')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Confirm Payment'));

    // 7. Record UPI Payment for second period
    await waitFor(() => {
      expect(screen.getByText('Due: 2027-02-15')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('UPI'));
    await fireEvent.press(screen.getByText('Confirm Payment'));

    // 5. Billing Settings updates global amount (220 -> 240) without altering start date
    await waitFor(() => {
      expect(screen.getByText('Global Subscription Amount')).toBeTruthy();
    });
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. 220'), '240');
    await fireEvent.press(screen.getByText('Save Settings'));

    // 8. Payment History shows both Cash and UPI snapshots at ₹220
    await waitFor(() => {
      expect(screen.getByText('Payment History')).toBeTruthy();
      expect(screen.getByText('Total Collected: ₹440')).toBeTruthy();
      expect(screen.getByText('Period: 2026-12-15 → 2027-01-15')).toBeTruthy();
      expect(screen.getByText('Period: 2027-01-15 → 2027-02-15')).toBeTruthy();
    });
    expect(dbState.customers[0].subscription_start_date).toBe('2026-12-15');
    expect(dbState.monthlyAmount).toBe(240);

    // 9. Reports Dashboard & Monthly Collection Report
    await screen.rerender(<WorkflowHarness initialStage="reportsDashboard" />);
    await waitFor(() => {
      expect(screen.getByText('Reports & Analytics')).toBeTruthy();
      expect(screen.getByText('₹220')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Monthly Collection'));
    await waitFor(() => {
      expect(screen.getByText('Monthly Collection Report')).toBeTruthy();
      expect(screen.getByText('UPI Collection (1 payments)')).toBeTruthy();
    });
  });
});
