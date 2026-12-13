/**
 * Stable error codes shared by the web app, REST API and Discord bot.
 * Codes are part of the public contract (see API.md) — never rename one, only add.
 */
export const ERROR_STATUS = {
  INVALID_REQUEST: 400,
  UNAUTHENTICATED: 401,
  EMAIL_NOT_VERIFIED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  QUOTA_EXCEEDED: 402,
  RATE_LIMITED: 429,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export class AppError extends Error {
  override name = 'AppError';
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = ERROR_STATUS[code];
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export const errors = {
  invalid: (message: string, details?: Record<string, unknown>) =>
    new AppError('INVALID_REQUEST', message, details),
  unauthenticated: () => new AppError('UNAUTHENTICATED', 'You need to sign in to do that.'),
  emailNotVerified: () =>
    new AppError('EMAIL_NOT_VERIFIED', 'Verify your email address before continuing.'),
  forbidden: (message = 'You do not have permission to do that.') =>
    new AppError('FORBIDDEN', message),
  /** Also used for resources owned by another tenant, so their existence is not revealed. */
  notFound: (what = 'Resource') => new AppError('NOT_FOUND', `${what} not found.`),
  conflict: (message: string) => new AppError('CONFLICT', message),
  quotaExceeded: (message: string, details?: Record<string, unknown>) =>
    new AppError('QUOTA_EXCEEDED', message, details),
  rateLimited: (retryAfterSeconds: number) =>
    new AppError('RATE_LIMITED', 'Too many attempts. Please wait and try again.', {
      retryAfterSeconds,
    }),
};
