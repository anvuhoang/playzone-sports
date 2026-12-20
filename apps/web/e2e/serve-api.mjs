/**
 * Starts the API for the end-to-end tests on seeded data of its own: every run gets a new
 * PostgreSQL schema inside E2E_DATABASE_URL, so the data of other schemas is never touched.
 */
import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

if (!process.env.E2E_DATABASE_URL) {
  console.error('Set E2E_DATABASE_URL to a PostgreSQL database for the end-to-end tests.');
  process.exit(1);
}

const database = new URL(process.env.E2E_DATABASE_URL);
database.searchParams.set('schema', `e2e_${Date.now()}`);

// Set here, these win over apps/api/.env: no real PayOS account and no private secret is used.
const env = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: database.href,
  JWT_SECRET: randomBytes(32).toString('hex'),
  AUTH_RATE_LIMIT: '1000',
  SEED_PASSWORD: 'PlayZone@2026',
  PAYOS_CLIENT_ID: '',
  PAYOS_API_KEY: '',
  PAYOS_CHECKSUM_KEY: '',
};

const cwd = fileURLToPath(new URL('../../api', import.meta.url));
const run = (command) => execSync(command, { cwd, env, stdio: 'inherit' });

run('pnpm --filter @playzone/shared build');
run('pnpm exec prisma generate');
run('pnpm exec prisma migrate deploy');
run('pnpm exec tsx prisma/seed.ts');
run('pnpm exec nest build');

spawn(process.execPath, ['dist/main'], { cwd, env, stdio: 'inherit' });
