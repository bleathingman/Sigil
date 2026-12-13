'use server';
import { redirect } from 'next/navigation';
import { createWorkspace } from '@sigil/core/workspaces';
import { runAction, type ActionResult } from '@/server/action';
import { requireUser } from '@/server/session';
import { formText } from '@/lib/form';

export async function createWorkspaceAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  let slug = '';
  const result = await runAction(async () => {
    const ctx = await requireUser('/onboarding');
    ({ slug } = await createWorkspace(ctx, { name: formText(form, 'name') }));
    return null;
  });
  if (result.ok) redirect(`/w/${slug}`);
  return result;
}
