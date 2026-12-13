import type { PostgrestError } from '@supabase/supabase-js';

import { AppError, appErrorCodes, looksLikeNetworkFailure, type AppErrorCode } from '@/lib/errors';

function isAppErrorCode(value: string): value is AppErrorCode {
  return appErrorCodes.some((code) => code === value);
}

/**
 * Translates a database error into one the UI can explain. Our database functions
 * raise a stable code as the message ('not_authorized', 'owner_cannot_leave', ...).
 * Anything unrecognized becomes 'unknown': raw database text never reaches a screen.
 */
export function toDataAppError(error: PostgrestError): AppError {
  if (looksLikeNetworkFailure(error.message)) {
    return new AppError('network', error);
  }
  if (isAppErrorCode(error.message)) {
    return new AppError(error.message, error);
  }
  return new AppError(error.code === '42501' ? 'not_authorized' : 'unknown', error);
}
