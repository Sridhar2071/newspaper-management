/// <reference types="jest" />

import { recordRollingPaymentInDb } from '@/services/paymentService';
import { supabase } from '@/services/supabaseClient';
import { validateCustomerForm } from '@/utils/customerValidation';
import { validateGlobalBillingAmount } from '@/utils/paymentUtils';

const CUSTOMER_UUID = '11111111-1111-4111-8111-111111111111';
const PAYMENT_UUID = '55555555-5555-4555-8555-555555555555';

describe('Payment validation & rolling payment recording rules', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2027-03-01T10:00:00.000Z'));
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('Accepts valid Cash payment for a completed period without client amount override', async () => {
    const rpcMock = supabase.rpc as jest.Mock;
    rpcMock.mockResolvedValueOnce({
      data: [
        {
          id: PAYMENT_UUID,
          customer_id: CUSTOMER_UUID,
          billing_year: 2027,
          billing_month: 1,
          billing_key: '2027-01',
          period_type: 'rolling',
          period_start_date: '2026-12-15',
          period_end_date: '2027-01-15',
          due_date: '2027-01-15',
          amount: '220.00',
          status: 'paid',
          method: 'cash',
          payment_date: '2027-01-20',
          created_at: '2027-01-20T10:00:00.000Z',
        },
      ],
      error: null,
    });

    const result = await recordRollingPaymentInDb({
      customerId: CUSTOMER_UUID,
      periodStartDate: '2026-12-15',
      periodEndDate: '2027-01-15',
      dueDate: '2027-01-15',
      method: 'cash',
      paymentDate: '2027-01-20',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.method).toBe('cash');
      expect(result.data.amount).toBe(220);
      expect(result.data.status).toBe('paid');
    }
    expect(rpcMock).toHaveBeenCalledWith('admin_record_rolling_payment', {
      p_customer_id: CUSTOMER_UUID,
      p_period_start_date: '2026-12-15',
      p_period_end_date: '2027-01-15',
      p_due_date: '2027-01-15',
      p_method: 'cash',
      p_payment_date: '2027-01-20',
    });
    const rpcPayload = rpcMock.mock.calls[0][1] as Record<string, unknown>;
    expect(rpcPayload).not.toHaveProperty('amount');
    expect(rpcPayload).not.toHaveProperty('p_amount');
  });

  test('Accepts valid UPI payment for a completed period', async () => {
    const rpcMock = supabase.rpc as jest.Mock;
    rpcMock.mockResolvedValueOnce({
      data: [
        {
          id: PAYMENT_UUID,
          customer_id: CUSTOMER_UUID,
          billing_year: 2027,
          billing_month: 2,
          billing_key: '2027-02',
          period_type: 'rolling',
          period_start_date: '2027-01-15',
          period_end_date: '2027-02-15',
          due_date: '2027-02-15',
          amount: 220,
          status: 'paid',
          method: 'upi',
          payment_date: '2027-02-18',
          created_at: '2027-02-18T11:00:00.000Z',
        },
      ],
      error: null,
    });

    const result = await recordRollingPaymentInDb({
      customerId: CUSTOMER_UUID,
      periodStartDate: '2027-01-15',
      periodEndDate: '2027-02-15',
      dueDate: '2027-02-15',
      method: 'upi',
      paymentDate: '2027-02-18',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.method).toBe('upi');
      expect(result.data.amount).toBe(220);
    }
  });

  test('Rejects duplicate payment cleanly', async () => {
    const rpcMock = supabase.rpc as jest.Mock;
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: {
        code: '23505',
        message: 'Payment is already recorded for this billing period.',
      },
    });

    const result = await recordRollingPaymentInDb({
      customerId: CUSTOMER_UUID,
      periodStartDate: '2026-12-15',
      periodEndDate: '2027-01-15',
      dueDate: '2027-01-15',
      method: 'cash',
      paymentDate: '2027-01-20',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe(
        'Payment is already recorded for this billing period.',
      );
    }
  });

  test('Rejects future payment date before calling RPC', async () => {
    const rpcMock = supabase.rpc as jest.Mock;

    const result = await recordRollingPaymentInDb({
      customerId: CUSTOMER_UUID,
      periodStartDate: '2027-01-15',
      periodEndDate: '2027-02-15',
      dueDate: '2027-02-15',
      method: 'cash',
      paymentDate: '2027-03-02',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('cannot be in the future');
    }
    expect(rpcMock).not.toHaveBeenCalled();
  });

  test('Rejects payment date earlier than period end date before calling RPC', async () => {
    const rpcMock = supabase.rpc as jest.Mock;

    const result = await recordRollingPaymentInDb({
      customerId: CUSTOMER_UUID,
      periodStartDate: '2026-12-15',
      periodEndDate: '2027-01-15',
      dueDate: '2027-01-15',
      method: 'upi',
      paymentDate: '2027-01-14',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain(
        'cannot be earlier than the completed period end date',
      );
    }
    expect(rpcMock).not.toHaveBeenCalled();
  });

  test('Rejects paying an incomplete period both client-side and when returned by RPC', async () => {
    const rpcMock = supabase.rpc as jest.Mock;

    // 1. Client validation rejects before RPC when periodEndDate ('2027-03-15') > today ('2027-03-01')
    const clientRejected = await recordRollingPaymentInDb({
      customerId: CUSTOMER_UUID,
      periodStartDate: '2027-02-15',
      periodEndDate: '2027-03-15',
      dueDate: '2027-03-15',
      method: 'cash',
      paymentDate: '2027-03-01',
    });

    expect(clientRejected.ok).toBe(false);
    if (!clientRejected.ok) {
      expect(clientRejected.error).toContain(
        'cannot be earlier than the completed period end date',
      );
    }
    expect(rpcMock).not.toHaveBeenCalled();

    // 2. Server RPC rejection maps cleanly if triggered via clock skew or direct call
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: {
        code: 'P0001',
        message:
          'Cannot record payment before the full subscription period is completed.',
      },
    });

    const serverRejected = await recordRollingPaymentInDb({
      customerId: CUSTOMER_UUID,
      periodStartDate: '2027-01-31',
      periodEndDate: '2027-02-28',
      dueDate: '2027-02-28',
      method: 'cash',
      paymentDate: '2027-03-01',
    });

    expect(serverRejected.ok).toBe(false);
    if (!serverRejected.ok) {
      expect(serverRejected.error).toContain(
        'Cannot record payment before the full subscription period is completed',
      );
    }
  });

  test('Rejects zero, negative, or partial/invalid global subscription rates', () => {
    expect(validateGlobalBillingAmount('')).toEqual({
      ok: false,
      errors: { amount: 'Enter a valid monthly subscription amount.' },
    });
    expect(validateGlobalBillingAmount('0')).toEqual({
      ok: false,
      errors: { amount: 'Monthly subscription amount must be greater than 0.' },
    });
    expect(validateGlobalBillingAmount('-50')).toEqual({
      ok: false,
      errors: { amount: 'Monthly subscription amount must be greater than 0.' },
    });
    expect(validateGlobalBillingAmount('220')).toEqual({
      ok: true,
      settings: { monthlySubscriptionAmount: 220 },
    });
  });

  test('Validates customer subscription start date format', () => {
    const errors = validateCustomerForm({
      fullName: 'Meera Kulkarni',
      mobileNumber: '9820445566',
      houseNumber: '404',
      streetName: 'Station Road',
      area: 'Civil Lines',
      joiningDate: '2026-12-15',
      subscriptionStartDate: '2026-02-30',
      deliveryBoyId: CUSTOMER_UUID,
    });

    expect(errors.subscriptionStartDate).toBe(
      'Use valid YYYY-MM-DD date format (e.g. 2026-12-15).',
    );
  });
});
