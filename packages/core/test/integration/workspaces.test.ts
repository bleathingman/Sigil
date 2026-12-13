import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@sigil/db';
import { findDeletionBlockers, prepareAccountDeletion } from '../../src/account.ts';
import type { UserContext, WorkspaceContext } from '../../src/context.ts';
import { AppError } from '../../src/errors.ts';
import {
  acceptInvitation,
  createInvitation,
  getInvitationByToken,
  revokeInvitation,
} from '../../src/invitations.ts';
import { changeMemberRole, listMembers, removeMember } from '../../src/members.ts';
import { getWorkspaceOverview } from '../../src/overview.ts';
import {
  createWorkspace,
  deleteWorkspace,
  resolveWorkspaceContext,
  updateWorkspace,
} from '../../src/workspaces.ts';
import { createDefaultPlan, createUser, resetDatabase } from '../helpers.ts';

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toSatisfy(
    (error: unknown) => error instanceof AppError && error.code === code,
  );
}

async function workspaceFor(owner: UserContext, name = 'Acme Scripts'): Promise<WorkspaceContext> {
  const { slug } = await createWorkspace(owner, { name });
  return resolveWorkspaceContext(owner, slug);
}

/** Adds `user` to the workspace with `role` through the real invitation flow. */
async function addMember(
  ctx: WorkspaceContext,
  user: UserContext,
  role: string,
): Promise<WorkspaceContext> {
  const { token } = await createInvitation(ctx, { email: user.actor.email, role });
  await acceptInvitation(user, token);
  return resolveWorkspaceContext(user, ctx.workspace.slug);
}

beforeEach(async () => {
  await resetDatabase();
  await createDefaultPlan();
});

describe('workspace creation', () => {
  it('creates the workspace with the creator as owner, on the default plan, and audits it', async () => {
    const owner = await createUser();
    const ctx = await workspaceFor(owner);
    expect(ctx.membership.role).toBe('OWNER');
    expect(ctx.workspace.slug).toBe('acme-scripts');
    const audit = await prisma.auditLog.findMany({ where: { workspaceId: ctx.workspace.id } });
    expect(audit.map((a) => a.action)).toEqual(['workspace.created']);
    expect(audit[0]?.ipPrefix).toBe('203.0.113.0/24');
  });

  it('requires a verified email', async () => {
    const user = await createUser({ verified: false });
    await expectCode(createWorkspace(user, { name: 'Nope' }), 'EMAIL_NOT_VERIFIED');
  });

  it('validates the name', async () => {
    const user = await createUser();
    await expect(createWorkspace(user, { name: 'x' })).rejects.toThrow();
    await expect(createWorkspace(user, { name: 'x'.repeat(49) })).rejects.toThrow();
  });

  it('generates unique slugs for duplicate names and avoids reserved slugs', async () => {
    const a = await createUser();
    const b = await createUser();
    const first = await createWorkspace(a, { name: 'Same Name' });
    const second = await createWorkspace(b, { name: 'Same Name' });
    expect(first.slug).toBe('same-name');
    expect(second.slug).toMatch(/^same-name-[0-9a-z]{4}$/);
    const reserved = await createWorkspace(a, { name: 'Admin' });
    expect(reserved.slug).not.toBe('admin');
  });
});

describe('tenant isolation', () => {
  it('outsiders get NOT_FOUND, never FORBIDDEN, for another workspace', async () => {
    const owner = await createUser();
    const outsider = await createUser();
    const ctx = await workspaceFor(owner);
    await expectCode(resolveWorkspaceContext(outsider, ctx.workspace.slug), 'NOT_FOUND');
    await expectCode(resolveWorkspaceContext(outsider, 'does-not-exist'), 'NOT_FOUND');
    await expectCode(resolveWorkspaceContext(outsider, '../../etc'), 'NOT_FOUND');
  });

  it('cannot act on memberships or invitations of another workspace through its own context', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const aliceWs = await workspaceFor(alice, 'Alice WS');
    const bobWs = await workspaceFor(bob, 'Bob WS');
    const invite = await createInvitation(aliceWs, {
      email: 'someone@example.test',
      role: 'VIEWER',
    });

    // Bob is OWNER of his own workspace but targets Alice's ids.
    await expectCode(
      changeMemberRole(bobWs, { membershipId: aliceWs.membership.id, role: 'VIEWER' }),
      'NOT_FOUND',
    );
    await expectCode(removeMember(bobWs, aliceWs.membership.id), 'NOT_FOUND');
    await expectCode(revokeInvitation(bobWs, invite.invitationId), 'NOT_FOUND');
    expect((await listMembers(bobWs)).map((m) => m.user.email)).toEqual([bob.actor.email]);
  });
});

describe('roles and members', () => {
  it('enforces role permissions on workspace updates', async () => {
    const owner = await createUser();
    const viewer = await createUser();
    const ctx = await workspaceFor(owner);
    const viewerCtx = await addMember(ctx, viewer, 'VIEWER');
    await expectCode(updateWorkspace(viewerCtx, { name: 'Hijacked' }), 'FORBIDDEN');
    await updateWorkspace(ctx, { name: 'Renamed' });
    expect(
      (await prisma.workspace.findUniqueOrThrow({ where: { id: ctx.workspace.id } })).name,
    ).toBe('Renamed');
  });

  it('admins cannot promote to owner or touch owners', async () => {
    const owner = await createUser();
    const admin = await createUser();
    const dev = await createUser();
    const ctx = await workspaceFor(owner);
    const adminCtx = await addMember(ctx, admin, 'ADMIN');
    const devCtx = await addMember(ctx, dev, 'DEVELOPER');
    await expectCode(
      changeMemberRole(adminCtx, { membershipId: devCtx.membership.id, role: 'OWNER' }),
      'FORBIDDEN',
    );
    await expectCode(
      changeMemberRole(adminCtx, { membershipId: ctx.membership.id, role: 'VIEWER' }),
      'FORBIDDEN',
    );
    await expectCode(removeMember(adminCtx, ctx.membership.id), 'FORBIDDEN');
    await changeMemberRole(adminCtx, { membershipId: devCtx.membership.id, role: 'SUPPORT' });
    await expectCode(
      changeMemberRole(devCtx, { membershipId: adminCtx.membership.id, role: 'VIEWER' }),
      'FORBIDDEN',
    );
  });

  it('never leaves a workspace without an owner, even under concurrent demotions', async () => {
    const a = await createUser();
    const b = await createUser();
    const ctxA = await workspaceFor(a);
    const ctxB = await addMember(ctxA, b, 'OWNER');
    await expectCode(
      removeMember(ctxA, ctxA.membership.id).then(() => removeMember(ctxB, ctxB.membership.id)),
      'CONFLICT',
    );

    // Fresh pair of owners, demoting each other at the same time.
    await resetDatabase();
    await createDefaultPlan();
    const c = await createUser();
    const d = await createUser();
    const ctxC = await workspaceFor(c);
    const ctxD = await addMember(ctxC, d, 'OWNER');
    const results = await Promise.allSettled([
      changeMemberRole(ctxC, { membershipId: ctxD.membership.id, role: 'ADMIN' }),
      changeMemberRole(ctxD, { membershipId: ctxC.membership.id, role: 'ADMIN' }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const owners = await prisma.membership.count({
      where: { workspaceId: ctxC.workspace.id, role: 'OWNER' },
    });
    expect(owners).toBe(1);
  });

  it('records role changes in the audit log with redacted metadata', async () => {
    const owner = await createUser();
    const dev = await createUser();
    const ctx = await workspaceFor(owner);
    const devCtx = await addMember(ctx, dev, 'DEVELOPER');
    await changeMemberRole(ctx, { membershipId: devCtx.membership.id, role: 'VIEWER' });
    const overview = await getWorkspaceOverview(ctx);
    expect(overview.memberCount).toBe(2);
    expect(overview.recentActivity[0]?.action).toBe('member.role_changed');
    expect(overview.recentActivity[0]?.metadata).toMatchObject({ from: 'DEVELOPER', to: 'VIEWER' });
  });
});

describe('invitations', () => {
  it('stores only a hash of the token and accepts exactly once', async () => {
    const owner = await createUser();
    const invitee = await createUser();
    const ctx = await workspaceFor(owner);
    const { token, invitationId } = await createInvitation(ctx, {
      email: invitee.actor.email.toUpperCase(),
      role: 'DEVELOPER',
    });
    const stored = await prisma.invitation.findUniqueOrThrow({ where: { id: invitationId } });
    expect(stored.tokenHash).not.toContain(token);
    expect(stored.email).toBe(invitee.actor.email);

    const [first, second] = await Promise.allSettled([
      acceptInvitation(invitee, token),
      acceptInvitation(invitee, token),
    ]);
    expect([first.status, second.status].filter((s) => s === 'fulfilled')).toHaveLength(1);
    expect((await getInvitationByToken(token))?.state).toBe('accepted');
    expect(await prisma.membership.count({ where: { workspaceId: ctx.workspace.id } })).toBe(2);
  });

  it('only the invited address can accept', async () => {
    const owner = await createUser();
    const other = await createUser();
    const ctx = await workspaceFor(owner);
    const { token } = await createInvitation(ctx, {
      email: 'intended@example.test',
      role: 'VIEWER',
    });
    await expectCode(acceptInvitation(other, token), 'FORBIDDEN');
  });

  it('rejects revoked, expired and unknown tokens', async () => {
    const owner = await createUser();
    const invitee = await createUser();
    const ctx = await workspaceFor(owner);
    const revoked = await createInvitation(ctx, { email: invitee.actor.email, role: 'VIEWER' });
    await revokeInvitation(ctx, revoked.invitationId);
    await expectCode(acceptInvitation(invitee, revoked.token), 'NOT_FOUND');

    const expired = await createInvitation(ctx, { email: invitee.actor.email, role: 'VIEWER' });
    await prisma.invitation.update({
      where: { id: expired.invitationId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expectCode(acceptInvitation(invitee, expired.token), 'NOT_FOUND');
    await expectCode(acceptInvitation(invitee, 'x'.repeat(43)), 'NOT_FOUND');
  });

  it('enforces the plan member limit, counting pending invitations', async () => {
    const owner = await createUser();
    const ctx = await workspaceFor(owner); // TEST_LIMITS.maxMembers = 3
    await createInvitation(ctx, { email: 'one@example.test', role: 'VIEWER' });
    await createInvitation(ctx, { email: 'two@example.test', role: 'VIEWER' });
    await expectCode(
      createInvitation(ctx, { email: 'three@example.test', role: 'VIEWER' }),
      'QUOTA_EXCEEDED',
    );
  });

  it('prevents non-managers from inviting and admins from inviting owners', async () => {
    const owner = await createUser();
    const admin = await createUser();
    const viewer = await createUser();
    const ctx = await workspaceFor(owner);
    const adminCtx = await addMember(ctx, admin, 'ADMIN');
    const viewerCtx = await addMember(ctx, viewer, 'VIEWER');
    await expectCode(
      createInvitation(viewerCtx, { email: 'x@example.test', role: 'VIEWER' }),
      'FORBIDDEN',
    );
    await expectCode(
      createInvitation(adminCtx, { email: 'x@example.test', role: 'OWNER' }),
      'FORBIDDEN',
    );
  });
});

describe('account and workspace deletion', () => {
  it('blocks deleting an account that is the sole owner of a shared workspace', async () => {
    const owner = await createUser();
    const member = await createUser();
    const ctx = await workspaceFor(owner, 'Shared');
    await addMember(ctx, member, 'DEVELOPER');
    expect((await findDeletionBlockers(owner.actor.userId)).map((w) => w.name)).toEqual(['Shared']);
    await expectCode(prepareAccountDeletion(owner.actor.userId), 'CONFLICT');
  });

  it('deletes solo workspaces and pseudonymizes the audit trail', async () => {
    const owner = await createUser();
    const ctx = await workspaceFor(owner, 'Solo');
    await prepareAccountDeletion(owner.actor.userId);
    expect(await prisma.workspace.findUnique({ where: { id: ctx.workspace.id } })).toBeNull();
    const entries = await prisma.auditLog.findMany({ where: { actorId: owner.actor.userId } });
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.every((e) => e.actorLabel === 'Deleted user')).toBe(true);
  });

  it('deleting a workspace requires the owner role and the exact slug', async () => {
    const owner = await createUser();
    const admin = await createUser();
    const ctx = await workspaceFor(owner);
    const adminCtx = await addMember(ctx, admin, 'ADMIN');
    await expectCode(deleteWorkspace(adminCtx, ctx.workspace.slug), 'FORBIDDEN');
    await expectCode(deleteWorkspace(ctx, 'wrong'), 'INVALID_REQUEST');
    await deleteWorkspace(ctx, ctx.workspace.slug);
    expect(await prisma.workspace.count()).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: 'workspace.deleted' } })).toBe(1);
  });
});
