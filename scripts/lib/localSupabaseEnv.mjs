import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const LOCAL_TEST_WORKDIR = path.resolve(
  process.cwd(),
  '.supabase-test-workdir',
);

export const ORDERED_MIGRATION_SOURCES = [
  {
    sourceRel: path.join('supabase', 'schema.sql'),
    targetName: '20261126000000_schema_base.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202611270001_admin_username_and_request_guard.sql',
    ),
    targetName: '20261127000100_admin_username_and_request_guard.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202611300001_customer_management_rpcs.sql',
    ),
    targetName: '20261130000100_customer_management_rpcs.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202611300002_customer_management_authenticated_grants.sql',
    ),
    targetName: '20261130000200_customer_management_authenticated_grants.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202611300003_delivery_boy_management.sql',
    ),
    targetName: '20261130000300_delivery_boy_management.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202612010001_rolling_subscription_billing.sql',
    ),
    targetName: '20261201000100_rolling_subscription_billing.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202612010002_customer_login_and_requests.sql',
    ),
    targetName: '20261201000200_customer_login_and_requests.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202612010003_rolling_billing_ist_date_alignment.sql',
    ),
    targetName: '20261201000300_rolling_billing_ist_date_alignment.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202612010004_integrity_and_session_hardening.sql',
    ),
    targetName: '20261201000400_integrity_and_session_hardening.sql',
  },
  {
    sourceRel: path.join(
      'supabase',
      'migrations',
      '202612170001_least_privilege_grants_hardening.sql',
    ),
    targetName: '20261217000100_least_privilege_grants_hardening.sql',
  },
];

function stripQuotes(raw) {
  return raw.replace(/^['"]|['"]$/g, '').trim();
}

export function readEnvLocalSecretsForGuardOnly() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  const result = {
    exists: false,
    supabaseUrl: null,
    anonKey: null,
  };

  if (!fs.existsSync(envPath)) {
    return result;
  }

  result.exists = true;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const urlMatch = line.match(/^\s*EXPO_PUBLIC_SUPABASE_URL\s*=\s*(.+?)\s*$/);
    if (urlMatch) {
      result.supabaseUrl = stripQuotes(urlMatch[1]);
    }
    const keyMatch = line.match(
      /^\s*EXPO_PUBLIC_SUPABASE_ANON_KEY\s*=\s*(.+?)\s*$/,
    );
    if (keyMatch) {
      result.anonKey = stripQuotes(keyMatch[1]);
    }
  }
  return result;
}

export function isLocalHostname(hostname) {
  const normalized = String(hostname || '').toLowerCase();
  return (
    normalized === '127.0.0.1' ||
    normalized === 'localhost' ||
    normalized === '::1' ||
    normalized === '[::1]'
  );
}

/**
 * Unconditionally rejects .env.local values, hosted Supabase URLs, and any non-local host.
 */
export function assertIsolatedLocalSupabaseConfig({ url, anonKey, dbUrl }) {
  if (!url) {
    throw new Error(
      'SAFETY ABORT: SUPABASE_TEST_URL is required and must point to localhost / 127.0.0.1.',
    );
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('SAFETY ABORT: SUPABASE_TEST_URL is not a valid URL.');
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error(
      `SAFETY ABORT: Unsupported protocol "${parsedUrl.protocol}" for SUPABASE_TEST_URL.`,
    );
  }

  const hostLower = parsedUrl.hostname.toLowerCase();
  if (
    hostLower.endsWith('.supabase.co') ||
    hostLower.endsWith('.supabase.in') ||
    hostLower.endsWith('.supabase.net')
  ) {
    throw new Error(
      `SAFETY ABORT: Refusing to run integration tests against hosted Supabase host "${parsedUrl.hostname}".`,
    );
  }

  if (!isLocalHostname(hostLower)) {
    throw new Error(
      `SAFETY ABORT: Integration tests require localhost or 127.0.0.1 (received host "${parsedUrl.hostname}").`,
    );
  }

  const envLocal = readEnvLocalSecretsForGuardOnly();
  if (
    envLocal.supabaseUrl &&
    url.replace(/\/+$/, '') === envLocal.supabaseUrl.replace(/\/+$/, '')
  ) {
    throw new Error(
      'SAFETY ABORT: SUPABASE_TEST_URL matches EXPO_PUBLIC_SUPABASE_URL in .env.local. Refusing to touch the live database.',
    );
  }

  if (anonKey && envLocal.anonKey && anonKey.trim() === envLocal.anonKey) {
    throw new Error(
      'SAFETY ABORT: SUPABASE_TEST_ANON_KEY matches EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.local. Refusing to touch the live database.',
    );
  }

  if (
    process.env.EXPO_PUBLIC_SUPABASE_URL &&
    url.replace(/\/+$/, '') ===
      process.env.EXPO_PUBLIC_SUPABASE_URL.trim().replace(/\/+$/, '') &&
    envLocal.supabaseUrl &&
    url.replace(/\/+$/, '') === envLocal.supabaseUrl.replace(/\/+$/, '')
  ) {
    throw new Error(
      'SAFETY ABORT: Test URL matches hosted EXPO_PUBLIC_SUPABASE_URL from .env.local.',
    );
  }

  if (dbUrl) {
    let parsedDb;
    try {
      parsedDb = new URL(dbUrl);
    } catch {
      throw new Error('SAFETY ABORT: Local Postgres DB_URL is invalid.');
    }
    if (!isLocalHostname(parsedDb.hostname)) {
      throw new Error(
        `SAFETY ABORT: Postgres DB_URL must target localhost or 127.0.0.1 (received "${parsedDb.hostname}").`,
      );
    }
  }
}

export function isDockerDaemonRunning() {
  const probe = spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return probe.status === 0;
}

export function stripTomlSection(tomlContent, sectionHeader) {
  const lines = tomlContent.split(/\r?\n/);
  const kept = [];
  let insideTargetSection = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      insideTargetSection = trimmed === sectionHeader;
      if (insideTargetSection) {
        continue;
      }
    }
    if (!insideTargetSection) {
      kept.push(line);
    }
  }

  return kept.join('\n').trim();
}

export function stageIsolatedSupabaseWorkdir(workdir = LOCAL_TEST_WORKDIR) {
  const rootDir = process.cwd();
  const targetSupabaseDir = path.join(workdir, 'supabase');
  const targetMigrationsDir = path.join(targetSupabaseDir, 'migrations');
  const sourceConfigPath = path.join(rootDir, 'supabase', 'config.toml');

  if (!fs.existsSync(sourceConfigPath)) {
    throw new Error('Missing supabase/config.toml in repository.');
  }

  fs.mkdirSync(targetMigrationsDir, { recursive: true });

  // Clear previously staged SQL files so order always mirrors repo files exactly.
  for (const existing of fs.readdirSync(targetMigrationsDir)) {
    if (existing.endsWith('.sql')) {
      fs.rmSync(path.join(targetMigrationsDir, existing), { force: true });
    }
  }

  for (const item of ORDERED_MIGRATION_SOURCES) {
    const srcPath = path.join(rootDir, item.sourceRel);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing required SQL file: ${item.sourceRel}`);
    }
    fs.copyFileSync(srcPath, path.join(targetMigrationsDir, item.targetName));
  }

  const originalConfig = fs.readFileSync(sourceConfigPath, 'utf8');
  const dbOnlyConfig = stripTomlSection(
    originalConfig,
    '[functions.admin-login]',
  );
  const isolatedConfigParts = [
    '# Auto-generated isolated local test Supabase configuration.',
    '# Do not commit; points solely to isolated local Docker volumes.',
    'project_id = "newspaper-local-test"',
  ];
  if (dbOnlyConfig) {
    isolatedConfigParts.push('', dbOnlyConfig);
  }
  isolatedConfigParts.push('');

  fs.writeFileSync(
    path.join(targetSupabaseDir, 'config.toml'),
    isolatedConfigParts.join('\n'),
    'utf8',
  );

  return workdir;
}

export function resolveSupabaseCliInvocation() {
  const localBinName =
    process.platform === 'win32' ? 'supabase.exe' : 'supabase';
  const localBin = path.join(
    process.cwd(),
    'node_modules',
    '.bin',
    localBinName,
  );
  if (fs.existsSync(localBin)) {
    return { command: localBin, prefixArgs: [], display: localBin };
  }

  const directProbe = spawnSync('supabase', ['--version'], {
    encoding: 'utf8',
    stdio: 'pipe',
  });
  if (!directProbe.error && directProbe.status === 0) {
    return { command: 'supabase', prefixArgs: [], display: 'supabase' };
  }

  const npxCliJs = path.join(
    path.dirname(process.execPath),
    'node_modules',
    'npm',
    'bin',
    'npx-cli.js',
  );
  if (fs.existsSync(npxCliJs)) {
    return {
      command: process.execPath,
      prefixArgs: [npxCliJs, '--yes', 'supabase'],
      display: `node npx-cli.js --yes supabase`,
    };
  }

  return {
    command: 'npx',
    prefixArgs: ['--yes', 'supabase'],
    shell: process.platform === 'win32',
    display: 'npx --yes supabase',
  };
}

export function runSupabaseCli(args, { stdio = 'pipe' } = {}) {
  const invocation = resolveSupabaseCliInvocation();
  const childEnv = { ...process.env };
  // Never pass hosted project credentials or stray ancestor workdir overrides.
  delete childEnv.EXPO_PUBLIC_SUPABASE_URL;
  delete childEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  delete childEnv.SUPABASE_ACCESS_TOKEN;
  delete childEnv.SUPABASE_DB_URL;
  delete childEnv.SUPABASE_WORKDIR;

  const result = spawnSync(
    invocation.command,
    [...invocation.prefixArgs, ...args],
    {
      encoding: 'utf8',
      stdio,
      env: childEnv,
      ...(invocation.shell ? { shell: true } : {}),
    },
  );

  return {
    ...result,
    invocationDisplay: `${invocation.display} ${args.join(' ')}`,
  };
}

export const SYNTHETIC_E2E_DEFAULTS = {
  adminEmail: 'e2e-admin@newspaper-local.test',
  adminPassword: 'E2eLocalTest!2026',
  adminFullName: 'Local E2E Admin',
  adminAgencyName: 'Local Test Agency',
  adminRoleLabel: 'Agency Admin',
  adminUsername: 'e2e_local_admin',
  adminPhone: '9999900001',
  deliveryBoyName: 'E2E Test Delivery Boy',
  deliveryBoyPhone: '9888800001',
  expoLink: 'exp://127.0.0.1:8081',
};

export function validateE2eEnvironment({
  url,
  anonKey,
  serviceRoleKey,
  testAdminEmail,
  testAdminPassword,
  clientEnv = process.env,
}) {
  assertIsolatedLocalSupabaseConfig({ url, anonKey });

  if (!anonKey || !String(anonKey).trim()) {
    throw new Error(
      'SAFETY ABORT: Local Supabase anon key is required for E2E testing.',
    );
  }

  if (serviceRoleKey && anonKey.trim() === serviceRoleKey.trim()) {
    throw new Error(
      'SAFETY ABORT: Client EXPO_PUBLIC_SUPABASE_ANON_KEY must never use the service_role key.',
    );
  }

  for (const [key, value] of Object.entries(clientEnv)) {
    if (!key.startsWith('EXPO_PUBLIC_') || typeof value !== 'string') {
      continue;
    }
    const lowerKey = key.toLowerCase();
    if (lowerKey.includes('service_role') || lowerKey.includes('secret')) {
      throw new Error(
        `SAFETY ABORT: Refusing to expose sensitive variable "${key}" in Expo client environment.`,
      );
    }
    if (serviceRoleKey && value.trim() === serviceRoleKey.trim()) {
      throw new Error(
        `SAFETY ABORT: Client variable "${key}" must not contain the Supabase service_role key.`,
      );
    }
  }

  if (!testAdminEmail || !String(testAdminEmail).trim()) {
    throw new Error(
      'SAFETY ABORT: TEST_ADMIN_EMAIL is required for E2E login.',
    );
  }

  if (!testAdminPassword || !String(testAdminPassword).trim()) {
    throw new Error(
      'SAFETY ABORT: TEST_ADMIN_PASSWORD is required for E2E login.',
    );
  }
}

export function getConnectedAdbDevices() {
  const res = spawnSync('adb', ['devices'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (res.error || res.status !== 0 || !res.stdout) {
    return { available: false, devices: [], error: res.error?.message ?? res.stderr };
  }

  const devices = [];
  for (const line of res.stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('List of devices')) {
      continue;
    }
    const parts = trimmed.split(/\s+/);
    if (parts.length >= 2) {
      devices.push({ serial: parts[0], state: parts[1] });
    }
  }
  return { available: true, devices };
}

export function ensureAdbReversePorts(ports = [8081, 54321]) {
  for (const port of ports) {
    const res = spawnSync('adb', ['reverse', `tcp:${port}`, `tcp:${port}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (res.error || res.status !== 0) {
      throw new Error(
        `Failed to run \`adb reverse tcp:${port} tcp:${port}\`: ${res.error?.message ?? res.stderr?.trim()}`,
      );
    }
  }
}

export function runNpxCli(packageAndArgs, { env = process.env, stdio = 'inherit' } = {}) {
  const npxCliJs = path.join(
    path.dirname(process.execPath),
    'node_modules',
    'npm',
    'bin',
    'npx-cli.js',
  );
  if (fs.existsSync(npxCliJs)) {
    return spawnSync(process.execPath, [npxCliJs, '--yes', ...packageAndArgs], {
      encoding: 'utf8',
      stdio,
      env,
    });
  }
  return spawnSync('npx', ['--yes', ...packageAndArgs], {
    encoding: 'utf8',
    stdio,
    env,
    shell: process.platform === 'win32',
  });
}

const VIRTUAL_INTERFACE_PATTERNS = [
  'vethernet',
  'wsl',
  'hyper-v',
  'docker',
  'virtualbox',
  'vbox',
  'vmware',
  'tailscale',
  'zerotier',
  'loopback',
  'bluetooth',
];

const WIFI_INTERFACE_PATTERNS = ['wi-fi', 'wifi', 'wlan', 'wireless'];

export function isPrivateLanIpv4(ip) {
  const parts = String(ip || '').trim().split('.');
  if (parts.length !== 4) {
    return false;
  }
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) {
    return false;
  }
  if (nums[0] === 10) {
    return true;
  }
  if (nums[0] === 172 && nums[1] >= 16 && nums[1] <= 31) {
    return true;
  }
  if (nums[0] === 192 && nums[1] === 168) {
    return true;
  }
  return false;
}

/**
 * Automatically detects this PC's active Wi-Fi IPv4 address (excluding virtual/WSL adapters).
 */
export function detectActiveWifiIpv4(networkInterfaces = os.networkInterfaces()) {
  const candidates = [];

  for (const [ifName, entries] of Object.entries(networkInterfaces || {})) {
    if (!Array.isArray(entries)) {
      continue;
    }
    const lowerName = ifName.toLowerCase();
    if (VIRTUAL_INTERFACE_PATTERNS.some((pat) => lowerName.includes(pat))) {
      continue;
    }

    for (const entry of entries) {
      const isV4 = entry.family === 'IPv4' || entry.family === 4;
      if (!isV4 || entry.internal) {
        continue;
      }
      if (!isPrivateLanIpv4(entry.address)) {
        continue;
      }

      const isWifiName = WIFI_INTERFACE_PATTERNS.some((pat) =>
        lowerName.includes(pat),
      );
      candidates.push({
        interfaceName: ifName,
        address: entry.address,
        isWifi: isWifiName,
      });
    }
  }

  const preferredWifi = candidates.find((c) => c.isWifi);
  if (preferredWifi) {
    return preferredWifi;
  }

  if (candidates.length > 0) {
    return candidates[0];
  }

  throw new Error(
    'Could not detect an active private Wi-Fi/LAN IPv4 address on this PC. Connect your PC to Wi-Fi and retry.',
  );
}

export function assertLanSupabaseEndpointSafe({
  localApiUrl,
  lanUrl,
  anonKey,
  serviceRoleKey,
}) {
  assertIsolatedLocalSupabaseConfig({ url: localApiUrl, anonKey });

  if (!anonKey || !String(anonKey).trim()) {
    throw new Error('SAFETY ABORT: Local Supabase anon key is required.');
  }

  if (serviceRoleKey && anonKey.trim() === serviceRoleKey.trim()) {
    throw new Error(
      'SAFETY ABORT: EXPO_PUBLIC_SUPABASE_ANON_KEY must never use the service_role key.',
    );
  }

  let parsedLan;
  try {
    parsedLan = new URL(lanUrl);
  } catch {
    throw new Error(`SAFETY ABORT: Invalid LAN Supabase URL "${lanUrl}".`);
  }

  if (parsedLan.protocol !== 'http:') {
    throw new Error(
      `SAFETY ABORT: Local LAN Supabase URL must use http:// (received "${parsedLan.protocol}").`,
    );
  }

  if (!isPrivateLanIpv4(parsedLan.hostname)) {
    throw new Error(
      `SAFETY ABORT: LAN Supabase host "${parsedLan.hostname}" is not a private RFC1918 LAN IPv4 address.`,
    );
  }

  const envLocal = readEnvLocalSecretsForGuardOnly();
  if (
    envLocal.supabaseUrl &&
    lanUrl.replace(/\/+$/, '') === envLocal.supabaseUrl.replace(/\/+$/, '')
  ) {
    throw new Error(
      'SAFETY ABORT: LAN Supabase URL matches .env.local. Refusing to use hosted Supabase.',
    );
  }
}

export async function checkSupabaseApiReachable(
  baseUrl,
  anonKey,
  timeoutMs = 4000,
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/auth/v1/health`, {
      headers: { apikey: anonKey },
      signal: controller.signal,
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return {
      ok: false,
      status: null,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function readLocalSupabaseStatusEnv(workdir = LOCAL_TEST_WORKDIR) {
  const result = runSupabaseCli(['--workdir', workdir, 'status', '-o', 'env']);
  if (result.error) {
    throw new Error(
      `Failed to invoke Supabase CLI (${result.invocationDisplay}): ${result.error.code ?? ''} ${result.error.message}`.trim(),
    );
  }
  if (result.status !== 0 || !result.stdout) {
    return null;
  }

  const parsed = {};
  for (const line of result.stdout.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)="?([^"]*)"?$/);
    if (match) {
      parsed[match[1]] = match[2];
    }
  }

  if (!parsed.API_URL || !parsed.ANON_KEY || !parsed.SERVICE_ROLE_KEY) {
    return null;
  }

  return parsed;
}
