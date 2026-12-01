import { spawnSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import {
  assertIsolatedLocalSupabaseConfig,
  isDockerDaemonRunning,
  LOCAL_TEST_WORKDIR,
  readLocalSupabaseStatusEnv,
} from './lib/localSupabaseEnv.mjs';

function loadAndVerifyLocalEnv() {
  if (
    process.env.SUPABASE_TEST_URL ||
    process.env.SUPABASE_TEST_ANON_KEY ||
    process.env.SUPABASE_TEST_SERVICE_ROLE_KEY
  ) {
    const url = process.env.SUPABASE_TEST_URL?.trim() ?? '';
    const anonKey = process.env.SUPABASE_TEST_ANON_KEY?.trim() ?? '';
    const serviceKey =
      process.env.SUPABASE_TEST_SERVICE_ROLE_KEY?.trim() ?? '';

    if (!url || !anonKey || !serviceKey) {
      throw new Error(
        'Incomplete SUPABASE_TEST_* environment variables. Provide SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, and SUPABASE_TEST_SERVICE_ROLE_KEY for a local test instance.',
      );
    }

    assertIsolatedLocalSupabaseConfig({ url, anonKey });
    return { url, anonKey, serviceKey };
  }

  if (!isDockerDaemonRunning()) {
    return null;
  }

  const statusEnv = readLocalSupabaseStatusEnv(LOCAL_TEST_WORKDIR);
  if (!statusEnv) {
    return null;
  }

  assertIsolatedLocalSupabaseConfig({
    url: statusEnv.API_URL,
    anonKey: statusEnv.ANON_KEY,
    dbUrl: statusEnv.DB_URL,
  });

  process.env.SUPABASE_TEST_URL = statusEnv.API_URL;
  process.env.SUPABASE_TEST_ANON_KEY = statusEnv.ANON_KEY;
  process.env.SUPABASE_TEST_SERVICE_ROLE_KEY = statusEnv.SERVICE_ROLE_KEY;

  return {
    url: statusEnv.API_URL,
    anonKey: statusEnv.ANON_KEY,
    serviceKey: statusEnv.SERVICE_ROLE_KEY,
  };
}

async function verifyLocalSchemaInitialized({ url, serviceKey }) {
  const client = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { error: billingErr } = await client
    .from('billing_settings')
    .select('singleton_key, monthly_subscription_amount')
    .limit(1);

  if (billingErr) {
    throw new Error(
      `Local test DB schema check failed (${billingErr.message}). Run \`npm run db:test:init\` first so schema.sql and migrations 202611270001..202612010001 are applied in order.`,
    );
  }
}

let resolved;
try {
  resolved = loadAndVerifyLocalEnv();
} catch (err) {
  console.error(`\n${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}

if (!resolved) {
  console.error(
    [
      '',
      'Isolated local Supabase integration environment is not running.',
      '',
      'Note: `npx supabase db reset` directly on `supabase/` does NOT apply `supabase/schema.sql`,',
      'which creates the base tables required before migration `202611270001`.',
      '',
      'Run these steps in order (100% isolated from your live Supabase project):',
      '  1. Start Docker Desktop from the Windows Start menu and wait until the Docker engine is Running (`docker info`).',
      '  2. Initialize the isolated local test DB (applies `schema.sql` then all migrations in order):',
      '       npm run db:test:init',
      '  3. Execute the isolated integration suite:',
      '       npm run test:integration',
      '',
      'Safety guarantee: scripts unconditionally abort on `.env.local`, `*.supabase.co`, or any non-local host.',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

try {
  await verifyLocalSchemaInitialized(resolved);
} catch (err) {
  console.error(`\n${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  [
    '--test',
    '--test-reporter=spec',
    'tests/integration/rollingBillingIntegration.test.mjs',
  ],
  {
    stdio: 'inherit',
    env: process.env,
  },
);

process.exit(result.status ?? 1);
