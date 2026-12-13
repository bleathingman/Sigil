import 'server-only';
import { cache } from 'react';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import type { PlatformRole } from '@sigil/db';
import type { UserContext, WorkspaceContext } from '@sigil/core/context';
import { isAppError } from '@sigil/core/errors';
import { resolveWorkspaceContext } from '@sigil/core/workspaces';
import { auth } from './auth';
import { getRequestMeta } from './request';

/** The current Better Auth session (deduplicated per request). */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

function safeNext(path: string | undefined): string {
  return path && path.startsWith('/') && !path.startsWith('//') ? path : '/dashboard';
}

export function signInUrl(next?: string): string {
  return `/sign-in?next=${encodeURIComponent(safeNext(next))}`;
}

/** Requires a signed-in, active user. Redirects to sign-in otherwise. */
export const requireUser = cache(async (nextPath?: string): Promise<UserContext> => {
  const session = await getSession();
  if (!session) redirect(signInUrl(nextPath));
  if (session.user.status !== 'ACTIVE') redirect('/sign-in?error=suspended');
  return {
    actor: {
      type: 'user',
      userId: session.user.id,
      email: session.user.email,
      emailVerified: session.user.emailVerified,
      platformRole: (session.user.platformRole ?? 'NONE') as PlatformRole,
    },
    meta: await getRequestMeta(),
  };
});

/** Requires membership of the workspace. Non-members get a 404, never a hint that it exists. */
export const requireWorkspace = cache(async (slug: string): Promise<WorkspaceContext> => {
  const ctx = await requireUser(`/w/${slug}`);
  try {
    return await resolveWorkspaceContext(ctx, slug);
  } catch (error) {
    if (isAppError(error) && error.code === 'NOT_FOUND') notFound();
    throw error;
  }
});

export { safeNext };
