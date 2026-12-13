import { prisma } from '@sigil/db';

/** Plans shown on the public pricing section (admin-controlled via isPublic / isActive / sortOrder). */
export async function listPublicPlans() {
  return prisma.plan.findMany({
    where: { isPublic: true, isActive: true },
    orderBy: { sortOrder: 'asc' },
    select: {
      code: true,
      name: true,
      description: true,
      displayPriceMonthly: true,
      currency: true,
      features: true,
      isDefault: true,
    },
  });
}
