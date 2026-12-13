'use server';
import { redirect } from 'next/navigation';
import { acceptInvitation } from '@sigil/core/invitations';
import { runAction, type ActionResult } from '@/server/action';
import { requireUser } from '@/server/session';

export async function acceptInvitationAction(token: string): Promise<ActionResult> {
  let slug = '';
  const result = await runAction(async () => {
    const ctx = await requireUser(`/invite/${token}`);
    ({ slug } = await acceptInvitation(ctx, token));
    return null;
  });
  if (result.ok) redirect(`/w/${slug}`);
  return result;
}
