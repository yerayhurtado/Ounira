import type { PostgrestError } from '@supabase/supabase-js';

import { AppError, looksLikeNetworkFailure } from '@/lib/errors';
import { fallbackLanguage, isAppLanguage, type AppLanguage } from '@/lib/i18n';
import { supabase } from '@/lib/supabase/client';

export type Profile = {
  id: string;
  displayName: string;
  locale: AppLanguage;
  timezone: string | null;
};

export type ProfileChanges = {
  displayName?: string;
  locale?: AppLanguage;
};

type ProfileRow = { id: string; display_name: string; locale: string; timezone: string | null };

const profileColumns = 'id, display_name, locale, timezone';

function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    locale: isAppLanguage(row.locale) ? row.locale : fallbackLanguage,
    timezone: row.timezone,
  };
}

function toDataAppError(error: PostgrestError): AppError {
  if (looksLikeNetworkFailure(error.message)) {
    return new AppError('network', error);
  }
  return new AppError(error.code === '42501' ? 'not_authorized' : 'unknown', error);
}

export async function getOwnProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select(profileColumns)
    .eq('id', userId)
    .single();
  if (error) {
    throw toDataAppError(error);
  }
  return toProfile(data);
}

export async function updateOwnProfile(userId: string, changes: ProfileChanges): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      ...(changes.displayName !== undefined ? { display_name: changes.displayName.trim() } : {}),
      ...(changes.locale !== undefined ? { locale: changes.locale } : {}),
    })
    .eq('id', userId)
    .select(profileColumns)
    .single();
  if (error) {
    throw toDataAppError(error);
  }
  return toProfile(data);
}
