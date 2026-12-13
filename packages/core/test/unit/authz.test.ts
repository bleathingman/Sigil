import { describe, expect, it } from 'vitest';
import {
  assignableRoles,
  authorize,
  canManageMemberWithRole,
  platformRoleHas,
  PLATFORM_PERMISSIONS,
  roleHas,
  WORKSPACE_PERMISSIONS,
  WORKSPACE_ROLES,
  type WorkspacePermission,
} from '../../src/authz.ts';
import type { WorkspaceContext } from '../../src/context.ts';
import { AppError } from '../../src/errors.ts';

/** Expected matrix, written out independently of the implementation (ARCHITECTURE §7.2). */
const EXPECTED: Record<WorkspacePermission, string> = {
  'workspace.read': 'OADSV',
  'workspace.update': 'OA',
  'workspace.delete': 'O',
  'billing.manage': 'O',
  'members.read': 'OADSV',
  'members.manage': 'OA',
  'apiTokens.manage': 'OA',
  'integrations.manage': 'OA',
  'discord.manage': 'OA',
  'audit.read': 'OA',
  'services.read': 'OADSV',
  'services.write': 'OAD',
  'scripts.read': 'OADSV',
  'scripts.write': 'OAD',
  'flows.read': 'OADSV',
  'flows.write': 'OAD',
  'tiers.write': 'OAD',
  'keys.read': 'OADSV',
  'keys.write': 'OAD',
  'devices.ban': 'OAD',
  'keys.resetDevice': 'OADS',
  'sessions.read': 'OADSV',
  'sessions.terminate': 'OADS',
  'endUsers.read': 'OADSV',
  'endUsers.write': 'OADS',
  'analytics.read': 'OADSV',
};
const LETTER = { OWNER: 'O', ADMIN: 'A', DEVELOPER: 'D', SUPPORT: 'S', VIEWER: 'V' } as const;

function ctx(role: (typeof WORKSPACE_ROLES)[number]): WorkspaceContext {
  return {
    actor: {
      type: 'user',
      userId: 'usr_x',
      email: 'x@example.test',
      emailVerified: true,
      platformRole: 'NONE',
    },
    meta: { requestId: 'req_x', ip: null, userAgent: null },
    workspace: { id: 'ws_x', slug: 'x', name: 'X', status: 'ACTIVE' },
    membership: { id: 'mem_x', role },
  };
}

describe('workspace permission matrix', () => {
  it('covers exactly the expected permissions', () => {
    expect(Object.keys(WORKSPACE_PERMISSIONS).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const [permission, letters] of Object.entries(EXPECTED) as [WorkspacePermission, string][]) {
    for (const role of WORKSPACE_ROLES) {
      const allowed = letters.includes(LETTER[role]);
      it(`${role} ${allowed ? 'can' : 'cannot'} ${permission}`, () => {
        expect(roleHas(role, permission)).toBe(allowed);
        if (allowed) expect(() => authorize(ctx(role), permission)).not.toThrow();
        else expect(() => authorize(ctx(role), permission)).toThrow(AppError);
      });
    }
  }
});

describe('member management rules', () => {
  it('only owners can grant OWNER', () => {
    expect(assignableRoles('OWNER')).toContain('OWNER');
    expect(assignableRoles('ADMIN')).not.toContain('OWNER');
    expect(assignableRoles('DEVELOPER')).toEqual([]);
    expect(assignableRoles('SUPPORT')).toEqual([]);
    expect(assignableRoles('VIEWER')).toEqual([]);
  });

  it('admins cannot manage owners', () => {
    expect(canManageMemberWithRole('ADMIN', 'OWNER')).toBe(false);
    expect(canManageMemberWithRole('ADMIN', 'ADMIN')).toBe(true);
    expect(canManageMemberWithRole('OWNER', 'OWNER')).toBe(true);
    expect(canManageMemberWithRole('DEVELOPER', 'VIEWER')).toBe(false);
  });
});

describe('platform roles', () => {
  it('ranks NONE < SUPPORT < ADMIN < SUPER_ADMIN', () => {
    for (const permission of Object.keys(
      PLATFORM_PERMISSIONS,
    ) as (keyof typeof PLATFORM_PERMISSIONS)[]) {
      expect(platformRoleHas('NONE', permission)).toBe(false);
      expect(platformRoleHas('SUPER_ADMIN', permission)).toBe(true);
    }
    expect(platformRoleHas('SUPPORT', 'platform.users.read')).toBe(true);
    expect(platformRoleHas('SUPPORT', 'platform.users.manage')).toBe(false);
    expect(platformRoleHas('ADMIN', 'platform.plans.manage')).toBe(true);
    expect(platformRoleHas('ADMIN', 'platform.staff.manage')).toBe(false);
  });
});
