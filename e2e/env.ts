import { loadRootEnv } from '@sigil/config';

loadRootEnv(import.meta.dirname);

function testDatabaseUrl(): string {
  const parsed = new URL(
    process.env.DATABASE_URL ?? 'postgresql://sigil:sigil@localhost:5432/sigil',
  );
  parsed.pathname = '/sigil_test';
  return parsed.toString();
}

export const E2E_PORT = 3100;
export const E2E_BASE_URL = `http://127.0.0.1:${E2E_PORT}`;
export const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8025';

/** The e2e server is a production build pointed at the test database and Redis DB 1. */
export const E2E_ENV = {
  NODE_ENV: 'production',
  APP_URL: E2E_BASE_URL,
  DATABASE_URL: process.env.TEST_DATABASE_URL ?? testDatabaseUrl(),
  REDIS_URL: process.env.TEST_REDIS_URL ?? 'redis://localhost:6379/1',
} as const;
