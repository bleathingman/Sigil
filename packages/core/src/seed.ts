/**
 * Idempotent seed: creates the initial plans and optionally promotes a super admin.
 * Plan values are starting data only — after the first run they are owned by the admin panel and
 * re-running the seed never overwrites them.
 *
 *   pnpm db:seed
 */
import { loadRootEnv } from '@sigil/config';

loadRootEnv(import.meta.dirname);

const { prisma } = await import('@sigil/db');
const { newId } = await import('./ids.ts');
const { planLimitsSchema } = await import('./plans.ts');

const MB = 1024 * 1024;

const plans = [
  {
    code: 'free',
    name: 'Free',
    description: 'For trying Sigil and small personal projects.',
    displayPriceMonthly: 0,
    isDefault: true,
    sortOrder: 0,
    features: ['1 service', '3 scripts', '500 active keys', 'Community support'],
    limits: {
      maxServices: 1,
      maxScripts: 3,
      maxIntegrations: 1,
      maxFlows: 1,
      maxMembers: 2,
      maxActiveKeys: 500,
      maxScriptBytes: 1 * MB,
      apiRequestsPerMonth: 10_000,
      apiRatePerMinute: 60,
      clientRatePerMinute: 600,
      analyticsRetentionDays: 14,
      advancedAnalytics: false,
      discordBot: true,
      obfuscationIntegration: false,
    },
  },
  {
    code: 'pro',
    name: 'Pro',
    description: 'For publishers with a growing user base.',
    displayPriceMonthly: 1500,
    isDefault: false,
    sortOrder: 1,
    features: [
      '10 services',
      '50 scripts',
      '50,000 active keys',
      'Advanced analytics',
      'Priority support',
    ],
    limits: {
      maxServices: 10,
      maxScripts: 50,
      maxIntegrations: 10,
      maxFlows: 10,
      maxMembers: 10,
      maxActiveKeys: 50_000,
      maxScriptBytes: 5 * MB,
      apiRequestsPerMonth: 1_000_000,
      apiRatePerMinute: 600,
      clientRatePerMinute: 6_000,
      analyticsRetentionDays: 90,
      advancedAnalytics: true,
      discordBot: true,
      obfuscationIntegration: true,
    },
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    description: 'Custom limits, permissions and dedicated support.',
    displayPriceMonthly: null,
    isDefault: false,
    sortOrder: 2,
    features: ['Custom quotas', 'Higher rate limits', 'Dedicated support', 'Custom integrations'],
    limits: {
      maxServices: null,
      maxScripts: null,
      maxIntegrations: null,
      maxFlows: null,
      maxMembers: null,
      maxActiveKeys: null,
      maxScriptBytes: 20 * MB,
      apiRequestsPerMonth: null,
      apiRatePerMinute: 3_000,
      clientRatePerMinute: 30_000,
      analyticsRetentionDays: 365,
      advancedAnalytics: true,
      discordBot: true,
      obfuscationIntegration: true,
    },
  },
];

for (const plan of plans) {
  const limits = planLimitsSchema.parse(plan.limits);
  const existing = await prisma.plan.findUnique({ where: { code: plan.code } });
  if (existing) {
    console.log(`plan ${plan.code}: exists, left unchanged`);
    continue;
  }
  await prisma.plan.create({ data: { id: newId('plan'), ...plan, limits } });
  console.log(`plan ${plan.code}: created`);
}

const adminEmail = process.env.SEED_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
if (adminEmail) {
  const user = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!user) {
    console.log(
      `SEED_SUPER_ADMIN_EMAIL: no account for ${adminEmail} yet — sign up first, then re-run.`,
    );
  } else if (!user.emailVerified) {
    console.log(
      `SEED_SUPER_ADMIN_EMAIL: ${adminEmail} has not verified their email — not promoted.`,
    );
  } else if (user.platformRole !== 'SUPER_ADMIN') {
    await prisma.user.update({ where: { id: user.id }, data: { platformRole: 'SUPER_ADMIN' } });
    console.log(`SEED_SUPER_ADMIN_EMAIL: ${adminEmail} promoted to SUPER_ADMIN`);
  }
}

await prisma.$disconnect();
