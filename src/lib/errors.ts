/**
 * Every failure the UI can explain. Repositories translate Supabase and database
 * errors into one of these codes; screens turn the code into a translated message
 * with `t(`errors.${code}`)`. Raw backend messages are never shown to people.
 */
export const appErrorCodes = [
  'network',
  'invalid_credentials',
  'email_taken',
  'weak_password',
  'email_not_confirmed',
  'rate_limited',
  'reset_code_invalid',
  'same_password',
  'not_authorized',
  'owner_cannot_leave',
  'family_limit_reached',
  'invitation_invalid',
  'invitation_limit_reached',
  'event_not_found',
  'invalid_participants',
  'dependent_cannot_administer',
  'unknown',
] as const;

export type AppErrorCode = (typeof appErrorCodes)[number];

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, cause?: unknown) {
    super(code, { cause });
    this.name = 'AppError';
    this.code = code;
  }
}

export function toAppErrorCode(error: unknown): AppErrorCode {
  return error instanceof AppError ? error.code : 'unknown';
}

const networkFailurePattern = /network request failed|failed to fetch|fetch failed|load failed/i;

export function looksLikeNetworkFailure(message: string | undefined): boolean {
  return message !== undefined && networkFailurePattern.test(message);
}
