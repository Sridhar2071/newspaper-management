import fs from 'node:fs';
import path from 'node:path';
import {
  assertIsolatedLocalSupabaseConfig,
  isDockerDaemonRunning,
  LOCAL_TEST_WORKDIR,
  ORDERED_MIGRATION_SOURCES,
  readLocalSupabaseStatusEnv,
  runSupabaseCli,
  stageIsolatedSupabaseWorkdir,
} from './lib/localSupabaseEnv.mjs';

function printDockerStartupHelp() {
  console.error(
    [
      '',
      'Docker Desktop daemon is not currently running.',
      '',
      'To initialize the isolated local Supabase test database:',
      '  1. Open Docker Desktop from the Windows Start menu and wait until the Engine status says Running.',
      '  2. Verify Docker is ready in a terminal:',
      '       docker info',
      '  3. Initialize the isolated local test database (applies schema.sql first, then migrations 202611270001 through 202612010001):',
      '       npm run db:test:init',
      '  4. Run the isolated integration suite:',
      '       npm run test:integration',
      '',
      'Safety guarantee: original supabase/schema.sql and supabase/migrations/ files are untouched,',
      'and all test operations run strictly against localhost / 127.0.0.1.',
      '',
    ].join('\n'),
  );
}

function exitOnCliFailure(result, actionLabel) {
  if (result.error) {
    console.error(
      `\nError launching Supabase CLI while ${actionLabel} (${result.invocationDisplay}): ${result.error.code ?? 'ERR'} - ${result.error.message}`,
    );
    process.exit(1);
  }
  if (result.signal) {
    console.error(
      `\nSupabase CLI terminated by signal ${result.signal} while ${actionLabel}.`,
    );
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(
      `\nSupabase CLI exited with code ${result.status} while ${actionLabel}.`,
    );
    process.exit(result.status ?? 1);
  }
}

function verifyStagedWorkdir(workdir) {
  const stagedMigrationsDir = path.join(workdir, 'supabase', 'migrations');
  const stagedConfigPath = path.join(workdir, 'supabase', 'config.toml');
  if (!fs.existsSync(stagedConfigPath)) {
    throw new Error(`Missing staged config at ${stagedConfigPath}`);
  }
  const actualSqlFiles = fs
    .readdirSync(stagedMigrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  const expectedSqlFiles = ORDERED_MIGRATION_SOURCES.map(
    (item) => item.targetName,
  ).sort();
  if (JSON.stringify(actualSqlFiles) !== JSON.stringify(expectedSqlFiles)) {
    throw new Error(
      `Staged migrations mismatch: expected ${expectedSqlFiles.join(', ')}, found ${actualSqlFiles.join(', ')}`,
    );
  }
}

if (!isDockerDaemonRunning()) {
  printDockerStartupHelp();
  process.exit(1);
}

console.log('Staging isolated local Supabase workdir at .supabase-test-workdir ...');
console.log('Migration execution order:');
for (const [idx, item] of ORDERED_MIGRATION_SOURCES.entries()) {
  console.log(`  ${idx + 1}. ${item.sourceRel}`);
}
stageIsolatedSupabaseWorkdir(LOCAL_TEST_WORKDIR);
verifyStagedWorkdir(LOCAL_TEST_WORKDIR);

const relativeWorkdir = '.supabase-test-workdir';
const existingEnv = readLocalSupabaseStatusEnv(relativeWorkdir);

if (!existingEnv) {
  console.log('\nStarting isolated local Supabase stack...');
  const startRes = runSupabaseCli(
    ['--workdir', relativeWorkdir, 'start'],
    { stdio: 'inherit' },
  );
  exitOnCliFailure(startRes, 'starting isolated local Supabase stack');
} else {
  console.log(
    '\nIsolated local Supabase instance is already running. Re-applying ordered reset (`db reset --no-seed`)...',
  );
  const resetRes = runSupabaseCli(
    ['--workdir', relativeWorkdir, 'db', 'reset', '--no-seed'],
    { stdio: 'inherit' },
  );
  exitOnCliFailure(resetRes, 'resetting isolated local Supabase database');
}

const statusEnv = readLocalSupabaseStatusEnv(relativeWorkdir);
if (!statusEnv) {
  console.error(
    '\nFailed to read local Supabase status after startup (`status -o env` returned non-zero or missing API_URL/ANON_KEY/SERVICE_ROLE_KEY).',
  );
  process.exit(1);
}

assertIsolatedLocalSupabaseConfig({
  url: statusEnv.API_URL,
  anonKey: statusEnv.ANON_KEY,
  dbUrl: statusEnv.DB_URL,
});

console.log(
  `\nIsolated local Supabase ready at ${statusEnv.API_URL} (strict localhost verified).`,
);
