import { describe, expect, it } from 'vitest';
import { EnvValidationError, parseEnv, serverEnvSchema } from '../src/env';

const base = {
  NODE_ENV: 'development',
  APP_URL: 'http://localhost:3000/',
  DATABASE_URL: 'postgresql://sigil:sigil@localhost:5432/sigil',
  REDIS_URL: 'redis://localhost:6379',
  BETTER_AUTH_SECRET: 'x'.repeat(48),
  SMTP_URL: 'smtp://localhost:1025',
  MAIL_FROM: 'Sigil <no-reply@sigil.local>',
};
const prod = { ...base, NODE_ENV: 'production', APP_URL: 'https://app.sigil.dev' };

const parse = (overrides: Record<string, string | undefined>) =>
  parseEnv(serverEnvSchema, { ...base, ...overrides });

describe('serverEnvSchema', () => {
  it('parses a valid development environment and applies defaults', () => {
    const env = parse({});
    expect(env.APP_URL).toBe('http://localhost:3000');
    expect(env.RATE_LIMIT_ENABLED).toBe(true);
    expect(env.LOG_LEVEL).toBe('info');
  });

  it('treats empty strings as unset', () => {
    expect(
      parse({ DISCORD_CLIENT_ID: '', DISCORD_CLIENT_SECRET: '' }).DISCORD_CLIENT_ID,
    ).toBeUndefined();
  });

  it.each([
    ['short secret', { BETTER_AUTH_SECRET: 'too-short' }],
    ['non-postgres database', { DATABASE_URL: 'mysql://localhost/sigil' }],
    ['non-redis cache', { REDIS_URL: 'http://localhost:6379' }],
    ['non-smtp mail', { SMTP_URL: 'http://localhost:1025' }],
    ['half-configured Discord', { DISCORD_CLIENT_ID: 'abc' }],
    ['missing APP_URL', { APP_URL: undefined }],
  ])('rejects %s', (_label, overrides) => {
    expect(() => parse(overrides)).toThrow(EnvValidationError);
  });

  it('never echoes secret values in validation errors', () => {
    const secret = 'super-secret-value';
    try {
      parse({ BETTER_AUTH_SECRET: secret });
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
    }
  });

  describe('production', () => {
    it('accepts a hardened configuration', () => {
      expect(parseEnv(serverEnvSchema, prod).NODE_ENV).toBe('production');
    });

    it('requires https except for a local loopback origin', () => {
      expect(() => parseEnv(serverEnvSchema, { ...prod, APP_URL: 'http://app.sigil.dev' })).toThrow(
        /https/,
      );
      expect(() =>
        parseEnv(serverEnvSchema, { ...prod, APP_URL: 'http://localhost.evil.test' }),
      ).toThrow(/https/);
      expect(parseEnv(serverEnvSchema, { ...prod, APP_URL: 'http://127.0.0.1:3100' }).APP_URL).toBe(
        'http://127.0.0.1:3100',
      );
    });

    it('refuses the example secret', () => {
      expect(() =>
        parseEnv(serverEnvSchema, {
          ...prod,
          BETTER_AUTH_SECRET: 'change-me-change-me-change-me-change-me',
        }),
      ).toThrow(/example secret/);
    });

    it('refuses to disable rate limiting', () => {
      expect(() => parseEnv(serverEnvSchema, { ...prod, RATE_LIMIT_ENABLED: 'false' })).toThrow(
        /rate limiting/,
      );
    });
  });
});
