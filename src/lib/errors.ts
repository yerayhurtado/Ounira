/**
 * Every failure the UI can explain. Repositories translate Supabase and database
 * errors into one of these codes; screens turn the code into a translated message
 * with `t(`errors.${code}`)`. Raw backend messages are never shown to people: the
 * most they see is the short code of the failure, to quote when asking for help.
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
  'family_name_mismatch',
  'invalid_custody',
  'invalid_series',
  /** Our service answered that it cannot work right now. */
  'service_unavailable',
  /** The app asked for something the service does not have: one of the two is behind. */
  'out_of_date',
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

/** What a screen needs to explain a failure. */
export type Problem = {
  code: AppErrorCode;
  /**
   * The failure's own short code (a database or HTTP status code, or the kind of
   * crash). It names what failed and carries nobody's data, so it is safe to show.
   */
  reference: string | null;
  /** The raw message. For the person building the app: shown in development only. */
  detail: string | null;
};

const referencePattern = /^[A-Za-z0-9_]{2,24}$/;

function field(source: unknown, name: string): unknown {
  return typeof source === 'object' && source !== null && name in source
    ? (source as Record<string, unknown>)[name]
    : undefined;
}

export function describeProblem(error: unknown): Problem {
  const code = toAppErrorCode(error);
  // An `AppError` wraps what the backend said; anything else is a crash of our own.
  const source = error instanceof AppError ? error.cause : error;
  const sourceCode = field(source, 'code');
  const status = field(source, 'status');
  const message = field(source, 'message');
  const name = error instanceof AppError ? undefined : field(source, 'name');

  const reference =
    typeof sourceCode === 'string' && referencePattern.test(sourceCode)
      ? sourceCode
      : typeof status === 'number'
        ? `HTTP ${status}`
        : typeof name === 'string' && referencePattern.test(name)
          ? name
          : null;

  return {
    code,
    reference,
    detail: typeof message === 'string' && message !== '' && message !== code ? message : null,
  };
}
