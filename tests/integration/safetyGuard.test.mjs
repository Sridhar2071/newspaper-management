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
  stripTomlSection,
  SYNTHETIC_E2E_DEFAULTS,
  validateE2eEnvironment,
} from '../../scripts/lib/localSupabaseEnv.mjs';

describe('Local Supabase integration safety guards & ordered migrations', () => {
  test('ORDERED_MIGRATION_SOURCES places schema.sql first followed by all 9 migrations in exact order', () => {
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
      path.join(
        'supabase',
        'migrations',
        '202612010002_customer_login_and_requests.sql',
      ),
      path.join(
        'supabase',
        'migrations',
        '202612010003_rolling_billing_ist_date_alignment.sql',
      ),
      path.join(
        'supabase',
        'migrations',
        '202612010004_integrity_and_session_hardening.sql',
      ),
      path.join(
        'supabase',
        'migrations',
        '202612170001_least_privilege_grants_hardening.sql',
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

  test('stageIsolatedSupabaseWorkdir prepares isolated config without legacy admin-login Edge Function', () => {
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
    assert.equal(originalConfig.includes('[functions.admin-login]'), false);
    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), 'supabase', 'functions', 'admin-login')),
      false,
    );
    assert.equal(
      stripTomlSection('[functions.admin-login]\nverify_jwt = false\n[auth]\nenabled = true', '[functions.admin-login]'),
      '[auth]\nenabled = true',
    );
  });

  test('202612170001 hardening migration enforces least-privilege grants, trigger revokes, and search_path invariants', () => {
    const migrationPath = path.resolve(
      process.cwd(),
      'supabase',
      'migrations',
      '202612170001_least_privilege_grants_hardening.sql',
    );
    const sql = fs.readFileSync(migrationPath, 'utf8');

    assert.match(sql, /REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;/);
    assert.match(sql, /REVOKE CREATE ON SCHEMA extensions FROM PUBLIC, anon, authenticated/);
    assert.match(sql, /REVOKE ALL ON TABLE[\s\S]*public\.monthly_payments[\s\S]*FROM PUBLIC, anon, authenticated;/);
    assert.match(sql, /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public\s+REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;/);

    const grantStatements = sql.match(/GRANT\s+[\s\S]*?;/gi) ?? [];
    for (const stmt of grantStatements) {
      assert.equal(/\b(TRUNCATE|TRIGGER|REFERENCES|DELETE)\b/i.test(stmt), false, `Disallowed grant in: ${stmt}`);
      assert.equal(/\bTO\s+anon\b/i.test(stmt) && /\bON\s+TABLE\b/i.test(stmt), false, `Disallowed anon table grant in: ${stmt}`);
    }

    assert.match(sql, /GRANT SELECT \(\s*id,\s*customer_id,\s*is_enabled,\s*last_login_at,\s*created_at,\s*updated_at\s*\) ON TABLE public\.customer_accounts TO authenticated;/);

    // Confirm every SECURITY DEFINER function in schema.sql and migrations declares SET search_path
    const sqlFiles = [
      path.resolve(process.cwd(), 'supabase', 'schema.sql'),
      ...fs
        .readdirSync(path.resolve(process.cwd(), 'supabase', 'migrations'))
        .filter((f) => f.endsWith('.sql'))
        .map((f) => path.resolve(process.cwd(), 'supabase', 'migrations', f)),
    ];

    for (const file of sqlFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const definerBlocks = content.match(/CREATE(?:\s+OR\s+REPLACE)?\s+FUNCTION[\s\S]*?LANGUAGE\s+\w+[\s\S]*?AS\s+\$\$/gi) ?? [];
      for (const block of definerBlocks) {
        if (/\bSECURITY\s+DEFINER\b/i.test(block)) {
          assert.match(block, /SET\s+search_path\s*=/i, `Missing SET search_path in ${path.basename(file)}: ${block.slice(0, 120)}`);
        }
      }
    }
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
