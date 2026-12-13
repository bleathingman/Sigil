import { loadRootEnv } from '@sigil/config';

loadRootEnv(import.meta.dirname);
// Tests always run against the dedicated test database, never the development one.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? deriveTestUrl(process.env.DATABASE_URL);
process.env.NODE_ENV = 'test';

function deriveTestUrl(url: string | undefined): string {
  if (!url) throw new Error('DATABASE_URL is not set');
  const parsed = new URL(url);
  parsed.pathname = '/sigil_test';
  return parsed.toString();
}
