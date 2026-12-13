import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { findRepoRoot, loadRootEnv } from '@sigil/config';

/** Applies migrations to the test database once before the suite. */
export default function setup() {
  loadRootEnv(import.meta.dirname);
  const url =
    process.env.TEST_DATABASE_URL ??
    (() => {
      const parsed = new URL(process.env.DATABASE_URL ?? '');
      parsed.pathname = '/sigil_test';
      return parsed.toString();
    })();
  if (!url.includes('test')) throw new Error(`Refusing to migrate a non-test database: ${url}`);
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: join(findRepoRoot(import.meta.dirname), 'packages/db'),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
