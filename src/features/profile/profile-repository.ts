import { fallbackLanguage, isAppLanguage, type AppLanguage } from '@/lib/i18n';
import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

export type Profile = {
  id: string;
  displayName: string;
  locale: AppLanguage;
  timezone: string | null;
  /** Where the person's photo is stored, if they have one. */
  avatarPath: string | null;
};

export type ProfileChanges = {
  displayName?: string;
  locale?: AppLanguage;
  /** `null` takes the photo off the profile. */
  avatarPath?: string | null;
};

type ProfileRow = {
  id: string;
  display_name: string;
  locale: string;
  timezone: string | null;
  avatar_path: string | null;
};

const profileColumns = 'id, display_name, locale, timezone, avatar_path';

function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    locale: isAppLanguage(row.locale) ? row.locale : fallbackLanguage,
    timezone: row.timezone,
    avatarPath: row.avatar_path,
  };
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
      ...(changes.avatarPath !== undefined ? { avatar_path: changes.avatarPath } : {}),
    })
    .eq('id', userId)
    .select(profileColumns)
    .single();
  if (error) {
    throw toDataAppError(error);
  }
  return toProfile(data);
}
