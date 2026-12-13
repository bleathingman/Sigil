import type { PlatformRole, WorkspaceRole, WorkspaceStatus } from '@sigil/db';

/** Request metadata carried through every core call for audit logging and rate limiting. */
export interface RequestMeta {
  requestId: string;
  ip: string | null;
  userAgent: string | null;
}

/** An authenticated platform user. Built by the web app / API from a verified session. */
export interface UserActor {
  type: 'user';
  userId: string;
  email: string;
  emailVerified: boolean;
  platformRole: PlatformRole;
}

export interface UserContext {
  actor: UserActor;
  meta: RequestMeta;
}

/** A user acting inside a workspace they are a member of. Only `resolveWorkspaceContext` creates these. */
export interface WorkspaceContext extends UserContext {
  workspace: { id: string; slug: string; name: string; status: WorkspaceStatus };
  membership: { id: string; role: WorkspaceRole };
}
