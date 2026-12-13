import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { Redis } from 'ioredis';
import { findRepoRoot } from '@sigil/config';
import { E2E_ENV, MAILPIT_URL } from './env';

/** Fresh, migrated, seeded test database; empty test Redis DB; empty mailbox. */
export default async function globalSetup() {
  if (!E2E_ENV.DATABASE_URL.includes('test'))
    throw new Error('e2e must run against a test database');
  const root = findRepoRoot(import.meta.dirname);
  const env = { ...process.env, ...E2E_ENV, NODE_ENV: 'test' };
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: join(root, 'packages/db'),
    env,
    stdio: 'pipe',
  });
  execFileSync(
    'docker',
    [
      'exec',
      'sigil-postgres-1',
      'psql',
      '-U',
      'sigil',
      '-d',
      'sigil_test',
      '-c',
      'TRUNCATE TABLE audit_logs, invitations, memberships, workspaces, plans, two_factors, verifications, accounts, sessions, users CASCADE',
    ],
    { stdio: 'pipe' },
  );
  execFileSync('pnpm', ['exec', 'tsx', 'src/seed.ts'], {
    cwd: join(root, 'packages/core'),
    env,
    stdio: 'pipe',
  });

  const redis = new Redis(E2E_ENV.REDIS_URL);
  await redis.flushdb();
  await redis.quit();

  await fetch(`${MAILPIT_URL}/api/v1/messages`, { method: 'DELETE' });
}
