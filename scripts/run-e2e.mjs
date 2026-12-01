import { spawnSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import {
  ensureAdbReversePorts,
  getConnectedAdbDevices,
  isDockerDaemonRunning,
  readLocalSupabaseStatusEnv,
  SYNTHETIC_E2E_DEFAULTS,
  validateE2eEnvironment,
} from './lib/localSupabaseEnv.mjs';

function checkCommand(command, args) {
  const res = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: 'pipe',
    shell: process.platform === 'win32',
  });
  return !res.error && res.status === 0;
}

async function isMetroRunningOnLocalhost() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch('http://127.0.0.1:8081/status', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return false;
    }
    const text = await res.text();
    return text.includes('packager-status:running');
  } catch {
    return false;
  }
}

const hasMaestro =
  checkCommand('maestro', ['--version']) ||
  (process.platform === 'win32' && checkCommand('maestro.bat', ['--version']));

if (!hasMaestro) {
  console.error(
    [
      '',
      'Maestro CLI is not installed on this machine.',
      '',
      'Install Maestro CLI (free, open source): https://maestro.mobile.dev/getting-started/installing-maestro',
      'Then run these steps in order:',
      '  1. npm run db:test:init',
      '  2. npm run db:e2e:seed',
      '  3. npm run start:e2e   (in Terminal 1)',
      '  4. npm run test:e2e    (in Terminal 2, after phone connects via USB debugging)',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

if (!isDockerDaemonRunning()) {
  console.error(
    '\nDocker Desktop is not running. Start Docker Desktop and run `npm run db:test:init` first.\n',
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

// Never fall back to .env.local; if EXPO_PUBLIC_* are set in shell, verify they match local test DB.
const targetUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || statusEnv.API_URL;
const targetAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() || statusEnv.ANON_KEY;
const email =
  process.env.TEST_ADMIN_EMAIL?.trim() || SYNTHETIC_E2E_DEFAULTS.adminEmail;
const password =
  process.env.TEST_ADMIN_PASSWORD?.trim() ||
  SYNTHETIC_E2E_DEFAULTS.adminPassword;

try {
  validateE2eEnvironment({
    url: targetUrl,
    anonKey: targetAnonKey,
    serviceRoleKey: statusEnv.SERVICE_ROLE_KEY,
    testAdminEmail: email,
    testAdminPassword: password,
    clientEnv: process.env,
  });
} catch (err) {
  console.error(`\n${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}

if (
  targetUrl.replace(/\/+$/, '') !== statusEnv.API_URL.replace(/\/+$/, '') ||
  targetAnonKey !== statusEnv.ANON_KEY
) {
  console.error(
    '\nSAFETY ABORT: Shell EXPO_PUBLIC_SUPABASE_* variables do not match the running isolated local Supabase stack. Use `npm run start:e2e` and unset hosted variables in this shell.\n',
  );
  process.exit(1);
}

// Verify synthetic local admin_profiles & active delivery boy exist on local DB
const serviceClient = createClient(
  statusEnv.API_URL,
  statusEnv.SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const [{ data: adminRow }, { data: activeBoys }] = await Promise.all([
  serviceClient
    .from('admin_profiles')
    .select('id, username')
    .eq('singleton_key', true)
    .maybeSingle(),
  serviceClient
    .from('delivery_boys')
    .select('id, name')
    .eq('is_active', true)
    .limit(1),
]);

if (!adminRow || !activeBoys || activeBoys.length === 0) {
  console.error(
    '\nLocal test DB is missing synthetic E2E seed records (admin_profiles or active delivery_boys). Run `npm run db:e2e:seed` first.\n',
  );
  process.exit(1);
}

const adb = getConnectedAdbDevices();
if (!adb.available) {
  console.error(`\nCould not run \`adb devices\`: ${adb.error}\n`);
  process.exit(1);
}

const readyDevices = adb.devices.filter((d) => d.state === 'device');
if (readyDevices.length === 0) {
  console.error(
    [
      '',
      'No authorized Android device detected.',
      '  1. Connect your Android phone via USB and enable USB Debugging.',
      '  2. Accept the USB debugging fingerprint prompt on your phone.',
      '  3. Verify `adb devices` shows `<serial>    device` (not `unauthorized`).',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

ensureAdbReversePorts([8081, 54321]);

const metroRunning = await isMetroRunningOnLocalhost();
if (!metroRunning) {
  console.error(
    [
      '',
      'Local Expo Metro server is not running on http://127.0.0.1:8081.',
      'Start it in a separate PowerShell window with ONLY local Supabase variables:',
      '  npm run start:e2e',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

const uniqueMobile = `97${String(Date.now()).slice(-8)}`;
const maestroArgs = [
  'test',
  '-e',
  `TEST_ADMIN_EMAIL=${email}`,
  '-e',
  `TEST_ADMIN_PASSWORD=${password}`,
  '-e',
  `CUSTOMER_MOBILE=${uniqueMobile}`,
  '-e',
  `EXPO_LINK=${SYNTHETIC_E2E_DEFAULTS.expoLink}`,
  '.maestro/01_admin_workflows.yaml',
];

const childEnv = { ...process.env };
delete childEnv.EXPO_PUBLIC_SUPABASE_URL;
delete childEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const run = spawnSync('maestro', maestroArgs, {
  stdio: 'inherit',
  env: childEnv,
  shell: process.platform === 'win32',
});

if (run.error) {
  console.error(`\nFailed starting Maestro CLI: ${run.error.message}\n`);
  process.exit(1);
}
process.exit(run.status ?? 1);
