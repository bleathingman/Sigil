import 'server-only';
import { hash, verify } from '@node-rs/argon2';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { twoFactor } from 'better-auth/plugins';
import { getServerEnv } from '@sigil/config';
import { prepareAccountDeletion } from '@sigil/core/account';
import { isAppError } from '@sigil/core/errors';
import { newId, type IdKind } from '@sigil/core/ids';
import { emailTemplates, sendEmail } from '@sigil/core/mail';
import { consumeRateLimit } from '@sigil/core/rate-limit';
import { prisma } from '@sigil/db';
import { isCommonPassword } from './common-passwords';

const env = getServerEnv();

// OWASP-recommended argon2id parameters (19 MiB, 2 iterations, 1 lane).
const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

const MODEL_ID_KIND: Record<string, IdKind> = {
  user: 'user',
  session: 'session',
  account: 'account',
  verification: 'verification',
  twoFactor: 'twoFactor',
};

export const auth = betterAuth({
  appName: 'Sigil',
  baseURL: env.APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.APP_URL],
  database: prismaAdapter(prisma, { provider: 'postgresql' }),

  advanced: {
    cookiePrefix: 'sigil',
    useSecureCookies: env.NODE_ENV === 'production',
    database: {
      generateId: ({ model }) => newId(MODEL_ID_KIND[model] ?? 'request'),
    },
  },

  user: {
    additionalFields: {
      // input: false — these can never be set by the client during sign-up or profile updates.
      platformRole: { type: 'string', required: false, defaultValue: 'NONE', input: false },
      status: { type: 'string', required: false, defaultValue: 'ACTIVE', input: false },
    },
    deleteUser: {
      enabled: true,
      deleteTokenExpiresIn: 60 * 60,
      sendDeleteAccountVerification: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: 'Confirm account deletion',
          ...emailTemplates.deleteAccount(url),
        });
      },
      beforeDelete: async (user) => {
        try {
          await prepareAccountDeletion(user.id);
        } catch (error) {
          if (isAppError(error)) throw new APIError('BAD_REQUEST', { message: error.message });
          throw error;
        }
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days…
    updateAge: 60 * 60 * 24, // …sliding, refreshed at most once a day
    freshAge: 60 * 15, // sensitive auth operations need a sign-in within the last 15 minutes
  },

  verification: {
    // Store only SHA-256 hashes of email-verification / reset tokens.
    storeIdentifier: 'hashed',
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Confirm your email address',
        ...emailTemplates.verifyEmail(url),
      });
    },
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 30,
    password: {
      hash: (password) => hash(password, ARGON2_OPTIONS),
      verify: ({ hash: stored, password }) => verify(stored, password),
    },
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Reset your Sigil password',
        ...emailTemplates.resetPassword(url),
      });
    },
  },

  socialProviders:
    env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET
      ? {
          discord: {
            clientId: env.DISCORD_CLIENT_ID,
            clientSecret: env.DISCORD_CLIENT_SECRET,
          },
        }
      : {},

  account: {
    accountLinking: {
      // Linking Discord to an existing account requires being signed in to that account.
      // Never merge accounts automatically on matching email.
      enabled: true,
      disableImplicitLinking: true,
      trustedProviders: [],
      allowDifferentEmails: true,
    },
  },

  rateLimit: {
    enabled: env.RATE_LIMIT_ENABLED || env.NODE_ENV === 'production',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60 * 60, max: 10 },
      '/request-password-reset': { window: 60 * 60, max: 5 },
      '/send-verification-email': { window: 60 * 60, max: 5 },
      '/two-factor/verify-totp': { window: 60, max: 5 },
      '/two-factor/verify-backup-code': { window: 60, max: 5 },
      '/delete-user': { window: 60 * 60, max: 5 },
    },
    customStorage: {
      consume: async (key, rule) => {
        const result = await consumeRateLimit(`auth:${key}`, rule);
        return { allowed: result.allowed, retryAfter: result.retryAfter };
      },
    },
  },

  databaseHooks: {
    session: {
      create: {
        // Suspended accounts cannot start new sessions.
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { status: true },
          });
          if (!user || user.status !== 'ACTIVE') {
            throw new APIError('FORBIDDEN', { message: 'This account is suspended.' });
          }
        },
      },
    },
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Per-account login throttle on top of the per-IP rule, so distributed guessing against
      // one account is still slowed down. Progressive (window-based), never a permanent lockout.
      if (ctx.path === '/sign-in/email') {
        const email = bodyString(ctx.body, 'email')?.trim().toLowerCase() ?? '';
        if (email && (env.RATE_LIMIT_ENABLED || env.NODE_ENV === 'production')) {
          const result = await consumeRateLimit(`login:${email}`, { window: 15 * 60, max: 10 });
          if (!result.allowed) {
            throw new APIError('TOO_MANY_REQUESTS', {
              message: 'Too many sign-in attempts for this account. Try again later.',
            });
          }
        }
      }
      // Reject very common passwords on every endpoint that sets one.
      if (
        ctx.path === '/sign-up/email' ||
        ctx.path === '/reset-password' ||
        ctx.path === '/change-password'
      ) {
        const candidate = bodyString(ctx.body, 'password') ?? bodyString(ctx.body, 'newPassword');
        if (candidate !== undefined && isCommonPassword(candidate)) {
          throw new APIError('BAD_REQUEST', {
            message: 'This password is too common. Choose something harder to guess.',
          });
        }
      }
    }),
  },

  plugins: [
    twoFactor({
      issuer: 'Sigil',
      backupCodeOptions: { amount: 10, storeBackupCodes: 'encrypted' },
    }),
    // Must stay last: lets server actions set auth cookies.
    nextCookies(),
  ],
});

export type Auth = typeof auth;
export type AuthSession = typeof auth.$Infer.Session;

/** Reads a string field from an untyped request body without trusting its shape. */
function bodyString(body: unknown, key: string): string | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const value = (body as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : undefined;
}
