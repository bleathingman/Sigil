import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Prisma, prisma } from '@sigil/db';
import { recordAudit, userAudit } from './audit.ts';
import { authorize } from './authz.ts';
import type { UserContext, WorkspaceContext } from './context.ts';
import { AppError, errors } from './errors.ts';
import { encodeBase32, newId } from './ids.ts';
import { enforceRateLimit } from './rate-limit.ts';

/** Abuse guard, not a commercial quota: a person rarely needs more than a handful of workspaces. */
export const MAX_OWNED_WORKSPACES = 10;

export const workspaceNameSchema = z
  .string()
  .trim()
  .min(2, 'Use at least 2 characters.')
  .max(48, 'Use at most 48 characters.');

export const createWorkspaceInput = z.object({ name: workspaceNameSchema });
export const updateWorkspaceInput = z.object({ name: workspaceNameSchema });

const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'billing',
  'dashboard',
  'docs',
  'help',
  'new',
  'settings',
  'sigil',
  'support',
  'www',
]);

export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');
  return slug.length >= 2 ? slug : 'workspace';
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export async function createWorkspace(
  ctx: UserContext,
  rawInput: unknown,
): Promise<{ id: string; slug: string }> {
  if (!ctx.actor.emailVerified) throw errors.emailNotVerified();
  const input = createWorkspaceInput.parse(rawInput);
  await enforceRateLimit(`workspace-create:${ctx.actor.userId}`, { window: 86_400, max: 10 });

  const owned = await prisma.membership.count({
    where: { userId: ctx.actor.userId, role: 'OWNER' },
  });
  if (owned >= MAX_OWNED_WORKSPACES) {
    throw errors.conflict(`You can own at most ${MAX_OWNED_WORKSPACES} workspaces.`);
  }

  const plan = await prisma.plan.findFirst({
    where: { isDefault: true, isActive: true },
    select: { id: true },
  });
  if (!plan) {
    throw new AppError('INTERNAL', 'No default plan is configured. Run `pnpm db:seed`.');
  }

  const base = slugify(input.name);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate =
      attempt === 0 && !RESERVED_SLUGS.has(base)
        ? base
        : `${base.slice(0, 27)}-${encodeBase32(randomBytes(3)).slice(0, 4)}`;
    try {
      return await prisma.$transaction(async (tx) => {
        const workspace = await tx.workspace.create({
          data: {
            id: newId('workspace'),
            name: input.name,
            slug: candidate,
            planId: plan.id,
            createdById: ctx.actor.userId,
          },
        });
        await tx.membership.create({
          data: {
            id: newId('membership'),
            workspaceId: workspace.id,
            userId: ctx.actor.userId,
            role: 'OWNER',
          },
        });
        await recordAudit(
          tx,
          userAudit(ctx, {
            workspaceId: workspace.id,
            action: 'workspace.created',
            targetType: 'workspace',
            targetId: workspace.id,
            metadata: { name: workspace.name, slug: workspace.slug },
          }),
        );
        return { id: workspace.id, slug: workspace.slug };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw errors.conflict('Could not find a free workspace URL. Try a different name.');
}

export async function listUserWorkspaces(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    select: {
      role: true,
      workspace: { select: { id: true, slug: true, name: true, status: true } },
    },
  });
  return memberships.map((m) => ({ ...m.workspace, role: m.role }));
}

/**
 * The only way to obtain a WorkspaceContext. Returns NOT_FOUND (never FORBIDDEN) when the user is
 * not a member, so workspace existence is not revealed to outsiders.
 */
export async function resolveWorkspaceContext(
  ctx: UserContext,
  slug: string,
): Promise<WorkspaceContext> {
  if (typeof slug !== 'string' || !/^[a-z0-9-]{2,40}$/.test(slug))
    throw errors.notFound('Workspace');
  const membership = await prisma.membership.findFirst({
    where: { userId: ctx.actor.userId, workspace: { slug } },
    select: {
      id: true,
      role: true,
      workspace: { select: { id: true, slug: true, name: true, status: true } },
    },
  });
  if (!membership) throw errors.notFound('Workspace');
  return {
    ...ctx,
    workspace: membership.workspace,
    membership: { id: membership.id, role: membership.role },
  };
}

/** Mutations on suspended workspaces are refused; reads stay available so owners can export/inspect. */
export function assertWorkspaceActive(ctx: WorkspaceContext): void {
  if (ctx.workspace.status !== 'ACTIVE') {
    throw errors.forbidden('This workspace is suspended. Contact support.');
  }
}

export async function updateWorkspace(ctx: WorkspaceContext, rawInput: unknown): Promise<void> {
  authorize(ctx, 'workspace.update');
  assertWorkspaceActive(ctx);
  const input = updateWorkspaceInput.parse(rawInput);
  await prisma.$transaction(async (tx) => {
    await tx.workspace.update({ where: { id: ctx.workspace.id }, data: { name: input.name } });
    await recordAudit(
      tx,
      userAudit(ctx, {
        workspaceId: ctx.workspace.id,
        action: 'workspace.updated',
        targetType: 'workspace',
        targetId: ctx.workspace.id,
        metadata: { from: { name: ctx.workspace.name }, to: { name: input.name } },
      }),
    );
  });
}

/** Permanently deletes a workspace and everything in it. Requires typing the slug to confirm. */
export async function deleteWorkspace(ctx: WorkspaceContext, confirmation: string): Promise<void> {
  authorize(ctx, 'workspace.delete');
  if (confirmation.trim() !== ctx.workspace.slug) {
    throw errors.invalid('Type the workspace URL exactly to confirm.', { field: 'confirmation' });
  }
  await prisma.$transaction(async (tx) => {
    await tx.workspace.delete({ where: { id: ctx.workspace.id } });
    // Platform-level entry: the workspace's own audit trail is deleted with it.
    await recordAudit(
      tx,
      userAudit(ctx, {
        workspaceId: null,
        action: 'workspace.deleted',
        targetType: 'workspace',
        targetId: ctx.workspace.id,
        metadata: { slug: ctx.workspace.slug, name: ctx.workspace.name },
      }),
    );
  });
}
