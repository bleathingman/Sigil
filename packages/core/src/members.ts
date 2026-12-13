import { z } from 'zod';
import { prisma, type WorkspaceRole } from '@sigil/db';
import { recordAudit, userAudit } from './audit.ts';
import { assignableRoles, authorize, canManageMemberWithRole, WORKSPACE_ROLES } from './authz.ts';
import type { WorkspaceContext } from './context.ts';
import { errors } from './errors.ts';
import { serializable } from './tx.ts';
import { assertWorkspaceActive } from './workspaces.ts';

export const changeRoleInput = z.object({
  membershipId: z.string().min(1).max(64),
  role: z.enum(WORKSPACE_ROLES),
});

export async function listMembers(ctx: WorkspaceContext) {
  authorize(ctx, 'members.read');
  return prisma.membership.findMany({
    where: { workspaceId: ctx.workspace.id },
    orderBy: [{ createdAt: 'asc' }],
    select: {
      id: true,
      role: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true, image: true } },
    },
  });
}

async function loadMember(ctx: WorkspaceContext, membershipId: string) {
  const member = await prisma.membership.findFirst({
    where: { id: membershipId, workspaceId: ctx.workspace.id },
    select: { id: true, role: true, userId: true, user: { select: { email: true } } },
  });
  if (!member) throw errors.notFound('Member');
  return member;
}

const LAST_OWNER_MESSAGE =
  'A workspace needs at least one owner. Make someone else an owner first.';

export async function changeMemberRole(ctx: WorkspaceContext, rawInput: unknown): Promise<void> {
  authorize(ctx, 'members.manage');
  assertWorkspaceActive(ctx);
  const input = changeRoleInput.parse(rawInput);
  const target = await loadMember(ctx, input.membershipId);
  if (target.role === input.role) return;
  if (
    !canManageMemberWithRole(ctx.membership.role, target.role) ||
    !assignableRoles(ctx.membership.role).includes(input.role)
  ) {
    throw errors.forbidden('Your role cannot make this change.');
  }

  // Serializable so two concurrent demotions can never leave the workspace without an owner.
  await serializable(async (tx) => {
    if (target.role === 'OWNER') {
      const owners = await tx.membership.count({
        where: { workspaceId: ctx.workspace.id, role: 'OWNER' },
      });
      if (owners <= 1) throw errors.conflict(LAST_OWNER_MESSAGE);
    }
    await tx.membership.update({ where: { id: target.id }, data: { role: input.role } });
    await recordAudit(
      tx,
      userAudit(ctx, {
        workspaceId: ctx.workspace.id,
        action: 'member.role_changed',
        targetType: 'membership',
        targetId: target.id,
        metadata: { email: target.user.email, from: target.role, to: input.role },
      }),
    );
  });
}

/** Removes a member. Removing yourself is "leave" and is allowed for every role except the last owner. */
export async function removeMember(ctx: WorkspaceContext, membershipId: string): Promise<void> {
  const target = await loadMember(ctx, membershipId);
  const isSelf = target.userId === ctx.actor.userId;
  if (!isSelf) {
    authorize(ctx, 'members.manage');
    assertWorkspaceActive(ctx);
    if (!canManageMemberWithRole(ctx.membership.role, target.role)) {
      throw errors.forbidden('Your role cannot remove this member.');
    }
  }

  await serializable(async (tx) => {
    if (target.role === 'OWNER') {
      const owners = await tx.membership.count({
        where: { workspaceId: ctx.workspace.id, role: 'OWNER' },
      });
      if (owners <= 1) throw errors.conflict(LAST_OWNER_MESSAGE);
    }
    await tx.membership.delete({ where: { id: target.id } });
    await recordAudit(
      tx,
      userAudit(ctx, {
        workspaceId: ctx.workspace.id,
        action: isSelf ? 'member.left' : 'member.removed',
        targetType: 'membership',
        targetId: target.id,
        metadata: { email: target.user.email, role: target.role },
      }),
    );
  });
}

export function roleLabel(role: WorkspaceRole): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}
