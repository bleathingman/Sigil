import { prisma } from '@sigil/db';
import type { UserContext } from '../src/context.ts';
import { newId } from '../src/ids.ts';
import { planLimitsSchema } from '../src/plans.ts';

/** Wipes every table (test database only). */
export async function resetDatabase(): Promise<void> {
  if (!process.env.DATABASE_URL?.includes('test'))
    throw new Error('resetDatabase on non-test database');
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE audit_logs, invitations, memberships, workspaces, plans, two_factors, verifications, accounts, sessions, users CASCADE',
  );
}

export const TEST_LIMITS = planLimitsSchema.parse({
  maxServices: 1,
  maxScripts: 3,
  maxIntegrations: 1,
  maxFlows: 1,
  maxMembers: 3,
  maxActiveKeys: 100,
  maxScriptBytes: 1024,
  apiRequestsPerMonth: 1000,
  apiRatePerMinute: 60,
  clientRatePerMinute: 600,
  analyticsRetentionDays: 14,
  advancedAnalytics: false,
  discordBot: true,
  obfuscationIntegration: false,
});

export async function createDefaultPlan() {
  return prisma.plan.create({
    data: {
      id: newId('plan'),
      code: `test-${newId('plan').slice(-6)}`,
      name: 'Test',
      description: 'Test plan',
      limits: TEST_LIMITS,
      features: [],
      isDefault: true,
    },
  });
}

let counter = 0;

export async function createUser(
  options: { verified?: boolean; email?: string } = {},
): Promise<UserContext> {
  counter += 1;
  const email = options.email ?? `user${counter}-${Date.now()}@example.test`;
  const user = await prisma.user.create({
    data: {
      id: newId('user'),
      name: `User ${counter}`,
      email,
      emailVerified: options.verified ?? true,
    },
  });
  return {
    actor: {
      type: 'user',
      userId: user.id,
      email: user.email,
      emailVerified: user.emailVerified,
      platformRole: user.platformRole,
    },
    meta: { requestId: newId('request'), ip: '203.0.113.7', userAgent: 'vitest' },
  };
}
