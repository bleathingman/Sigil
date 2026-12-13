import type { PlatformRole, WorkspaceRole } from '@sigil/db';
import { errors } from './errors.ts';
import type { WorkspaceContext } from './context.ts';

export const WORKSPACE_ROLES = [
  'OWNER',
  'ADMIN',
  'DEVELOPER',
  'SUPPORT',
  'VIEWER',
] as const satisfies readonly WorkspaceRole[];

const ALL: readonly WorkspaceRole[] = WORKSPACE_ROLES;
const OWNER_ONLY: readonly WorkspaceRole[] = ['OWNER'];
const MANAGERS: readonly WorkspaceRole[] = ['OWNER', 'ADMIN'];
const BUILDERS: readonly WorkspaceRole[] = ['OWNER', 'ADMIN', 'DEVELOPER'];
const OPERATORS: readonly WorkspaceRole[] = ['OWNER', 'ADMIN', 'DEVELOPER', 'SUPPORT'];

/**
 * The single source of truth for workspace permissions (ARCHITECTURE §7.2).
 * Every core service calls `authorize()` with one of these before touching data.
 */
export const WORKSPACE_PERMISSIONS = {
  'workspace.read': ALL,
  'workspace.update': MANAGERS,
  'workspace.delete': OWNER_ONLY,
  'billing.manage': OWNER_ONLY,

  'members.read': ALL,
  'members.manage': MANAGERS,
  'apiTokens.manage': MANAGERS,
  'integrations.manage': MANAGERS,
  'discord.manage': MANAGERS,
  'audit.read': MANAGERS,

  'services.read': ALL,
  'services.write': BUILDERS,
  'scripts.read': ALL,
  'scripts.write': BUILDERS,
  'flows.read': ALL,
  'flows.write': BUILDERS,
  'tiers.write': BUILDERS,
  'keys.read': ALL,
  'keys.write': BUILDERS,
  'devices.ban': BUILDERS,
  'keys.resetDevice': OPERATORS,
  'sessions.read': ALL,
  'sessions.terminate': OPERATORS,
  'endUsers.read': ALL,
  'endUsers.write': OPERATORS,
  'analytics.read': ALL,
} as const satisfies Record<string, readonly WorkspaceRole[]>;

export type WorkspacePermission = keyof typeof WORKSPACE_PERMISSIONS;

export function roleHas(role: WorkspaceRole, permission: WorkspacePermission): boolean {
  const allowed: readonly WorkspaceRole[] = WORKSPACE_PERMISSIONS[permission];
  return allowed.includes(role);
}

/** Throws FORBIDDEN unless the context's member role grants `permission`. */
export function authorize(ctx: WorkspaceContext, permission: WorkspacePermission): void {
  if (!roleHas(ctx.membership.role, permission)) throw errors.forbidden();
}

/**
 * Which roles an actor may grant. Owners may grant anything (including OWNER);
 * admins may grant any role below OWNER; nobody else manages members.
 */
export function assignableRoles(actorRole: WorkspaceRole): WorkspaceRole[] {
  if (actorRole === 'OWNER') return [...WORKSPACE_ROLES];
  if (actorRole === 'ADMIN') return ['ADMIN', 'DEVELOPER', 'SUPPORT', 'VIEWER'];
  return [];
}

/** Whether an actor may change or remove a member who currently holds `targetRole`. */
export function canManageMemberWithRole(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole,
): boolean {
  if (actorRole === 'OWNER') return true;
  if (actorRole === 'ADMIN') return targetRole !== 'OWNER';
  return false;
}

// ─── Platform (staff) permissions ────────────────────────────────────────────

const PLATFORM_RANK: Record<PlatformRole, number> = {
  NONE: 0,
  SUPPORT: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};

export const PLATFORM_PERMISSIONS = {
  'platform.access': 'SUPPORT',
  'platform.users.read': 'SUPPORT',
  'platform.audit.read': 'SUPPORT',
  'platform.users.manage': 'ADMIN',
  'platform.workspaces.manage': 'ADMIN',
  'platform.plans.manage': 'ADMIN',
  'platform.staff.manage': 'SUPER_ADMIN',
  'platform.settings.manage': 'SUPER_ADMIN',
} as const satisfies Record<string, Exclude<PlatformRole, 'NONE'>>;

export type PlatformPermission = keyof typeof PLATFORM_PERMISSIONS;

export function platformRoleHas(role: PlatformRole, permission: PlatformPermission): boolean {
  return PLATFORM_RANK[role] >= PLATFORM_RANK[PLATFORM_PERMISSIONS[permission]];
}
