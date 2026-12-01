import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { assertIsolatedLocalSupabaseConfig } from '../../scripts/lib/localSupabaseEnv.mjs';

const TEST_URL = process.env.SUPABASE_TEST_URL?.trim() ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY?.trim() ?? '';
const TEST_SERVICE_KEY =
  process.env.SUPABASE_TEST_SERVICE_ROLE_KEY?.trim() ?? '';

if (!TEST_URL || !TEST_ANON_KEY || !TEST_SERVICE_KEY) {
  throw new Error(
    'Missing SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, or SUPABASE_TEST_SERVICE_ROLE_KEY. Run via `npm run test:integration`.',
  );
}

assertIsolatedLocalSupabaseConfig({
  url: TEST_URL,
  anonKey: TEST_ANON_KEY,
});

function isoDateOffsetMonths(baseIso, deltaMonths) {
  const [y, m, d] = baseIso.split('-').map(Number);
  const zb = m - 1 + deltaMonths;
  const ty = y + Math.floor(zb / 12);
  const tm = (((zb % 12) + 12) % 12) + 1;
  const maxDay = new Date(ty, tm, 0).getDate();
  const cd = Math.min(d, maxDay);
  return `${ty}-${String(tm).padStart(2, '0')}-${String(cd).padStart(2, '0')}`;
}

function getTodayIsoUtc() {
  return new Date().toISOString().slice(0, 10);
}

describe('Isolated Supabase rolling billing & RLS integration tests', () => {
  const serviceClient = createClient(TEST_URL, TEST_SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anonClient = createClient(TEST_URL, TEST_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const adminClient = createClient(TEST_URL, TEST_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const nonAdminClient = createClient(TEST_URL, TEST_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const runSuffix = `${Date.now()}`.slice(-6);
  const adminEmail = `itest-admin-${runSuffix}@example.test`;
  const nonAdminEmail = `itest-user-${runSuffix}@example.test`;
  const testPassword = `TestPass!${runSuffix}Aa`;

  let adminAuthUserId = null;
  let adminProfileId = null;
  let nonAdminAuthUserId = null;
  let deliveryBoyId = null;
  let inactiveDeliveryBoyId = null;
  const createdCustomerIds = [];
  let originalBillingAmount = null;

  before(async () => {
    const { data: billingBefore } = await serviceClient
      .from('billing_settings')
      .select('monthly_subscription_amount')
      .eq('singleton_key', true)
      .maybeSingle();
    originalBillingAmount = billingBefore?.monthly_subscription_amount ?? 220;

    // Ensure baseline ₹220 singleton exists in isolated test DB
    await serviceClient.from('billing_settings').upsert(
      {
        singleton_key: true,
        monthly_subscription_amount: 220,
        due_day_of_month: null,
      },
      { onConflict: 'singleton_key' },
    );

    const { data: adminCreated, error: adminUserErr } =
      await serviceClient.auth.admin.createUser({
        email: adminEmail,
        password: testPassword,
        email_confirm: true,
      });
    assert.equal(adminUserErr, null, adminUserErr?.message);
    adminAuthUserId = adminCreated.user.id;

    // Note: admin_profiles has singleton_key UNIQUE; temporarily check or reuse if local DB already has an admin row.
    const { data: existingAdmin } = await serviceClient
      .from('admin_profiles')
      .select('id, auth_user_id')
      .eq('singleton_key', true)
      .maybeSingle();

    if (existingAdmin) {
      // Sign in cannot impersonate arbitrary auth_user_id without creating matching user;
      // fail fast with clear message if local test DB already has a non-test singleton admin.
      throw new Error(
        'Local test database already contains an admin_profiles singleton row. Reset the local test database (`npx supabase db reset`) before running integration tests.',
      );
    }

    const { data: profileRow, error: profileErr } = await serviceClient
      .from('admin_profiles')
      .insert({
        singleton_key: true,
        auth_user_id: adminAuthUserId,
        full_name: 'Integration Test Admin',
        agency_name: 'Test Agency',
        role_label: 'Agency Admin',
        username: `itest_${runSuffix}`,
        phone: `999${runSuffix.padStart(7, '0')}`.slice(0, 10),
      })
      .select('id')
      .single();
    assert.equal(profileErr, null, profileErr?.message);
    adminProfileId = profileRow.id;

    const { data: nonAdminCreated, error: nonAdminErr } =
      await serviceClient.auth.admin.createUser({
        email: nonAdminEmail,
        password: testPassword,
        email_confirm: true,
      });
    assert.equal(nonAdminErr, null, nonAdminErr?.message);
    nonAdminAuthUserId = nonAdminCreated.user.id;

    const { error: adminSignInErr } = await adminClient.auth.signInWithPassword({
      email: adminEmail,
      password: testPassword,
    });
    assert.equal(adminSignInErr, null, adminSignInErr?.message);

    const { error: userSignInErr } =
      await nonAdminClient.auth.signInWithPassword({
        email: nonAdminEmail,
        password: testPassword,
      });
    assert.equal(userSignInErr, null, userSignInErr?.message);

    const { data: activeBoy, error: boyErr } = await serviceClient
      .from('delivery_boys')
      .insert({
        name: `Test Boy ${runSuffix}`,
        phone: `98${runSuffix.padStart(8, '0')}`.slice(0, 10),
        is_active: true,
      })
      .select('id')
      .single();
    assert.equal(boyErr, null, boyErr?.message);
    deliveryBoyId = activeBoy.id;

    const { data: inactiveBoy, error: inactBoyErr } = await serviceClient
      .from('delivery_boys')
      .insert({
        name: `Inactive Boy ${runSuffix}`,
        phone: `97${runSuffix.padStart(8, '0')}`.slice(0, 10),
        is_active: false,
      })
      .select('id')
      .single();
    assert.equal(inactBoyErr, null, inactBoyErr?.message);
    inactiveDeliveryBoyId = inactiveBoy.id;
  });

  after(async () => {
    if (createdCustomerIds.length > 0) {
      await serviceClient
        .from('monthly_payments')
        .delete()
        .in('customer_id', createdCustomerIds);
      await serviceClient
        .from('customer_route_assignments')
        .delete()
        .in('customer_id', createdCustomerIds);
      await serviceClient
        .from('customers')
        .delete()
        .in('id', createdCustomerIds);
    }

    if (deliveryBoyId) {
      await serviceClient.from('delivery_boys').delete().eq('id', deliveryBoyId);
    }
    if (inactiveDeliveryBoyId) {
      await serviceClient
        .from('delivery_boys')
        .delete()
        .eq('id', inactiveDeliveryBoyId);
    }
    if (adminProfileId) {
      await serviceClient
        .from('admin_profiles')
        .delete()
        .eq('id', adminProfileId);
    }
    if (originalBillingAmount !== null) {
      await serviceClient
        .from('billing_settings')
        .update({ monthly_subscription_amount: originalBillingAmount })
        .eq('singleton_key', true);
    }
    if (adminAuthUserId) {
      await serviceClient.auth.admin.deleteUser(adminAuthUserId);
    }
    if (nonAdminAuthUserId) {
      await serviceClient.auth.admin.deleteUser(nonAdminAuthUserId);
    }
  });

  test('1. Admin customer creation + 3. Delivery boy assignment', async () => {
    const startDate = '2026-09-15';
    const mobile = `96${runSuffix.padStart(8, '0')}`.slice(0, 10);

    const { data, error } = await adminClient.rpc('admin_create_customer', {
      p_full_name: 'Integration Customer One',
      p_mobile_number: mobile,
      p_house_number: 'B-10',
      p_street_name: 'Test Lane',
      p_area: 'Green Park',
      p_joining_date: startDate,
      p_subscription_start_date: startDate,
      p_delivery_boy_id: deliveryBoyId,
    });

    assert.equal(error, null, error?.message);
    assert.ok(Array.isArray(data) && data.length === 1);
    createdCustomerIds.push(data[0].id);

    assert.equal(data[0].subscription_start_date, startDate);
    assert.equal(data[0].delivery_boy_id, deliveryBoyId);

    // Inactive delivery boy assignment must be rejected
    const { error: inactiveErr } = await adminClient.rpc(
      'admin_create_customer',
      {
        p_full_name: 'Blocked Customer',
        p_mobile_number: `95${runSuffix.padStart(8, '0')}`.slice(0, 10),
        p_house_number: 'B-11',
        p_street_name: 'Test Lane',
        p_area: 'Green Park',
        p_joining_date: startDate,
        p_subscription_start_date: startDate,
        p_delivery_boy_id: inactiveDeliveryBoyId,
      },
    );
    assert.ok(inactiveErr, 'Expected inactive delivery boy rejection');

    // Cannot deactivate a delivery boy who currently has an active assigned customer
    const { error: deactivateAssignedErr } = await adminClient.rpc(
      'admin_set_delivery_boy_status',
      {
        p_delivery_boy_id: deliveryBoyId,
        p_is_active: false,
      },
    );
    assert.ok(
      deactivateAssignedErr,
      'Expected deactivation of assigned delivery boy to fail',
    );
  });

  test('2. Customer update + start-date change materializes pending dues & blocks backdating', async () => {
    const customerId = createdCustomerIds[0];
    assert.ok(customerId);

    const today = getTodayIsoUtc();
    const { error: moveForwardErr } = await adminClient.rpc(
      'admin_update_customer',
      {
        p_customer_id: customerId,
        p_full_name: 'Integration Customer One',
        p_mobile_number: `96${runSuffix.padStart(8, '0')}`.slice(0, 10),
        p_house_number: 'B-10',
        p_street_name: 'Test Lane',
        p_area: 'Green Park',
        p_joining_date: '2026-09-15',
        p_subscription_start_date: today,
        p_delivery_boy_id: deliveryBoyId,
      },
    );
    assert.equal(moveForwardErr, null, moveForwardErr?.message);

    const { data: pendingRows, error: pendingReadErr } = await adminClient
      .from('monthly_payments')
      .select('period_start_date, period_end_date, due_date, status, amount')
      .eq('customer_id', customerId)
      .order('period_start_date', { ascending: true });

    assert.equal(pendingReadErr, null, pendingReadErr?.message);
    assert.ok(
      pendingRows && pendingRows.length >= 2,
      'Completed unpaid periods from 2026-09-15 must be materialized as pending',
    );
    assert.equal(pendingRows[0].period_start_date, '2026-09-15');
    assert.equal(pendingRows[0].period_end_date, '2026-10-15');
    assert.equal(pendingRows[0].status, 'pending');
    assert.equal(Number(pendingRows[0].amount), 220);

    // Attempt to backdate before latest completed period end must fail
    const { error: backdateErr } = await adminClient.rpc(
      'admin_update_customer',
      {
        p_customer_id: customerId,
        p_full_name: 'Integration Customer One',
        p_mobile_number: `96${runSuffix.padStart(8, '0')}`.slice(0, 10),
        p_house_number: 'B-10',
        p_street_name: 'Test Lane',
        p_area: 'Green Park',
        p_joining_date: '2026-09-15',
        p_subscription_start_date: '2026-10-01',
        p_delivery_boy_id: deliveryBoyId,
      },
    );
    assert.ok(backdateErr, 'Expected backdating rejection');
  });

  test('4. Jan 31 rolling period creation + 5. Record payment + 7. Duplicate rejection', async () => {
    const mobile = `94${runSuffix.padStart(8, '0')}`.slice(0, 10);
    const { data: janCustomer, error: createErr } = await adminClient.rpc(
      'admin_create_customer',
      {
        p_full_name: 'Jan 31 Subscriber',
        p_mobile_number: mobile,
        p_house_number: 'C-31',
        p_street_name: 'Anchor Street',
        p_area: 'Lakeview',
        p_joining_date: '2026-01-31',
        p_subscription_start_date: '2026-01-31',
        p_delivery_boy_id: deliveryBoyId,
      },
    );
    assert.equal(createErr, null, createErr?.message);
    const janCustId = janCustomer[0].id;
    createdCustomerIds.push(janCustId);

    // Period 1: 2026-01-31 -> 2026-02-28 (UPI)
    const { data: pay1, error: pay1Err } = await adminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: janCustId,
        p_period_start_date: '2026-01-31',
        p_period_end_date: '2026-02-28',
        p_due_date: '2026-02-28',
        p_method: 'upi',
        p_payment_date: '2026-03-01',
      },
    );
    assert.equal(pay1Err, null, pay1Err?.message);
    assert.equal(Number(pay1[0].amount), 220);
    assert.equal(pay1[0].status, 'paid');

    // Period 2: 2026-02-28 -> 2026-03-31 (Cash, returns to 31st!)
    const { data: pay2, error: pay2Err } = await adminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: janCustId,
        p_period_start_date: '2026-02-28',
        p_period_end_date: '2026-03-31',
        p_due_date: '2026-03-31',
        p_method: 'cash',
        p_payment_date: '2026-04-01',
      },
    );
    assert.equal(pay2Err, null, pay2Err?.message);
    assert.equal(Number(pay2[0].amount), 220);

    // Duplicate payment for Period 1 must be rejected
    const { error: dupErr } = await adminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: janCustId,
        p_period_start_date: '2026-01-31',
        p_period_end_date: '2026-02-28',
        p_due_date: '2026-02-28',
        p_method: 'cash',
        p_payment_date: '2026-03-05',
      },
    );
    assert.ok(dupErr, 'Expected duplicate payment rejection');
  });

  test('6. Pending-to-paid transition & payment/due date validation', async () => {
    const customerId = createdCustomerIds[0];
    assert.ok(customerId);

    // Reject mismatched due date on existing pending record
    const { error: badDueErr } = await adminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: customerId,
        p_period_start_date: '2026-09-15',
        p_period_end_date: '2026-10-15',
        p_due_date: '2026-10-16',
        p_method: 'cash',
        p_payment_date: '2026-10-20',
      },
    );
    assert.ok(badDueErr, 'Expected due date mismatch rejection');

    // Reject payment date before period_end_date
    const { error: earlyPayErr } = await adminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: customerId,
        p_period_start_date: '2026-09-15',
        p_period_end_date: '2026-10-15',
        p_due_date: '2026-10-15',
        p_method: 'cash',
        p_payment_date: '2026-10-14',
      },
    );
    assert.ok(earlyPayErr, 'Expected early payment date rejection');

    // Reject future payment date
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const { error: futurePayErr } = await adminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: customerId,
        p_period_start_date: '2026-09-15',
        p_period_end_date: '2026-10-15',
        p_due_date: '2026-10-15',
        p_method: 'cash',
        p_payment_date: tomorrow,
      },
    );
    assert.ok(futurePayErr, 'Expected future payment date rejection');

    // Reject incomplete period (future end date)
    const today = getTodayIsoUtc();
    const futureEnd = isoDateOffsetMonths(today, 1);
    const { error: incompleteErr } = await adminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: customerId,
        p_period_start_date: today,
        p_period_end_date: futureEnd,
        p_due_date: futureEnd,
        p_method: 'cash',
        p_payment_date: today,
      },
    );
    assert.ok(incompleteErr, 'Expected incomplete period rejection');

    // Settle valid materialized pending period
    const { data: settled, error: settleErr } = await adminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: customerId,
        p_period_start_date: '2026-09-15',
        p_period_end_date: '2026-10-15',
        p_due_date: '2026-10-15',
        p_method: 'cash',
        p_payment_date: '2026-10-18',
      },
    );
    assert.equal(settleErr, null, settleErr?.message);
    assert.equal(settled[0].status, 'paid');
    assert.equal(Number(settled[0].amount), 220);
  });

  test('8. Amount snapshot immutability & trigger enforcement', async () => {
    const customerId = createdCustomerIds[0];
    assert.ok(customerId);

    const { error: rateErr } = await adminClient
      .from('billing_settings')
      .update({ monthly_subscription_amount: 260 })
      .eq('singleton_key', true);
    assert.equal(rateErr, null, rateErr?.message);

    const protectedColumns = [
      'id',
      'customer_id',
      'billing_year',
      'billing_month',
      'billing_key',
      'period_type',
      'period_start_date',
      'period_end_date',
      'due_date',
      'amount',
      'status',
      'method',
      'payment_date',
      'recorded_by_admin_id',
    ].join(', ');

    const { data: beforeRow, error: readErr } = await adminClient
      .from('monthly_payments')
      .select(protectedColumns)
      .eq('customer_id', customerId)
      .eq('period_start_date', '2026-09-15')
      .single();
    assert.equal(readErr, null, readErr?.message);
    assert.equal(beforeRow.status, 'paid');
    assert.equal(Number(beforeRow.amount), 220);

    // 1. Authenticated Admin UPDATE on a paid row is filtered out by RLS USING (status = 'pending'):
    //    PostgreSQL affects 0 rows (error: null, returned data: []) and leaves the row untouched.
    const { data: mutatedRows, error: mutatePaidErr } = await adminClient
      .from('monthly_payments')
      .update({ amount: 100, method: 'upi', payment_date: '2026-11-25' })
      .eq('id', beforeRow.id)
      .select('id, amount, status');
    assert.equal(mutatePaidErr, null, mutatePaidErr?.message);
    assert.deepEqual(
      mutatedRows,
      [],
      'RLS must prevent updating any paid payment row (0 rows affected)',
    );

    const { data: afterRow, error: afterReadErr } = await adminClient
      .from('monthly_payments')
      .select(protectedColumns)
      .eq('id', beforeRow.id)
      .single();
    assert.equal(afterReadErr, null, afterReadErr?.message);
    assert.deepEqual(
      afterRow,
      beforeRow,
      'All protected payment fields must remain completely unchanged',
    );

    // 2. Directly reaching BEFORE UPDATE trigger on a paid row (bypassing RLS) must throw
    const { error: triggerPaidErr } = await serviceClient
      .from('monthly_payments')
      .update({ amount: 100 })
      .eq('id', beforeRow.id);
    assert.ok(
      triggerPaidErr,
      'Expected immutability trigger to reject paid record update',
    );
    assert.match(
      triggerPaidErr.message,
      /immutable and cannot be modified/i,
    );

    // 3. Authenticated Admin UPDATE on a pending row tampering amount must reach the trigger and throw
    const { error: triggerPendingErr } = await adminClient
      .from('monthly_payments')
      .update({
        amount: 100,
        status: 'paid',
        method: 'cash',
        payment_date: '2026-11-20',
      })
      .eq('customer_id', customerId)
      .eq('period_start_date', '2026-10-15')
      .eq('status', 'pending');
    assert.ok(
      triggerPendingErr,
      'Expected immutability trigger to reject amount tamper on pending row',
    );
    assert.match(
      triggerPendingErr.message,
      /cannot be changed on existing records/i,
    );
  });

  test('9. Unauthorized anon & non-admin user access rejection', async () => {
    const { data: anonCust, error: anonErr } = await anonClient
      .from('customers')
      .select('id');
    assert.ok(anonErr || (anonCust && anonCust.length === 0));

    const { data: anonBoys, error: anonBoysErr } = await anonClient
      .from('delivery_boys')
      .select('id');
    assert.ok(anonBoysErr || (anonBoys && anonBoys.length === 0));

    const { data: anonBilling, error: anonBillingErr } = await anonClient
      .from('billing_settings')
      .select('monthly_subscription_amount');
    assert.ok(anonBillingErr || (anonBilling && anonBilling.length === 0));

    const { error: anonRpcErr } = await anonClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: createdCustomerIds[0],
        p_period_start_date: '2026-10-15',
        p_period_end_date: '2026-11-15',
        p_due_date: '2026-11-15',
        p_method: 'cash',
        p_payment_date: '2026-11-20',
      },
    );
    assert.ok(anonRpcErr, 'Expected anon payment RPC call rejection');

    const { error: anonCreateErr } = await anonClient.rpc(
      'admin_create_customer',
      {
        p_full_name: 'Anon Rejected',
        p_mobile_number: `93${runSuffix.padStart(8, '0')}`.slice(0, 10),
        p_house_number: 'X-1',
        p_street_name: 'Anon St',
        p_area: 'Anon Area',
        p_joining_date: '2026-12-01',
        p_subscription_start_date: '2026-12-01',
        p_delivery_boy_id: deliveryBoyId,
      },
    );
    assert.ok(anonCreateErr, 'Expected anon create customer RPC rejection');

    const { data: nonAdminRows, error: nonAdminReadErr } = await nonAdminClient
      .from('monthly_payments')
      .select('id');
    assert.ok(
      nonAdminReadErr || (nonAdminRows && nonAdminRows.length === 0),
      'Non-admin must not read monthly_payments',
    );

    const { data: nonAdminCustRows, error: nonAdminCustErr } =
      await nonAdminClient.from('customers').select('id');
    assert.ok(
      nonAdminCustErr || (nonAdminCustRows && nonAdminCustRows.length === 0),
      'Non-admin must not read customers',
    );

    const { error: nonAdminRpcErr } = await nonAdminClient.rpc(
      'admin_record_rolling_payment',
      {
        p_customer_id: createdCustomerIds[0],
        p_period_start_date: '2026-10-15',
        p_period_end_date: '2026-11-15',
        p_due_date: '2026-11-15',
        p_method: 'cash',
        p_payment_date: '2026-11-20',
      },
    );
    assert.ok(nonAdminRpcErr, 'Expected non-admin payment RPC rejection');

    const { error: nonAdminUpdateErr } = await nonAdminClient.rpc(
      'admin_update_customer',
      {
        p_customer_id: createdCustomerIds[0],
        p_full_name: 'Tamper Name',
        p_mobile_number: `96${runSuffix.padStart(8, '0')}`.slice(0, 10),
        p_house_number: 'B-10',
        p_street_name: 'Test Lane',
        p_area: 'Green Park',
        p_joining_date: '2026-09-15',
        p_subscription_start_date: '2026-09-15',
        p_delivery_boy_id: deliveryBoyId,
      },
    );
    assert.ok(nonAdminUpdateErr, 'Expected non-admin update customer RPC rejection');

    const { error: nonAdminBoyRpcErr } = await nonAdminClient.rpc(
      'admin_set_delivery_boy_status',
      {
        p_delivery_boy_id: inactiveDeliveryBoyId,
        p_is_active: true,
      },
    );
    assert.ok(nonAdminBoyRpcErr, 'Expected non-admin delivery boy RPC rejection');
  });

  test('10. DELETE permissions remain restricted for authenticated Admin', async () => {
    const { error: delPaymentErr } = await adminClient
      .from('monthly_payments')
      .delete()
      .eq('customer_id', createdCustomerIds[0]);
    assert.ok(delPaymentErr, 'Expected DELETE on monthly_payments to fail');

    const { error: delSettingsErr } = await adminClient
      .from('billing_settings')
      .delete()
      .eq('singleton_key', true);
    assert.ok(delSettingsErr, 'Expected DELETE on billing_settings to fail');

    const { error: delBoyErr } = await adminClient
      .from('delivery_boys')
      .delete()
      .eq('id', deliveryBoyId);
    assert.ok(delBoyErr, 'Expected DELETE on delivery_boys to fail');
  });
});
