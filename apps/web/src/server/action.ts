import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { ZodError } from 'zod';
import { isAppError, type ErrorCode } from '@sigil/core/errors';
import { logger } from '@sigil/core/logger';

export type ActionError = {
  code: ErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: ActionError };

/**
 * Runs a server action body and converts failures into a serializable result.
 * Every server action is a public HTTP endpoint: callers MUST authenticate and authorize inside `fn`
 * (via requireUser/requireWorkspace + core services), never rely on the UI hiding a button.
 */
export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    unstable_rethrow(error); // let redirect()/notFound() through
    if (error instanceof ZodError) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of error.issues) {
        const key = issue.path.join('.') || 'form';
        (fieldErrors[key] ??= []).push(issue.message);
      }
      return {
        ok: false,
        error: { code: 'INVALID_REQUEST', message: 'Check the highlighted fields.', fieldErrors },
      };
    }
    if (isAppError(error)) {
      return { ok: false, error: { code: error.code, message: error.message } };
    }
    logger.error({ err: error }, 'server action failed');
    return {
      ok: false,
      error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' },
    };
  }
}
