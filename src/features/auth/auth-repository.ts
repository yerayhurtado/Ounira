import type { AuthError, Session } from '@supabase/supabase-js';

import { AppError, looksLikeNetworkFailure } from '@/lib/errors';
import type { AppLanguage } from '@/lib/i18n';
import { supabase } from '@/lib/supabase/client';

export type SessionUser = {
  userId: string;
  email: string | null;
};

export type SignUpInput = {
  displayName: string;
  email: string;
  password: string;
  locale: AppLanguage;
  timezone: string | null;
};

function toAuthAppError(error: AuthError): AppError {
  if (error.name === 'AuthRetryableFetchError' || looksLikeNetworkFailure(error.message)) {
    return new AppError('network', error);
  }
  switch (error.code) {
    case 'invalid_credentials':
      return new AppError('invalid_credentials', error);
    case 'user_already_exists':
    case 'email_exists':
      return new AppError('email_taken', error);
    case 'weak_password':
      return new AppError('weak_password', error);
    case 'email_not_confirmed':
      return new AppError('email_not_confirmed', error);
    case 'otp_expired':
    case 'otp_disabled':
      return new AppError('reset_code_invalid', error);
    case 'same_password':
      return new AppError('same_password', error);
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return new AppError('rate_limited', error);
    default:
      return new AppError(error.status === 429 ? 'rate_limited' : 'unknown', error);
  }
}

function toSessionUser(session: Session | null): SessionUser | null {
  return session ? { userId: session.user.id, email: session.user.email ?? null } : null;
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    throw toAuthAppError(error);
  }
}

/**
 * Creates the account. The name, language and timezone travel as sign-up metadata
 * and a database trigger turns them into the profile row after validating them.
 * When the project requires email confirmation there is no session yet.
 */
export async function signUp(input: SignUpInput): Promise<{ needsEmailConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: {
        display_name: input.displayName.trim(),
        locale: input.locale,
        timezone: input.timezone,
      },
    },
  });
  if (error) {
    throw toAuthAppError(error);
  }
  return { needsEmailConfirmation: data.session === null };
}

/**
 * Whether someone is signed in on this device, read from what the device keeps.
 * `null` when that cannot be told now (a session that needs renewing, with no connection).
 */
export async function isSignedIn(): Promise<boolean | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    return null;
  }
  return data.session !== null;
}

/** What has to happen while the person is still signed in, just before they stop being so. */
const beforeSignOut = new Set<() => Promise<void>>();

/**
 * Registers something to do just before signing out, while the server still knows who
 * is asking: for instance, telling it that this phone no longer receives the person's
 * notifications. Returns the way to take it back.
 */
export function onBeforeSignOut(task: () => Promise<void>): () => void {
  beforeSignOut.add(task);
  return () => {
    beforeSignOut.delete(task);
  };
}

export async function signOut(): Promise<void> {
  // None of this may keep someone from signing out: a failure, or no answer within a
  // few seconds, is let go.
  const giveUp = new Promise<void>((resolve) => setTimeout(resolve, 4000));
  await Promise.race([
    Promise.allSettled([...beforeSignOut].map((task) => task())).then(() => undefined),
    giveUp,
  ]);
  beforeSignOut.clear();
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    throw toAuthAppError(error);
  }
}

/**
 * Sends a 6-digit code to the address if an account exists for it. The answer is
 * the same either way, so this cannot be used to find out who has an account.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  if (error) {
    throw toAuthAppError(error);
  }
}

/**
 * While a password reset is being completed, session changes are held back.
 * Checking the emailed code already opens a session, and without this the app would
 * jump to the signed-in area before the new password is saved, or after it failed.
 */
let resetInProgress = false;
let heldNotification: (() => void) | null = null;

/**
 * Checks the emailed code and saves the new password. On success the person is
 * signed in. If the password cannot be saved, the half-open session is closed
 * again, so a failed reset never leaves someone signed in with the old password.
 */
export async function completePasswordReset(input: {
  email: string;
  code: string;
  password: string;
}): Promise<void> {
  resetInProgress = true;
  try {
    const { error: codeError } = await supabase.auth.verifyOtp({
      email: input.email.trim(),
      token: input.code,
      type: 'recovery',
    });
    if (codeError) {
      throw toAuthAppError(codeError);
    }
    const { error: passwordError } = await supabase.auth.updateUser({ password: input.password });
    if (passwordError) {
      await supabase.auth.signOut({ scope: 'local' });
      throw toAuthAppError(passwordError);
    }
  } finally {
    resetInProgress = false;
    const notify = heldNotification;
    heldNotification = null;
    notify?.();
  }
}

/** Calls back with the stored session once on subscribe, then on every change. */
export function onSessionChange(callback: (user: SessionUser | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const notify = () => callback(toSessionUser(session));
    if (resetInProgress) {
      // Only the latest state matters once the reset finishes.
      heldNotification = notify;
    } else {
      notify();
    }
  });
  return () => data.subscription.unsubscribe();
}
