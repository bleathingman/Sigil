import { prisma } from '@sigil/db';
import { authorize } from './authz.ts';
import type { WorkspaceContext } from './context.ts';

/**
 * Dashboard overview for the workspace. Every number comes from the database.
 * Licensing metrics (scripts, keys, executions) are added with their tables in Phase 2.
 */
export async function getWorkspaceOverview(ctx: WorkspaceContext) {
  authorize(ctx, 'workspace.read');
  const workspaceId = ctx.workspace.id;
  const [memberCount, pendingInvitations, recentActivity, workspace] = await Promise.all([
    prisma.membership.count({ where: { workspaceId } }),
    prisma.invitation.count({
      where: { workspaceId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    }),
    prisma.auditLog.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: { id: true, action: true, actorLabel: true, createdAt: true, metadata: true },
    }),
    prisma.workspace.findUniqueOrThrow({
      where: { id: workspaceId },
      select: { createdAt: true, plan: { select: { name: true } } },
    }),
  ]);
  return {
    memberCount,
    pendingInvitations,
    recentActivity,
    planName: workspace.plan.name,
    createdAt: workspace.createdAt,
  };
}
