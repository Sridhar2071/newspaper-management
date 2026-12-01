import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { assertIsolatedLocalSupabaseConfig } from '../../scripts/lib/localSupabaseEnv.mjs';

/**
 * Database-level integration tests for migration 202612010004_integrity_and_session_hardening.sql.
 *
 * Requires an isolated local Supabase test instance with schema.sql and migrations
 * 202611270001 through 202612010004 applied, plus SUPABASE_TEST_URL,
 * SUPABASE_TEST_ANON_KEY, and SUPABASE_TEST_SERVICE_ROLE_KEY set.
 */

const TEST_URL = process.env.SUPABASE_TEST_URL?.trim() ?? '';
const TEST_ANON_KEY = process.env.SUPABASE_TEST_ANON_KEY?.trim() ?? '';
const TEST_SERVICE_KEY =
  process.env.SUPABASE_TEST_SERVICE_ROLE_KEY?.trim() ?? '';

if (!TEST_URL || !TEST_ANON_KEY || !TEST_SERVICE_KEY) {
  throw new Error(
    'Missing SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, or SUPABASE_TEST_SERVICE_ROLE_KEY.',
  );
}

assertIsolatedLocalSupabaseConfig({
  url: TEST_URL,
  anonKey: TEST_ANON_KEY,
});

describe('Migration 004 DB integrity triggers, session invalidation & concurrency', () => {
  const serviceClient = createClient(TEST_URL, TEST_SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const anonClient = createClient(TEST_URL, TEST_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const adminClient = createClient(TEST_URL, TEST_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const runSuffix = `${Date.now()}`.slice(-6);
  const adminEmail = `itest-004-admin-${runSuffix}@example.test`;
  const testPassword = `TestPass!${runSuffix}Aa`;
  const customerPortalPassword = `CustPass!${runSuffix}`;

  let adminAuthUserId = null;
  let activeBoyId = null;
  let secondaryBoyId = null;
  let inactiveBoyId = null;
  let customerId = null;

  before(async () => {
    const { data: existingAdmin } = await serviceClient
      .from('admin_profiles')
      .select('id')
      .eq('singleton_key', true)
      .maybeSingle();

    if (existingAdmin) {
      throw new Error(
        'Local test database already contains an admin_profiles singleton row. Reset isolated local DB before running this suite.',
      );
    }

    const { data: createdAuth, error: authErr } =
      await serviceClient.auth.admin.createUser({
        email: adminEmail,
        password: testPassword,
        email_confirm: true,
      });
    assert.equal(authErr, null, authErr?.message);
    adminAuthUserId = createdAuth.user.id;

    const { error: profileErr } = await serviceClient
      .from('admin_profiles')
      .insert({
        singleton_key: true,
        auth_user_id: adminAuthUserId,
        full_name: 'Trigger Test Admin',
        agency_name: 'Test Agency',
        role_label: 'Owner',
        username: `t004_${runSuffix}`,
        phone: `91${runSuffix.padStart(8, '0')}`.slice(0, 10),
      });
    assert.equal(profileErr, null, profileErr?.message);

    const { error: signInErr } = await adminClient.auth.signInWithPassword({
      email: adminEmail,
      password: testPassword,
    });
    assert.equal(signInErr, null, signInErr?.message);

    const { data: boys, error: boysErr } = await adminClient
      .from('delivery_boys')
      .insert([
        {
          name: 'Active Boy A',
          phone: `92${runSuffix.padStart(8, '0')}`.slice(0, 10),
          is_active: true,
        },
        {
          name: 'Active Boy B',
          phone: `93${runSuffix.padStart(8, '0')}`.slice(0, 10),
          is_active: true,
        },
        {
          name: 'Inactive Boy C',
          phone: `94${runSuffix.padStart(8, '0')}`.slice(0, 10),
          is_active: false,
        },
      ])
      .select('id, name');
    assert.equal(boysErr, null, boysErr?.message);
    activeBoyId = boys[0].id;
    secondaryBoyId = boys[1].id;
    inactiveBoyId = boys[2].id;

    const { data: custRows, error: custErr } = await adminClient.rpc(
      'admin_create_customer',
      {
        p_full_name: 'Trigger Test Subscriber',
        p_mobile_number: `95${runSuffix.padStart(8, '0')}`.slice(0, 10),
        p_house_number: '12-A',
        p_street_name: 'Main Road',
        p_area: 'Sector 1',
        p_joining_date: '2026-12-01',
        p_subscription_start_date: '2026-12-01',
        p_delivery_boy_id: activeBoyId,
      },
    );
    assert.equal(custErr, null, custErr?.message);
    customerId = custRows[0].id;
  });

  after(async () => {
    if (customerId) {
      await serviceClient
        .from('customer_accounts')
        .delete()
        .eq('customer_id', customerId);
      await serviceClient
        .from('customer_route_assignments')
        .delete()
        .eq('customer_id', customerId);
      await serviceClient.from('customers').delete().eq('id', customerId);
    }
    for (const id of [activeBoyId, secondaryBoyId, inactiveBoyId]) {
      if (id) {
        await serviceClient.from('delivery_boys').delete().eq('id', id);
      }
    }
    if (adminAuthUserId) {
      await serviceClient
        .from('admin_profiles')
        .delete()
        .eq('auth_user_id', adminAuthUserId);
      await serviceClient.auth.admin.deleteUser(adminAuthUserId);
    }
  });

  test('1. Blocks assigning or upserting customer_route_assignments to an inactive delivery boy', async () => {
    const { error } = await adminClient
      .from('customer_route_assignments')
      .upsert(
        {
          customer_id: customerId,
          delivery_boy_id: inactiveBoyId,
          delivery_route_id: null,
        },
        { onConflict: 'customer_id' },
      );

    assert.ok(error, 'Expected inactive delivery boy assignment to fail');
    assert.equal(
      error.message,
      'Selected delivery boy does not exist or is inactive.',
    );
  });

  test('2. Blocks direct table deactivation of delivery_boys with active customers', async () => {
    const { error } = await adminClient
      .from('delivery_boys')
      .update({ is_active: false })
      .eq('id', activeBoyId);

    assert.ok(error, 'Expected direct deactivation with active customer to fail');
    assert.match(error.message, /Cannot deactivate delivery boy while/i);
  });

  test('3. Invalidates customer session on deactivation and blocks reactivation without an active boy', async () => {
    const { error: credErr } = await adminClient.rpc(
      'admin_set_customer_credentials',
      {
        p_customer_id: customerId,
        p_password: customerPortalPassword,
        p_is_enabled: true,
      },
    );
    assert.equal(credErr, null, credErr?.message);

    const mobile = `95${runSuffix.padStart(8, '0')}`.slice(0, 10);
    const { data: loginRows, error: loginErr } = await anonClient.rpc(
      'customer_login',
      {
        p_mobile_number: mobile,
        p_password: customerPortalPassword,
      },
    );
    assert.equal(loginErr, null, loginErr?.message);
    const oldToken = loginRows[0].session_token;
    assert.ok(oldToken);

    // Deactivate customer -> must clear session_token_hash / session_expires_at
    const { error: deactivateCustErr } = await adminClient
      .from('customers')
      .update({ status: 'inactive' })
      .eq('id', customerId);
    assert.equal(deactivateCustErr, null, deactivateCustErr?.message);

    const { data: acctAfterDeactivate } = await serviceClient
      .from('customer_accounts')
      .select('session_token_hash, session_expires_at')
      .eq('customer_id', customerId)
      .single();
    assert.equal(acctAfterDeactivate.session_token_hash, null);
    assert.equal(acctAfterDeactivate.session_expires_at, null);

    // Move customer to Boy B, deactivate Boy A, then deactivate Boy B while customer is inactive
    const { error: moveErr } = await adminClient
      .from('customer_route_assignments')
      .upsert(
        {
          customer_id: customerId,
          delivery_boy_id: secondaryBoyId,
          delivery_route_id: null,
        },
        { onConflict: 'customer_id' },
      );
    assert.equal(moveErr, null, moveErr?.message);

    const { error: deactivateBoyBErr } = await adminClient.rpc(
      'admin_set_delivery_boy_status',
      {
        p_delivery_boy_id: secondaryBoyId,
        p_is_active: false,
      },
    );
    assert.equal(deactivateBoyBErr, null, deactivateBoyBErr?.message);

    // Reactivating customer while assigned boy is inactive must fail
    const { error: reactivateBlockedErr } = await adminClient
      .from('customers')
      .update({ status: 'active' })
      .eq('id', customerId);
    assert.ok(reactivateBlockedErr);
    assert.equal(
      reactivateBlockedErr.message,
      'Assigned delivery boy is inactive or missing. Reassign an active delivery boy before reactivating this customer.',
    );

    // Reassign to active Boy A, reactivate customer -> old token must stay rejected
    const { error: moveBackErr } = await adminClient
      .from('customer_route_assignments')
      .upsert(
        {
          customer_id: customerId,
          delivery_boy_id: activeBoyId,
          delivery_route_id: null,
        },
        { onConflict: 'customer_id' },
      );
    assert.equal(moveBackErr, null, moveBackErr?.message);

    const { error: reactivateOkErr } = await adminClient
      .from('customers')
      .update({ status: 'active' })
      .eq('id', customerId);
    assert.equal(reactivateOkErr, null, reactivateOkErr?.message);

    const { error: oldTokenErr } = await anonClient.rpc(
      'customer_get_dashboard',
      { p_session_token: oldToken },
    );
    assert.ok(oldTokenErr, 'Old session token must never work after reactivation');
  });

  test('4. Concurrent assignment / reactivation vs delivery boy deactivation preserves invariant', async () => {
    // Re-enable Boy B with 0 active customers and make customer inactive on Boy B
    const { error: enableBoyBErr } = await adminClient.rpc(
      'admin_set_delivery_boy_status',
      { p_delivery_boy_id: secondaryBoyId, p_is_active: true },
    );
    assert.equal(enableBoyBErr, null, enableBoyBErr?.message);

    const { error: deactivateCustErr } = await adminClient
      .from('customers')
      .update({ status: 'inactive' })
      .eq('id', customerId);
    assert.equal(deactivateCustErr, null, deactivateCustErr?.message);

    const { error: assignBoyBErr } = await adminClient
      .from('customer_route_assignments')
      .upsert(
        {
          customer_id: customerId,
          delivery_boy_id: secondaryBoyId,
          delivery_route_id: null,
        },
        { onConflict: 'customer_id' },
      );
    assert.equal(assignBoyBErr, null, assignBoyBErr?.message);

    // Race reactivating customer vs deactivating Boy B in parallel HTTP transactions
    const [reactivateRes, deactivateBoyRes] = await Promise.all([
      adminClient
        .from('customers')
        .update({ status: 'active' })
        .eq('id', customerId),
      adminClient.rpc('admin_set_delivery_boy_status', {
        p_delivery_boy_id: secondaryBoyId,
        p_is_active: false,
      }),
    ]);

    const { data: custRow } = await serviceClient
      .from('customers')
      .select('status')
      .eq('id', customerId)
      .single();
    const { data: boyRow } = await serviceClient
      .from('delivery_boys')
      .select('is_active')
      .eq('id', secondaryBoyId)
      .single();

    // At most one can succeed; never allow active customer + inactive boy
    assert.ok(
      !(custRow.status === 'active' && boyRow.is_active === false),
      'Invariant violated: active customer cannot remain assigned to inactive delivery boy',
    );
    assert.ok(
      Boolean(reactivateRes.error) || Boolean(deactivateBoyRes.error),
      'One side of the race must fail when invariant would be broken',
    );
  });
});
