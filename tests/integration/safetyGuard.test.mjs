import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import {
  assertIsolatedLocalSupabaseConfig,
  assertLanSupabaseEndpointSafe,
  detectActiveWifiIpv4,
  isPrivateLanIpv4,
  LOCAL_TEST_WORKDIR,
  ORDERED_MIGRATION_SOURCES,
  readEnvLocalSecretsForGuardOnly,
  stageIsolatedSupabaseWorkdir,
  SYNTHETIC_E2E_DEFAULTS,
  validateE2eEnvironment,
} from '../../scripts/lib/localSupabaseEnv.mjs';

describe('Local Supabase integration safety guards & ordered migrations', () => {
  test('ORDERED_MIGRATION_SOURCES places schema.sql first followed by all 5 migrations in exact order', () => {
    const expectedOrder = [
      path.join('supabase', 'schema.sql'),
      path.join(
        'supabase',
        'migrations',
        '202611270001_admin_username_and_request_guard.sql',
      ),
      path.join(
        'supabase',
        'migrations',
        '202611300001_customer_management_rpcs.sql',
      ),
      path.join(
        'supabase',
        'migrations',
        '202611300002_customer_management_authenticated_grants.sql',
      ),
      path.join(
        'supabase',
        'migrations',
        '202611300003_delivery_boy_management.sql',
      ),
      path.join(
        'supabase',
        'migrations',
        '202612010001_rolling_subscription_billing.sql',
      ),
    ];

    assert.deepEqual(
      ORDERED_MIGRATION_SOURCES.map((m) => m.sourceRel),
      expectedOrder,
    );

    for (const item of ORDERED_MIGRATION_SOURCES) {
      const fullPath = path.resolve(process.cwd(), item.sourceRel);
      assert.equal(
        fs.existsSync(fullPath),
        true,
        `Expected SQL file to exist: ${item.sourceRel}`,
      );
    }
  });

  test('Rejects hosted Supabase URLs and any non-local API or Postgres hosts unconditionally', () => {
    assert.throws(
      () =>
        assertIsolatedLocalSupabaseConfig({
          url: 'https://abcdefghijklmnop.supabase.co',
          anonKey: 'synthetic-key',
        }),
      /SAFETY ABORT/,
    );

    assert.throws(
      () =>
        assertIsolatedLocalSupabaseConfig({
          url: 'https://staging.example.com',
          anonKey: 'synthetic-key',
        }),
      /SAFETY ABORT/,
    );

    assert.throws(
      () =>
        assertIsolatedLocalSupabaseConfig({
          url: 'http://127.0.0.1:54321',
          anonKey: 'synthetic-key',
          dbUrl: 'postgresql://postgres:postgres@remote-db.example.com:5432/postgres',
        }),
      /SAFETY ABORT/,
    );
  });

  test('Rejects .env.local production URL and anon key if passed as test config', () => {
    const envLocal = readEnvLocalSecretsForGuardOnly();
    if (envLocal.supabaseUrl) {
      assert.throws(
        () =>
          assertIsolatedLocalSupabaseConfig({
            url: envLocal.supabaseUrl,
            anonKey: 'synthetic-key',
          }),
        /SAFETY ABORT/,
      );
    }
    if (envLocal.anonKey) {
      assert.throws(
        () =>
          assertIsolatedLocalSupabaseConfig({
            url: 'http://127.0.0.1:54321',
            anonKey: envLocal.anonKey,
          }),
        /SAFETY ABORT/,
      );
    }
  });

  test('Accepts strict localhost URL and localhost Postgres DB_URL when isolated from .env.local', () => {
    assert.doesNotThrow(() =>
      assertIsolatedLocalSupabaseConfig({
        url: 'http://127.0.0.1:54321',
        anonKey: 'isolated-local-test-anon-key',
        dbUrl: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
      }),
    );

    assert.doesNotThrow(() =>
      assertIsolatedLocalSupabaseConfig({
        url: 'http://localhost:54321',
        anonKey: 'isolated-local-test-anon-key',
        dbUrl: 'postgresql://postgres:postgres@localhost:54322/postgres',
      }),
    );
  });

  test('stageIsolatedSupabaseWorkdir removes [functions.admin-login] from isolated config without editing supabase/config.toml', () => {
    stageIsolatedSupabaseWorkdir(LOCAL_TEST_WORKDIR);
    const stagedConfig = fs.readFileSync(
      path.join(LOCAL_TEST_WORKDIR, 'supabase', 'config.toml'),
      'utf8',
    );
    const originalConfig = fs.readFileSync(
      path.resolve(process.cwd(), 'supabase', 'config.toml'),
      'utf8',
    );

    assert.equal(stagedConfig.includes('project_id = "newspaper-local-test"'), true);
    assert.equal(stagedConfig.includes('[functions.admin-login]'), false);
    assert.equal(originalConfig.includes('[functions.admin-login]'), true);
  });

  test('E2E guard rejects hosted URLs, .env.local secrets, and exposed service_role keys', () => {
    const fakeServiceKey = 'sb-service-role-local-only-secret';

    assert.throws(
      () =>
        validateE2eEnvironment({
          url: 'https://abcdefghijklmnop.supabase.co',
          anonKey: 'synthetic-anon',
          serviceRoleKey: fakeServiceKey,
          testAdminEmail: SYNTHETIC_E2E_DEFAULTS.adminEmail,
          testAdminPassword: SYNTHETIC_E2E_DEFAULTS.adminPassword,
          clientEnv: {},
        }),
      /SAFETY ABORT/,
    );

    const envLocal = readEnvLocalSecretsForGuardOnly();
    if (envLocal.supabaseUrl) {
      assert.throws(
        () =>
          validateE2eEnvironment({
            url: envLocal.supabaseUrl,
            anonKey: 'synthetic-anon',
            serviceRoleKey: fakeServiceKey,
            testAdminEmail: SYNTHETIC_E2E_DEFAULTS.adminEmail,
            testAdminPassword: SYNTHETIC_E2E_DEFAULTS.adminPassword,
            clientEnv: {},
          }),
        /SAFETY ABORT/,
      );
    }

    assert.throws(
      () =>
        validateE2eEnvironment({
          url: 'http://127.0.0.1:54321',
          anonKey: fakeServiceKey,
          serviceRoleKey: fakeServiceKey,
          testAdminEmail: SYNTHETIC_E2E_DEFAULTS.adminEmail,
          testAdminPassword: SYNTHETIC_E2E_DEFAULTS.adminPassword,
          clientEnv: {},
        }),
      /service_role/,
    );

    assert.throws(
      () =>
        validateE2eEnvironment({
          url: 'http://127.0.0.1:54321',
          anonKey: 'isolated-local-anon',
          serviceRoleKey: fakeServiceKey,
          testAdminEmail: SYNTHETIC_E2E_DEFAULTS.adminEmail,
          testAdminPassword: SYNTHETIC_E2E_DEFAULTS.adminPassword,
          clientEnv: { EXPO_PUBLIC_ADMIN_KEY: fakeServiceKey },
        }),
      /service_role/,
    );

    assert.doesNotThrow(() =>
      validateE2eEnvironment({
        url: 'http://127.0.0.1:54321',
        anonKey: 'isolated-local-anon',
        serviceRoleKey: fakeServiceKey,
        testAdminEmail: SYNTHETIC_E2E_DEFAULTS.adminEmail,
        testAdminPassword: SYNTHETIC_E2E_DEFAULTS.adminPassword,
        clientEnv: {
          EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
          EXPO_PUBLIC_SUPABASE_ANON_KEY: 'isolated-local-anon',
        },
      }),
    );
  });

  test('detectActiveWifiIpv4 selects Wi-Fi IPv4 and skips virtual/WSL adapters', () => {
    const picked = detectActiveWifiIpv4({
      'Loopback Pseudo-Interface 1': [
        { address: '127.0.0.1', family: 'IPv4', internal: true },
      ],
      'vEthernet (WSL (Hyper-V firewall))': [
        { address: '172.27.64.1', family: 'IPv4', internal: false },
      ],
      'Wi-Fi': [
        { address: '192.168.1.5', family: 'IPv4', internal: false },
      ],
    });
    assert.equal(picked.interfaceName, 'Wi-Fi');
    assert.equal(picked.address, '192.168.1.5');
    assert.equal(picked.isWifi, true);

    assert.equal(isPrivateLanIpv4('192.168.1.5'), true);
    assert.equal(isPrivateLanIpv4('8.8.8.8'), false);
    assert.equal(isPrivateLanIpv4('169.254.1.2'), false);
  });

  test('assertLanSupabaseEndpointSafe allows Wi-Fi LAN local URL and rejects public/service keys', () => {
    const fakeServiceKey = 'sb-service-role-local-only-secret';

    assert.doesNotThrow(() =>
      assertLanSupabaseEndpointSafe({
        localApiUrl: 'http://127.0.0.1:54321',
        lanUrl: 'http://192.168.1.5:54321',
        anonKey: 'isolated-local-anon',
        serviceRoleKey: fakeServiceKey,
      }),
    );

    assert.throws(
      () =>
        assertLanSupabaseEndpointSafe({
          localApiUrl: 'http://127.0.0.1:54321',
          lanUrl: 'https://8.8.8.8:54321',
          anonKey: 'isolated-local-anon',
          serviceRoleKey: fakeServiceKey,
        }),
      /SAFETY ABORT/,
    );

    assert.throws(
      () =>
        assertLanSupabaseEndpointSafe({
          localApiUrl: 'http://127.0.0.1:54321',
          lanUrl: 'http://192.168.1.5:54321',
          anonKey: fakeServiceKey,
          serviceRoleKey: fakeServiceKey,
        }),
      /service_role/,
    );
  });
});
