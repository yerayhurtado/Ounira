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

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) {
    throw toAuthAppError(error);
  }
}

/** Calls back with the stored session once on subscribe, then on every change. */
export function onSessionChange(callback: (user: SessionUser | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(toSessionUser(session));
  });
  return () => data.subscription.unsubscribe();
}
