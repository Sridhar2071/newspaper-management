import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import {
  assertLanSupabaseEndpointSafe,
  checkSupabaseApiReachable,
  detectActiveWifiIpv4,
  isDockerDaemonRunning,
  readLocalSupabaseStatusEnv,
  runNpxCli,
} from './lib/localSupabaseEnv.mjs';

const METRO_PORT = 8081;

function checkPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', (err) => {
      resolve({
        available: false,
        code: err?.code ?? 'ERR',
        message: err?.message ?? String(err),
      });
    });
    tester.once('listening', () => {
      tester.close(() => resolve({ available: true }));
    });
    tester.listen(port);
  });
}

function resolveExpoDetectedLanIp() {
  try {
    const require = createRequire(import.meta.url);
    const { lanNetworkSync } = require('lan-network');
    return lanNetworkSync()?.address ?? null;
  } catch {
    return null;
  }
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

const portStatus = await checkPortAvailable(METRO_PORT);
if (!portStatus.available) {
  console.error(
    [
      '',
      `Port ${METRO_PORT} is already in use (${portStatus.code}).`,
      'Stop the existing Metro / Expo process holding port 8081 before running `npm run start:e2e`,',
      'so only one Metro server runs and Expo Go connects to your current Wi-Fi IP.',
      '',
      `In PowerShell, inspect port ${METRO_PORT} with:`,
      `  netstat -ano | Select-String ":${METRO_PORT}"`,
      '',
    ].join('\n'),
  );
  process.exit(1);
}

let wifiInfo;
try {
  wifiInfo = detectActiveWifiIpv4();
} catch (err) {
  console.error(`\n${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}

const expoLanIp = resolveExpoDetectedLanIp();
if (expoLanIp && expoLanIp !== wifiInfo.address) {
  console.error(
    [
      '',
      `Active Wi-Fi IP detection mismatch: Wi-Fi adapter (${wifiInfo.interfaceName}) is ${wifiInfo.address},`,
      `but Expo lan-network resolved ${expoLanIp}.`,
      'Disconnect extra virtual/VPN adapters or reconnect Wi-Fi, then retry `npm run start:e2e`.',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

const localApiParsed = new URL(statusEnv.API_URL);
const supabasePort = localApiParsed.port || '54321';
const wifiSupabaseUrl = `http://${wifiInfo.address}:${supabasePort}`;

assertLanSupabaseEndpointSafe({
  localApiUrl: statusEnv.API_URL,
  lanUrl: wifiSupabaseUrl,
  anonKey: statusEnv.ANON_KEY,
  serviceRoleKey: statusEnv.SERVICE_ROLE_KEY,
});

const reachability = await checkSupabaseApiReachable(
  wifiSupabaseUrl,
  statusEnv.ANON_KEY,
);
if (!reachability.ok) {
  console.error(
    [
      '',
      `Local Supabase API is NOT reachable through Wi-Fi IP (${wifiSupabaseUrl}).`,
      reachability.error
        ? `Reason: ${reachability.error}`
        : `HTTP status: ${reachability.status}`,
      '',
      'Troubleshooting:',
      '  1. Confirm local Supabase is running: `npm run db:test:init`',
      `  2. Allow inbound TCP port ${supabasePort} for LocalSubnet in Windows Defender Firewall.`,
      '  3. Confirm your PC and phone are on the same Wi-Fi / hotspot network.',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

// Start Metro in LAN mode with ONLY isolated Wi-Fi local Supabase env vars;
// disable .env* loading and strip any stale REACT_NATIVE_PACKAGER_HOSTNAME.
const childEnv = { ...process.env };
for (const key of Object.keys(childEnv)) {
  if (key.startsWith('EXPO_PUBLIC_')) {
    delete childEnv[key];
  }
}
delete childEnv.REACT_NATIVE_PACKAGER_HOSTNAME;
childEnv.EXPO_NO_DOTENV = '1';
childEnv.EXPO_PUBLIC_SUPABASE_URL = wifiSupabaseUrl;
childEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY = statusEnv.ANON_KEY;

console.log('');
console.log('==============================================================');
console.log(' Starting Expo Go dev server in ISOLATED WI-FI LAN TEST MODE');
console.log(` Active Wi-Fi Adapter         = ${wifiInfo.interfaceName} (${wifiInfo.address})`);
console.log(' REACT_NATIVE_PACKAGER_HOSTNAME= <unset / dynamic LAN>');
console.log(' EXPO_NO_DOTENV               = 1 (.env.local disabled)');
console.log(` EXPO_PUBLIC_SUPABASE_URL     = ${wifiSupabaseUrl}`);
console.log(' EXPO_PUBLIC_SUPABASE_ANON_KEY= <local anon key only>');
console.log(` Expo LAN Metro URL           = exp://${wifiInfo.address}:${METRO_PORT}`);
console.log('==============================================================');
console.log(' Scan the QR code below in Expo Go on your phone (same Wi-Fi).');
console.log('');

const localExpoCli = path.resolve(
  process.cwd(),
  'node_modules',
  'expo',
  'bin',
  'cli',
);
const res = fs.existsSync(localExpoCli)
  ? spawnSync(
      process.execPath,
      [localExpoCli, 'start', '--host', 'lan', '--clear'],
      { env: childEnv, stdio: 'inherit' },
    )
  : runNpxCli(['expo', 'start', '--host', 'lan', '--clear'], {
      env: childEnv,
      stdio: 'inherit',
    });

if (res.error) {
  console.error(`\nFailed starting Expo CLI: ${res.error.message}\n`);
  process.exit(1);
}
process.exit(res.status ?? 0);
