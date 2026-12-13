import { prisma } from '@sigil/db';
import { recordAudit } from './audit.ts';
import type { RequestMeta, UserContext } from './context.ts';
import { errors } from './errors.ts';

/**
 * Workspaces that block account deletion: the user is their only owner and other members remain.
 * Those members would be locked out, so ownership must be handed over first.
 */
export async function findDeletionBlockers(userId: string) {
  const owned = await prisma.membership.findMany({
    where: { userId, role: 'OWNER' },
    select: {
      workspace: {
        select: {
          id: true,
          name: true,
          slug: true,
          _count: { select: { memberships: true } },
          memberships: { where: { role: 'OWNER' }, select: { id: true } },
        },
      },
    },
  });
  return owned
    .map((m) => m.workspace)
    .filter((w) => w._count.memberships > 1 && w.memberships.length === 1)
    .map(({ id, name, slug }) => ({ id, name, slug }));
}

/**
 * Called right before the user row is deleted (Better Auth `beforeDelete`).
 * Deletes the workspaces where the user is the only member, then pseudonymizes the user's audit
 * entries so the history stays intact without keeping their email address.
 */
export async function prepareAccountDeletion(userId: string, meta?: RequestMeta): Promise<void> {
  const blockers = await findDeletionBlockers(userId);
  if (blockers.length > 0) {
    throw errors.conflict(
      `Transfer ownership of ${blockers.map((w) => w.name).join(', ')} before deleting your account.`,
    );
  }
  await prisma.$transaction(async (tx) => {
    const solo = await tx.workspace.findMany({
      where: {
        memberships: { every: { userId }, some: { userId } },
      },
      select: { id: true, slug: true },
    });
    if (solo.length > 0) {
      await tx.workspace.deleteMany({ where: { id: { in: solo.map((w) => w.id) } } });
    }
    await tx.auditLog.updateMany({
      where: { actorId: userId },
      data: { actorLabel: 'Deleted user' },
    });
    await recordAudit(tx, {
      actorType: 'USER',
      actorId: userId,
      actorLabel: 'Deleted user',
      action: 'account.deleted',
      targetType: 'user',
      targetId: userId,
      metadata: { deletedWorkspaces: solo.map((w) => w.slug) },
      ...(meta ? { meta } : {}),
    });
  });
}

/** Active browser sessions of a user. Tokens are never selected, so they cannot leak to the UI. */
export async function listUserSessions(userId: string) {
  return prisma.session.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, ipAddress: true, userAgent: true, createdAt: true, updatedAt: true },
  });
}

/** Signs out one of the user's own sessions. Other users' sessions are indistinguishable from missing ones. */
export async function revokeUserSession(ctx: UserContext, sessionId: string): Promise<void> {
  const deleted = await prisma.$transaction(async (tx) => {
    const result = await tx.session.deleteMany({
      where: { id: sessionId, userId: ctx.actor.userId },
    });
    if (result.count === 1) {
      await recordAudit(tx, {
        actorType: 'USER',
        actorId: ctx.actor.userId,
        actorLabel: ctx.actor.email,
        action: 'session.revoked',
        targetType: 'session',
        targetId: sessionId,
        meta: ctx.meta,
      });
    }
    return result.count;
  });
  if (deleted === 0) throw errors.notFound('Session');
}

/** Which sign-in methods a user has (providerId "credential" = password, "discord", …). */
export async function listSignInMethods(
  userId: string,
): Promise<{ providerId: string; accountId: string }[]> {
  return prisma.account.findMany({
    where: { userId },
    select: { providerId: true, accountId: true },
  });
}
