import type { PostgrestError } from '@supabase/supabase-js';

import { AppError, appErrorCodes, looksLikeNetworkFailure, type AppErrorCode } from '@/lib/errors';

function isAppErrorCode(value: string): value is AppErrorCode {
  return appErrorCodes.some((code) => code === value);
}

/**
 * The app asked for a function, table or column the service does not have. It means
 * the app and the database are on different versions (PostgREST: PGRST2xx; PostgreSQL:
 * undefined column, function or table).
 */
const outOfDateCodes = new Set([
  'PGRST200',
  'PGRST201',
  'PGRST202',
  'PGRST203',
  'PGRST204',
  'PGRST205',
  '42703',
  '42883',
  '42P01',
]);

/**
 * The service cannot answer right now: no connection to its database, the pool is
 * exhausted, the query was cancelled for taking too long, or the server is shutting
 * down or out of resources (PostgREST: PGRST00x; PostgreSQL: classes 08, 53, 57).
 */
function isUnavailable(code: string): boolean {
  return /^PGRST00\d$/.test(code) || /^(08|53|57)[0-9A-Z]{3}$/.test(code);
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
  if (error.code === '42501') {
    return new AppError('not_authorized', error);
  }
  if (outOfDateCodes.has(error.code)) {
    return new AppError('out_of_date', error);
  }
  if (isUnavailable(error.code)) {
    return new AppError('service_unavailable', error);
  }
  return new AppError('unknown', error);
}
