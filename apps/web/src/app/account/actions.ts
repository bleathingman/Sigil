'use server';
import { revalidatePath } from 'next/cache';
import { revokeUserSession } from '@sigil/core/account';
import { runAction, type ActionResult } from '@/server/action';
import { requireUser } from '@/server/session';

export async function revokeSessionAction(sessionId: string): Promise<ActionResult> {
  const result = await runAction(async () => {
    await revokeUserSession(await requireUser('/account'), sessionId);
    return null;
  });
  revalidatePath('/account');
  return result;
}
