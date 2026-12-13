import { z } from 'zod';
import { prisma } from '@sigil/db';
import { recordAudit, userAudit } from './audit.ts';
import { assignableRoles, authorize, WORKSPACE_ROLES } from './authz.ts';
import type { UserContext, WorkspaceContext } from './context.ts';
import { randomToken, sha256Hex } from './crypto.ts';
import { errors } from './errors.ts';
import { newId } from './ids.ts';
import { effectiveLimits, withinLimit } from './plans.ts';
import { enforceRateLimit } from './rate-limit.ts';
import { serializable } from './tx.ts';
import { assertWorkspaceActive } from './workspaces.ts';

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const createInvitationInput = z.object({
  email: z.email('Enter a valid email address.').trim().toLowerCase().max(254),
  role: z.enum(WORKSPACE_ROLES),
});

async function assertSeatAvailable(workspaceId: string, countPendingInvites: boolean) {
  const workspace = await prisma.workspace.findUniqueOrThrow({
    where: { id: workspaceId },
    select: { limitOverrides: true, plan: { select: { limits: true } } },
  });
  const limits = effectiveLimits(workspace.plan.limits, workspace.limitOverrides);
  const members = await prisma.membership.count({ where: { workspaceId } });
  const pending = countPendingInvites
    ? await prisma.invitation.count({
        where: { workspaceId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      })
    : 0;
  if (!withinLimit(limits.maxMembers, members + pending)) {
    throw errors.quotaExceeded('Your plan has no free member seats.', {
      limit: limits.maxMembers,
    });
  }
}

/**
 * Creates an invitation and returns the raw token. Only the SHA-256 of the token is stored; the
 * caller is responsible for emailing the link and must never log or persist the token.
 */
export async function createInvitation(
  ctx: WorkspaceContext,
  rawInput: unknown,
): Promise<{ invitationId: string; token: string; email: string; expiresAt: Date }> {
  authorize(ctx, 'members.manage');
  assertWorkspaceActive(ctx);
  const input = createInvitationInput.parse(rawInput);
  if (!assignableRoles(ctx.membership.role).includes(input.role)) {
    throw errors.forbidden('Your role cannot invite members with that role.');
  }
  await enforceRateLimit(`invite:${ctx.workspace.id}`, { window: 86_400, max: 50 });

  const existingMember = await prisma.membership.findFirst({
    where: { workspaceId: ctx.workspace.id, user: { email: input.email } },
    select: { id: true },
  });
  if (existingMember) throw errors.conflict('That person is already a member of this workspace.');

  // Re-inviting the same address replaces the previous pending invitation.
  await prisma.invitation.updateMany({
    where: { workspaceId: ctx.workspace.id, email: input.email, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await assertSeatAvailable(ctx.workspace.id, true);

  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);
  const invitation = await prisma.$transaction(async (tx) => {
    const created = await tx.invitation.create({
      data: {
        id: newId('invitation'),
        workspaceId: ctx.workspace.id,
        email: input.email,
        role: input.role,
        tokenHash: sha256Hex(token),
        invitedById: ctx.actor.userId,
        expiresAt,
      },
    });
    await recordAudit(
      tx,
      userAudit(ctx, {
        workspaceId: ctx.workspace.id,
        action: 'invitation.created',
        targetType: 'invitation',
        targetId: created.id,
        metadata: { email: input.email, role: input.role },
      }),
    );
    return created;
  });
  return { invitationId: invitation.id, token, email: input.email, expiresAt };
}

export async function listPendingInvitations(ctx: WorkspaceContext) {
  authorize(ctx, 'members.read');
  return prisma.invitation.findMany({
    where: {
      workspaceId: ctx.workspace.id,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
  });
}

export async function revokeInvitation(ctx: WorkspaceContext, invitationId: string): Promise<void> {
  authorize(ctx, 'members.manage');
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.invitation.updateMany({
      where: { id: invitationId, workspaceId: ctx.workspace.id, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (updated.count === 1) {
      await recordAudit(
        tx,
        userAudit(ctx, {
          workspaceId: ctx.workspace.id,
          action: 'invitation.revoked',
          targetType: 'invitation',
          targetId: invitationId,
        }),
      );
    }
    return updated.count;
  });
  if (result === 0) throw errors.notFound('Invitation');
}

export type InvitationState = 'pending' | 'expired' | 'accepted' | 'revoked';

/** Public preview for the accept page. Reveals nothing unless the caller holds the token. */
export async function getInvitationByToken(token: string) {
  if (typeof token !== 'string' || token.length < 32 || token.length > 64) return null;
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: sha256Hex(token) },
    select: {
      id: true,
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      revokedAt: true,
      workspace: { select: { name: true, slug: true } },
      invitedBy: { select: { name: true } },
    },
  });
  if (!invitation) return null;
  const state: InvitationState = invitation.revokedAt
    ? 'revoked'
    : invitation.acceptedAt
      ? 'accepted'
      : invitation.expiresAt <= new Date()
        ? 'expired'
        : 'pending';
  return { ...invitation, state };
}

export async function acceptInvitation(ctx: UserContext, token: string): Promise<{ slug: string }> {
  if (!ctx.actor.emailVerified) throw errors.emailNotVerified();
  const invitation = await getInvitationByToken(token);
  if (!invitation || invitation.state !== 'pending') {
    throw errors.notFound('Invitation');
  }
  if (invitation.email.toLowerCase() !== ctx.actor.email.toLowerCase()) {
    throw errors.forbidden(
      `This invitation was sent to ${invitation.email}. Sign in with that address to accept it.`,
    );
  }

  const workspace = await prisma.workspace.findUniqueOrThrow({
    where: { slug: invitation.workspace.slug },
    select: { id: true, slug: true },
  });

  const alreadyMember = await prisma.membership.findUnique({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: ctx.actor.userId } },
    select: { id: true },
  });
  if (!alreadyMember) await assertSeatAvailable(workspace.id, false);

  await serializable(async (tx) => {
    // Re-check inside the transaction so the same token can never be accepted twice.
    const claimed = await tx.invitation.updateMany({
      where: {
        id: invitation.id,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { acceptedAt: new Date() },
    });
    if (claimed.count !== 1) throw errors.notFound('Invitation');
    if (!alreadyMember) {
      await tx.membership.create({
        data: {
          id: newId('membership'),
          workspaceId: workspace.id,
          userId: ctx.actor.userId,
          role: invitation.role,
        },
      });
    }
    await recordAudit(
      tx,
      userAudit(ctx, {
        workspaceId: workspace.id,
        action: 'invitation.accepted',
        targetType: 'invitation',
        targetId: invitation.id,
        metadata: { role: invitation.role },
      }),
    );
  });
  return { slug: workspace.slug };
}
