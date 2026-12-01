/// <reference types="jest" />

import * as SecureStore from 'expo-secure-store';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { useCustomerManagement } from '@/hooks/useCustomerManagement';
import { useDeliveryManagement } from '@/hooks/useDeliveryManagement';
import { usePaymentManagement } from '@/hooks/usePaymentManagement';
import { AdminDashboardScreen } from '@/screens/AdminDashboardScreen';
import { CustomerLoginScreen } from '@/screens/CustomerLoginScreen';
import { CustomerPortalDashboardScreen } from '@/screens/CustomerPortalDashboardScreen';
import { CustomerRequestSubmitScreen } from '@/screens/CustomerRequestSubmitScreen';
import {
  adminSetCustomerCredentialsInDb,
  restoreCustomerPortalSession,
  signInCustomerWithMobile,
  signOutCustomerPortal,
} from '@/services/customerPortalService';
import {
  mapSupabaseError,
  reassignCustomerDeliveryBoy,
  updateCustomerStatusInDb,
} from '@/services/customerService';
import { supabase } from '@/services/supabaseClient';
import * as customerValidation from '@/utils/customerValidation';
import * as paymentUtils from '@/utils/paymentUtils';

describe('Admin Dashboard live metrics & Customer Login workflows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .spyOn(customerValidation, 'getTodayIsoDate')
      .mockReturnValue('2027-02-20');
    jest
      .spyOn(paymentUtils, 'getCurrentBillingPeriod')
      .mockReturnValue({ year: 2027, month: 2 });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('AdminDashboardScreen displays real Supabase customer, collection, pending, and delivery boy counts without demo data', async () => {
    const fromMock = supabase.from as jest.Mock;

    fromMock.mockImplementation((table: string) => {
      const chain: Record<string, unknown> = {
        select: jest.fn(() => chain),
        eq: jest.fn(() => chain),
        order: jest.fn(() => {
          if (table === 'delivery_boys') {
            return Promise.resolve({
              data: [
                {
                  id: '22222222-2222-4222-8222-222222222221',
                  name: 'Active Boy',
                  phone: '9876543210',
                  is_active: true,
                },
                {
                  id: '22222222-2222-4222-8222-222222222222',
                  name: 'Inactive Boy',
                  phone: '9876543211',
                  is_active: false,
                },
              ],
              error: null,
            });
          }
          if (table === 'delivery_routes') {
            return Promise.resolve({ data: [], error: null });
          }
          if (table === 'customers') {
            return Promise.resolve({
              data: [
                {
                  id: '11111111-1111-4111-8111-111111111111',
                  full_name: 'Asha Sharma',
                  mobile_number: '9811111111',
                  house_number: 'A-1',
                  street_name: 'Main St',
                  area: 'Green Park',
                  joining_date: '2026-12-15',
                  subscription_start_date: '2026-12-15',
                  status: 'active',
                  newspapers_count: 1,
                  customer_route_assignments: [
                    {
                      delivery_boy_id: '22222222-2222-4222-8222-222222222221',
                      delivery_route_id: null,
                    },
                  ],
                },
                {
                  id: '11111111-1111-4111-8111-111111111112',
                  full_name: 'Vikram Mehta',
                  mobile_number: '9822222222',
                  house_number: 'B-2',
                  street_name: 'Oak St',
                  area: 'Lakeview',
                  joining_date: '2026-11-01',
                  subscription_start_date: '2026-11-01',
                  status: 'inactive',
                  newspapers_count: 1,
                  customer_route_assignments: [],
                },
              ],
              error: null,
            });
          }
          if (table === 'customer_registration_requests') {
            return Promise.resolve({
              data: [
                {
                  id: '33333333-3333-4333-8333-333333333331',
                  full_name: 'Pending Applicant',
                  mobile_number: '9833333333',
                  house_number: 'Pending Admin Entry',
                  street_name: 'Pending Admin Entry',
                  area: 'Pending Admin Entry',
                  requested_date: '2027-02-19',
                  preferred_delivery_boy_id: null,
                  notes: null,
                },
              ],
              error: null,
            });
          }
          return chain;
        }),
        limit: jest.fn(() => chain),
        maybeSingle: jest.fn(async () => ({
          data: { monthly_subscription_amount: 220 },
          error: null,
        })),
        then: (resolve: (value: unknown) => unknown) => {
          if (table === 'monthly_payments') {
            return Promise.resolve({
              data: [
                {
                  id: '44444444-4444-4444-8444-444444444441',
                  customer_id: '11111111-1111-4111-8111-111111111111',
                  billing_year: 2027,
                  billing_month: 2,
                  billing_key: '2027-02',
                  period_type: 'rolling',
                  period_start_date: '2027-01-15',
                  period_end_date: '2027-02-15',
                  due_date: '2027-02-15',
                  amount: 220,
                  status: 'paid',
                  method: 'cash',
                  payment_date: '2027-02-16',
                  created_at: '2027-02-16T10:00:00Z',
                },
              ],
              error: null,
            }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return chain;
    });

    function Harness() {
      const customerState = useCustomerManagement({
        isAuthenticated: true,
        adminProfileId: '99999999-9999-4999-8999-999999999999',
      });
      const deliveryState = useDeliveryManagement(customerState);
      const paymentState = usePaymentManagement(customerState);

      return (
        <AdminDashboardScreen
          adminProfile={{
            id: '99999999-9999-4999-8999-999999999999',
            authUserId: '88888888-8888-4888-8888-888888888888',
            fullName: 'Surya Admin',
            agencyName: 'City News Agency',
            roleLabel: 'Owner Admin',
            username: 'surya_admin',
            phone: '9876543210',
          }}
          customerState={customerState}
          deliveryState={deliveryState}
          paymentState={paymentState}
        />
      );
    }

    const screen = await render(<Harness />);

    await waitFor(() => {
      expect(screen.getByText('Welcome, Surya Admin')).toBeTruthy();
      expect(screen.getByText('2')).toBeTruthy();
      expect(screen.getByText('1 active • 1 inactive')).toBeTruthy();
      expect(screen.getByText('1 of 2 active')).toBeTruthy();
      expect(screen.getByText('1 pending approval')).toBeTruthy();
      expect(screen.getByText('Review rolling dues & rate')).toBeTruthy();
      expect(screen.getByText('Pending Subscription Request')).toBeTruthy();
      expect(screen.getByText('Payment Recorded')).toBeTruthy();
    });

    expect(screen.queryByText('120')).toBeNull();
    expect(screen.queryByText('Demo Data')).toBeNull();
    expect(screen.queryByText('Prepare Nov invoices')).toBeNull();

    // Switching to Deliveries filter shows honest empty state (no fake delivery logs)
    await fireEvent.press(screen.getByText('Deliveries'));
    expect(screen.getByText('No Delivery Logs in Database')).toBeTruthy();
  });

  test('Customer subscription request, customer login, and minimal customer portal dashboard work cleanly', async () => {
    const rpcMock = supabase.rpc as jest.Mock;
    rpcMock.mockResolvedValueOnce({
      data: [
        {
          id: 'req-1',
          full_name: 'Kiran Das',
          mobile_number: '9844444444',
          requested_date: '2027-02-20',
          request_status: 'pending',
        },
      ],
      error: null,
    });

    const reqScreen = await render(
      <CustomerRequestSubmitScreen onBackToLogin={jest.fn()} />,
    );

    await fireEvent.changeText(
      reqScreen.getByPlaceholderText('e.g. Rohan Verma'),
      'Kiran Das',
    );
    await fireEvent.changeText(
      reqScreen.getByPlaceholderText('10-digit mobile number'),
      '9844444444',
    );
    await fireEvent.press(reqScreen.getByText('Submit Request'));

    await waitFor(() => {
      expect(rpcMock).toHaveBeenCalledWith(
        'public_submit_registration_request',
        {
          p_full_name: 'Kiran Das',
          p_mobile_number: '9844444444',
        },
      );
      expect(reqScreen.getByText('Request Submitted')).toBeTruthy();
    });

    const onCustomerSignIn = jest.fn(async () => ({ ok: true }));
    const loginScreen = await render(
      <CustomerLoginScreen
        onSignIn={onCustomerSignIn}
        onOpenRequestSubscription={jest.fn()}
        onBackToAdminLogin={jest.fn()}
      />,
    );

    await fireEvent.changeText(
      loginScreen.getByPlaceholderText('10-digit mobile number'),
      '9844444444',
    );
    await fireEvent.changeText(
      loginScreen.getByPlaceholderText('Enter customer password'),
      'Secret#123',
    );
    await fireEvent.press(loginScreen.getByLabelText('Sign in as Customer'));

    await waitFor(() => {
      expect(onCustomerSignIn).toHaveBeenCalledWith('9844444444', 'Secret#123');
    });

    const onSignOut = jest.fn(async () => {});
    const portalScreen = await render(
      <CustomerPortalDashboardScreen
        session={{
          sessionToken: 'token-123',
          customerId: 'cust-123',
          fullName: 'Kiran Das',
          paidMonthsCount: 3,
          pendingMonthsCount: 1,
        }}
        refreshing={false}
        error={null}
        onRefresh={jest.fn(async () => {})}
        onSignOut={onSignOut}
      />,
    );

    expect(portalScreen.getByText('Kiran Das')).toBeTruthy();
    expect(portalScreen.getByText('3')).toBeTruthy();
    expect(portalScreen.getByText('Paid Months')).toBeTruthy();
    expect(portalScreen.getByText('1')).toBeTruthy();
    expect(portalScreen.getByText('Pending Months')).toBeTruthy();

    await fireEvent.press(portalScreen.getByText('Log Out'));
    await waitFor(() => {
      expect(onSignOut).toHaveBeenCalled();
    });
  });

  test('Customer credential password handling avoids silent trimming and handles zero-row invalid logins safely', async () => {
    const rpcMock = supabase.rpc as jest.Mock;
    (
      SecureStore as unknown as { __clearTestStore?: () => void }
    ).__clearTestStore?.();

    const whitespaceAdminResult = await adminSetCustomerCredentialsInDb(
      'cust-1',
      '      ',
      true,
    );
    expect(whitespaceAdminResult.ok).toBe(false);
    expect(rpcMock).not.toHaveBeenCalled();

    const shortAdminResult = await adminSetCustomerCredentialsInDb(
      'cust-1',
      '12345',
      true,
    );
    expect(shortAdminResult.ok).toBe(false);
    expect(rpcMock).not.toHaveBeenCalled();

    rpcMock.mockResolvedValueOnce({
      data: [
        {
          customer_id: 'cust-1',
          is_enabled: true,
          last_login_at: null,
          updated_at: '2026-12-01T10:00:00Z',
        },
      ],
      error: null,
    });
    const exactAdminResult = await adminSetCustomerCredentialsInDb(
      'cust-1',
      ' Secret#123 ',
      true,
    );
    expect(exactAdminResult.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith('admin_set_customer_credentials', {
      p_customer_id: 'cust-1',
      p_password: ' Secret#123 ',
      p_is_enabled: true,
    });

    rpcMock.mockResolvedValueOnce({
      data: null,
      error: {
        code: 'PGRST202',
        message: 'Could not find the function public.customer_login',
      },
    });
    const missingMigrationLogin = await signInCustomerWithMobile(
      '9844444444',
      'Secret#123',
    );
    expect(missingMigrationLogin.ok).toBe(false);
    if (!missingMigrationLogin.ok) {
      expect(missingMigrationLogin.error).toContain(
        '202612010002_customer_login_and_requests.sql',
      );
    }

    const whitespaceLogin = await signInCustomerWithMobile(
      '9844444444',
      '      ',
    );
    expect(whitespaceLogin).toEqual({
      ok: false,
      error: 'Enter your password.',
    });

    // Zero-row SQL response (invalid credentials recorded in DB without throwing)
    rpcMock.mockResolvedValueOnce({ data: [], error: null });
    const zeroRowLogin = await signInCustomerWithMobile(
      '9844444444',
      'WrongPass',
    );
    expect(zeroRowLogin).toEqual({
      ok: false,
      error: 'Invalid mobile number or password.',
    });
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();

    const loginScreen = await render(
      <CustomerLoginScreen
        onSignIn={async (m, p) => {
          const res = await signInCustomerWithMobile(m, p);
          return res.ok ? { ok: true } : { ok: false, error: res.error };
        }}
        onOpenRequestSubscription={jest.fn()}
        onBackToAdminLogin={jest.fn()}
      />,
    );
    rpcMock.mockResolvedValueOnce({ data: [], error: null });
    await fireEvent.changeText(
      loginScreen.getByPlaceholderText('10-digit mobile number'),
      '9844444444',
    );
    await fireEvent.changeText(
      loginScreen.getByPlaceholderText('Enter customer password'),
      'WrongPass',
    );
    await fireEvent.press(loginScreen.getByLabelText('Sign in as Customer'));

    await waitFor(() => {
      expect(
        loginScreen.getByText('Invalid mobile number or password.'),
      ).toBeTruthy();
    });

    // Valid login preserves spaces and stores session token; expired restore clears it
    rpcMock.mockResolvedValueOnce({
      data: [
        {
          session_token: 'a'.repeat(64),
          customer_id: 'cust-1',
          full_name: 'Kiran Das',
          paid_months_count: 2,
          pending_months_count: 1,
        },
      ],
      error: null,
    });
    const successLogin = await signInCustomerWithMobile(
      '9844444444',
      ' Secret#123 ',
    );
    expect(successLogin.ok).toBe(true);
    expect(rpcMock).toHaveBeenLastCalledWith('customer_login', {
      p_mobile_number: '9844444444',
      p_password: ' Secret#123 ',
    });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'newspaper_customer_session_token',
      'a'.repeat(64),
    );

    rpcMock.mockResolvedValueOnce({
      data: null,
      error: {
        code: '42501',
        message: 'Session expired. Please sign in again.',
      },
    });
    const restored = await restoreCustomerPortalSession();
    expect(restored).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(
      'newspaper_customer_session_token',
    );

    rpcMock.mockResolvedValueOnce({ data: true, error: null });
    await signOutCustomerPortal('a'.repeat(64));
    expect(rpcMock).toHaveBeenLastCalledWith('customer_logout', {
      p_session_token: 'a'.repeat(64),
    });
  });

  test('Database integrity trigger errors for inactive delivery boys and customer reactivation surface cleanly', async () => {
    const fromMock = supabase.from as jest.Mock;
    const custId = '11111111-1111-4111-8111-111111111111';
    const boyId = '22222222-2222-4222-8222-222222222221';

    expect(
      mapSupabaseError(
        {
          code: 'P0001',
          message: 'Selected delivery boy does not exist or is inactive.',
        },
        'Fallback error',
      ),
    ).toBe('Selected delivery boy does not exist or is inactive.');

    expect(
      mapSupabaseError(
        {
          code: 'P0001',
          message:
            'Assigned delivery boy is inactive or missing. Reassign an active delivery boy before reactivating this customer.',
        },
        'Fallback error',
      ),
    ).toBe(
      'Assigned delivery boy is inactive or missing. Reassign an active delivery boy before reactivating this customer.',
    );

    // Simulate concurrent deactivation between client delivery_boys check and DB upsert
    fromMock.mockImplementation((table: string) => {
      const chain: Record<string, unknown> = {
        select: jest.fn(() => chain),
        eq: jest.fn(() => chain),
        maybeSingle: jest.fn(async () => {
          if (table === 'delivery_boys') {
            return { data: { id: boyId, is_active: true }, error: null };
          }
          if (table === 'customers') {
            return {
              data: null,
              error: {
                code: 'P0001',
                message:
                  'Assigned delivery boy is inactive or missing. Reassign an active delivery boy before reactivating this customer.',
              },
            };
          }
          return { data: null, error: null };
        }),
        upsert: jest.fn(async () => ({
          error: {
            code: 'P0001',
            message: 'Selected delivery boy does not exist or is inactive.',
          },
        })),
        update: jest.fn(() => chain),
      };
      return chain;
    });

    const reassignRes = await reassignCustomerDeliveryBoy(custId, boyId, null);
    expect(reassignRes).toEqual({
      ok: false,
      error: 'Selected delivery boy does not exist or is inactive.',
    });

    const reactivateRes = await updateCustomerStatusInDb(custId, 'active');
    expect(reactivateRes).toEqual({
      ok: false,
      error:
        'Assigned delivery boy is inactive or missing. Reassign an active delivery boy before reactivating this customer.',
    });
  });
});
