import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Walks up from `start` until it finds the monorepo root (the directory containing pnpm-workspace.yaml). */
export function findRepoRoot(start: string = process.cwd()): string {
  let dir = start;
  for (;;) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) throw new Error(`Could not find the repository root above ${start}`);
    dir = parent;
  }
}

/**
 * Loads the repository-level `.env` file (if present) into `process.env`.
 * Values already present in the environment are never overwritten, so real
 * deployment environments always win over the file.
 */
export function loadRootEnv(start?: string): void {
  const file = join(findRepoRoot(start), '.env');
  if (existsSync(file)) process.loadEnvFile(file);
}
