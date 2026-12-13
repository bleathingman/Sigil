import { redirect } from 'next/navigation';
import { listUserWorkspaces } from '@sigil/core/workspaces';
import { requireUser } from '@/server/session';

/** Entry point after sign-in: the user's first workspace, or onboarding when they have none. */
export default async function DashboardRedirect() {
  const ctx = await requireUser('/dashboard');
  const workspaces = await listUserWorkspaces(ctx.actor.userId);
  const first = workspaces[0];
  redirect(first ? `/w/${first.slug}` : '/onboarding');
}
