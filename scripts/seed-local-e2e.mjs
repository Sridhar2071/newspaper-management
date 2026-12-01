import { createClient } from '@supabase/supabase-js';
import {
  assertIsolatedLocalSupabaseConfig,
  isDockerDaemonRunning,
  readLocalSupabaseStatusEnv,
  SYNTHETIC_E2E_DEFAULTS,
} from './lib/localSupabaseEnv.mjs';

if (!isDockerDaemonRunning()) {
  console.error(
    '\nDocker Desktop is not running. Start Docker Desktop, run `npm run db:test:init`, then run `npm run db:e2e:seed`.\n',
  );
  process.exit(1);
}

const statusEnv = readLocalSupabaseStatusEnv('.supabase-test-workdir');
if (!statusEnv) {
  console.error(
    '\nIsolated local Supabase stack is not running. Run `npm run db:test:init` first.\n',
  );
  process.exit(1);
}

assertIsolatedLocalSupabaseConfig({
  url: statusEnv.API_URL,
  anonKey: statusEnv.ANON_KEY,
  dbUrl: statusEnv.DB_URL,
});

const adminEmail =
  process.env.TEST_ADMIN_EMAIL?.trim() || SYNTHETIC_E2E_DEFAULTS.adminEmail;
const adminPassword =
  process.env.TEST_ADMIN_PASSWORD?.trim() ||
  SYNTHETIC_E2E_DEFAULTS.adminPassword;

const serviceClient = createClient(
  statusEnv.API_URL,
  statusEnv.SERVICE_ROLE_KEY,
  {
    auth: { autoRefreshToken: false, persistSession: false },
  },
);

async function findAuthUserByEmail(email) {
  let page = 1;
  while (true) {
    const { data, error } = await serviceClient.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (error) {
      throw new Error(`Failed listing local auth users: ${error.message}`);
    }
    const found = data.users.find(
      (u) => (u.email ?? '').toLowerCase() === email.toLowerCase(),
    );
    if (found) {
      return found;
    }
    if (!data.users || data.users.length < 100) {
      return null;
    }
    page += 1;
  }
}

async function seed() {
  // 1. Ensure billing_settings singleton exists at ₹220 (idempotent)
  const { error: billingErr } = await serviceClient
    .from('billing_settings')
    .upsert(
      {
        singleton_key: true,
        monthly_subscription_amount: 220,
        due_day_of_month: null,
      },
      { onConflict: 'singleton_key', ignoreDuplicates: true },
    );
  if (billingErr) {
    throw new Error(`Failed ensuring billing_settings: ${billingErr.message}`);
  }

  // 2. Ensure synthetic Admin auth user exists and has expected password
  let authUser = await findAuthUserByEmail(adminEmail);
  if (!authUser) {
    const { data: created, error: createErr } =
      await serviceClient.auth.admin.createUser({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true,
      });
    if (createErr) {
      throw new Error(`Failed creating test Admin auth user: ${createErr.message}`);
    }
    authUser = created.user;
    console.log(`Created local synthetic Admin auth user: ${adminEmail}`);
  } else {
    const { error: updateErr } = await serviceClient.auth.admin.updateUserById(
      authUser.id,
      {
        password: adminPassword,
        email_confirm: true,
      },
    );
    if (updateErr) {
      throw new Error(`Failed updating test Admin password: ${updateErr.message}`);
    }
    console.log(`Reused existing local synthetic Admin auth user: ${adminEmail}`);
  }

  // 3. Ensure singleton admin_profiles row links cleanly to synthetic Admin auth user
  const { data: existingProfile, error: profileReadErr } = await serviceClient
    .from('admin_profiles')
    .select('id, auth_user_id, username')
    .eq('singleton_key', true)
    .maybeSingle();
  if (profileReadErr) {
    throw new Error(`Failed reading admin_profiles: ${profileReadErr.message}`);
  }

  if (!existingProfile) {
    const { error: insertProfileErr } = await serviceClient
      .from('admin_profiles')
      .insert({
        singleton_key: true,
        auth_user_id: authUser.id,
        full_name: SYNTHETIC_E2E_DEFAULTS.adminFullName,
        agency_name: SYNTHETIC_E2E_DEFAULTS.adminAgencyName,
        role_label: SYNTHETIC_E2E_DEFAULTS.adminRoleLabel,
        username: SYNTHETIC_E2E_DEFAULTS.adminUsername,
        phone: SYNTHETIC_E2E_DEFAULTS.adminPhone,
      });
    if (insertProfileErr) {
      throw new Error(
        `Failed inserting admin_profiles row: ${insertProfileErr.message}`,
      );
    }
    console.log(`Created local admin_profiles row (${SYNTHETIC_E2E_DEFAULTS.adminUsername}).`);
  } else if (existingProfile.auth_user_id === authUser.id) {
    console.log(`Reused existing local admin_profiles row (${existingProfile.username}).`);
  } else if (existingProfile.username === SYNTHETIC_E2E_DEFAULTS.adminUsername) {
    // Recreate synthetic singleton if auth user was rebuilt after a partial run
    await serviceClient
      .from('admin_profiles')
      .delete()
      .eq('id', existingProfile.id);
    const { error: reinsertErr } = await serviceClient
      .from('admin_profiles')
      .insert({
        singleton_key: true,
        auth_user_id: authUser.id,
        full_name: SYNTHETIC_E2E_DEFAULTS.adminFullName,
        agency_name: SYNTHETIC_E2E_DEFAULTS.adminAgencyName,
        role_label: SYNTHETIC_E2E_DEFAULTS.adminRoleLabel,
        username: SYNTHETIC_E2E_DEFAULTS.adminUsername,
        phone: SYNTHETIC_E2E_DEFAULTS.adminPhone,
      });
    if (reinsertErr) {
      throw new Error(`Failed syncing admin_profiles row: ${reinsertErr.message}`);
    }
    console.log(`Synced local admin_profiles row (${SYNTHETIC_E2E_DEFAULTS.adminUsername}).`);
  } else {
    throw new Error(
      `Local admin_profiles singleton belongs to "${existingProfile.username}". Run \`npm run db:test:init\` to reset the isolated local DB before seeding E2E data.`,
    );
  }

  // 4. Ensure active synthetic delivery boy exists
  const { data: existingBoy, error: boyReadErr } = await serviceClient
    .from('delivery_boys')
    .select('id, name, is_active')
    .eq('phone', SYNTHETIC_E2E_DEFAULTS.deliveryBoyPhone)
    .maybeSingle();
  if (boyReadErr) {
    throw new Error(`Failed reading delivery_boys: ${boyReadErr.message}`);
  }

  if (!existingBoy) {
    const { error: boyInsertErr } = await serviceClient
      .from('delivery_boys')
      .insert({
        name: SYNTHETIC_E2E_DEFAULTS.deliveryBoyName,
        phone: SYNTHETIC_E2E_DEFAULTS.deliveryBoyPhone,
        is_active: true,
      });
    if (boyInsertErr) {
      throw new Error(`Failed inserting synthetic delivery boy: ${boyInsertErr.message}`);
    }
    console.log(
      `Created synthetic delivery boy: ${SYNTHETIC_E2E_DEFAULTS.deliveryBoyName} (${SYNTHETIC_E2E_DEFAULTS.deliveryBoyPhone})`,
    );
  } else {
    if (!existingBoy.is_active) {
      await serviceClient
        .from('delivery_boys')
        .update({ is_active: true })
        .eq('id', existingBoy.id);
    }
    console.log(
      `Reused synthetic delivery boy: ${existingBoy.name} (${SYNTHETIC_E2E_DEFAULTS.deliveryBoyPhone})`,
    );
  }

  console.log('\nLocal E2E seed complete (strictly isolated at ' + statusEnv.API_URL + ').');
}

seed().catch((err) => {
  console.error(`\nE2E seed error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
