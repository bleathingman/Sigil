'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getServerEnv } from '@sigil/config';
import { AppError } from '@sigil/core/errors';
import { createInvitation, revokeInvitation } from '@sigil/core/invitations';
import { emailTemplates, sendEmail } from '@sigil/core/mail';
import { changeMemberRole, removeMember } from '@sigil/core/members';
import { deleteWorkspace, updateWorkspace } from '@sigil/core/workspaces';
import { runAction, type ActionResult } from '@/server/action';
import { getSession, requireWorkspace } from '@/server/session';
import { formText } from '@/lib/form';

// Every action re-resolves the workspace from the slug and re-checks membership + role in core.
// Bound arguments (slug, ids) come from the client and are treated as untrusted input.

export async function updateWorkspaceAction(
  slug: string,
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const result = await runAction(async () => {
    const ctx = await requireWorkspace(slug);
    await updateWorkspace(ctx, { name: formText(form, 'name') });
    return null;
  });
  if (result.ok) revalidatePath(`/w/${slug}`, 'layout');
  return result;
}

export async function inviteMemberAction(
  slug: string,
  _prev: ActionResult<{ email: string }> | null,
  form: FormData,
): Promise<ActionResult<{ email: string }>> {
  const result = await runAction(async () => {
    const ctx = await requireWorkspace(slug);
    const invitation = await createInvitation(ctx, {
      email: formText(form, 'email'),
      role: form.get('role'),
    });
    const session = await getSession();
    const url = `${getServerEnv().APP_URL}/invite/${invitation.token}`;
    try {
      await sendEmail({
        to: invitation.email,
        subject: `You're invited to ${ctx.workspace.name} on Sigil`,
        ...emailTemplates.invitation({
          workspaceName: ctx.workspace.name,
          inviterName: session?.user.name || ctx.actor.email,
          role: formText(form, 'role'),
          url,
        }),
      });
    } catch {
      // Do not leave a live invitation nobody received.
      await revokeInvitation(ctx, invitation.invitationId);
      throw new AppError('INTERNAL', 'The invitation email could not be sent. Please try again.');
    }
    return { email: invitation.email };
  });
  revalidatePath(`/w/${slug}/settings`);
  return result;
}

export async function revokeInvitationAction(
  slug: string,
  invitationId: string,
): Promise<ActionResult> {
  const result = await runAction(async () => {
    await revokeInvitation(await requireWorkspace(slug), invitationId);
    return null;
  });
  revalidatePath(`/w/${slug}/settings`);
  return result;
}

export async function changeRoleAction(
  slug: string,
  membershipId: string,
  role: string,
): Promise<ActionResult> {
  const result = await runAction(async () => {
    await changeMemberRole(await requireWorkspace(slug), { membershipId, role });
    return null;
  });
  revalidatePath(`/w/${slug}`, 'layout');
  return result;
}

export async function removeMemberAction(
  slug: string,
  membershipId: string,
): Promise<ActionResult> {
  let leftSelf = false;
  const result = await runAction(async () => {
    const ctx = await requireWorkspace(slug);
    leftSelf = ctx.membership.id === membershipId;
    await removeMember(ctx, membershipId);
    return null;
  });
  if (result.ok && leftSelf) redirect('/dashboard');
  revalidatePath(`/w/${slug}`, 'layout');
  return result;
}

export async function deleteWorkspaceAction(
  slug: string,
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const result = await runAction(async () => {
    await deleteWorkspace(await requireWorkspace(slug), formText(form, 'confirmation'));
    return null;
  });
  if (result.ok) redirect('/dashboard');
  return result;
}
