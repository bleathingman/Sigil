import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

/**
 * Server-side environment. Every app validates this at boot and refuses to start on invalid values
 * (fail closed). Never import this from client components.
 */
export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

    /** Public origin of the web app, e.g. https://app.sigil.dev (no trailing slash). */
    APP_URL: z.url().transform((value) => value.replace(/\/+$/, '')),

    DATABASE_URL: z.url().refine((v) => v.startsWith('postgres'), 'must be a postgres:// URL'),
    REDIS_URL: z
      .url()
      .refine((v) => /^rediss?:\/\//.test(v), 'must be a redis:// or rediss:// URL'),

    /** Signs session cookies and encrypts auth secrets (TOTP). >= 32 random characters. */
    BETTER_AUTH_SECRET: z.string().min(32, 'must be at least 32 characters'),

    /** SMTP connection string, e.g. smtp://user:pass@smtp.example.com:587 */
    SMTP_URL: z.url().refine((v) => /^smtps?:\/\//.test(v), 'must be an smtp:// or smtps:// URL'),
    MAIL_FROM: z.string().min(3),

    /** Optional Discord OAuth. Both must be set to enable "Continue with Discord". */
    DISCORD_CLIENT_ID: z.string().min(1).optional(),
    DISCORD_CLIENT_SECRET: z.string().min(1).optional(),

    /** When true, the auth rate limiter is active (always forced on in production). */
    RATE_LIMIT_ENABLED: booleanString.default(true),
  })
  .superRefine((env, ctx) => {
    if (Boolean(env.DISCORD_CLIENT_ID) !== Boolean(env.DISCORD_CLIENT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['DISCORD_CLIENT_SECRET'],
        message: 'DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET must be set together',
      });
    }
    if (env.NODE_ENV === 'production') {
      // Plain http is only tolerated for a production build running on this machine (e2e tests).
      const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(env.APP_URL);
      if (!env.APP_URL.startsWith('https://') && !local) {
        ctx.addIssue({
          code: 'custom',
          path: ['APP_URL'],
          message: 'must use https in production',
        });
      }
      if (/change-me|example/i.test(env.BETTER_AUTH_SECRET)) {
        ctx.addIssue({
          code: 'custom',
          path: ['BETTER_AUTH_SECRET'],
          message: 'replace the example secret before deploying',
        });
      }
      if (!env.RATE_LIMIT_ENABLED) {
        ctx.addIssue({
          code: 'custom',
          path: ['RATE_LIMIT_ENABLED'],
          message: 'rate limiting cannot be disabled in production',
        });
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvValidationError extends Error {
  override name = 'EnvValidationError';
}

export function parseEnv<TSchema extends z.ZodType>(
  schema: TSchema,
  source: Record<string, string | undefined> = process.env,
): z.infer<TSchema> {
  // Treat empty strings as unset so `FOO=` in .env behaves like a missing variable.
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value !== ''),
  );
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    throw new EnvValidationError(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

let cached: ServerEnv | undefined;

/** Parsed, validated server environment (memoized). Throws on invalid configuration. */
export function getServerEnv(): ServerEnv {
  cached ??= parseEnv(serverEnvSchema);
  return cached;
}
