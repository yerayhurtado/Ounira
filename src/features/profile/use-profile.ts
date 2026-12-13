import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useSignedInUser } from '@/features/auth/session-provider';

import { removeAvatar, uploadAvatar } from './avatar-repository';
import {
  getOwnProfile,
  updateOwnProfile,
  type Profile,
  type ProfileChanges,
} from './profile-repository';

const profileKey = (userId: string) => ['profile', userId] as const;

export function useProfile() {
  const { userId } = useSignedInUser();
  return useQuery({ queryKey: profileKey(userId), queryFn: () => getOwnProfile(userId) });
}

export function useUpdateProfile() {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (changes: ProfileChanges) => updateOwnProfile(userId, changes),
    onSuccess: (profile: Profile) => client.setQueryData(profileKey(userId), profile),
  });
}

/**
 * Gives the profile a new photo (the JPEG, Base64-encoded) or takes it off (`null`).
 * The file goes up first and the profile points at it second, so a profile never
 * names a photo that is not there; the one it replaces is deleted last.
 */
export function useChangeAvatar() {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (base64: string | null) => {
      const previous = client.getQueryData<Profile>(profileKey(userId))?.avatarPath ?? null;
      const path = base64 === null ? null : await uploadAvatar(userId, base64);
      let profile: Profile;
      try {
        profile = await updateOwnProfile(userId, { avatarPath: path });
      } catch (error) {
        if (path !== null) {
          await removeAvatar(path).catch(() => undefined);
        }
        throw error;
      }
      // Tidying up. If it fails the old file is left behind, which nobody is shown.
      if (previous !== null && previous !== path) {
        await removeAvatar(previous).catch(() => undefined);
      }
      return profile;
    },
    onSuccess: (profile: Profile) => {
      client.setQueryData(profileKey(userId), profile);
      // Every roster the person appears in now carries another photo.
      return client.invalidateQueries({ queryKey: ['family-members'] });
    },
  });
}

/**
 * The language saved in the profile wins over the device language, so a person
 * keeps their choice when they sign in on another phone.
 */
export function useProfileLanguageSync() {
  const { i18n } = useTranslation();
  const locale = useProfile().data?.locale;

  useEffect(() => {
    if (locale !== undefined && locale !== i18n.resolvedLanguage) {
      void i18n.changeLanguage(locale);
    }
  }, [locale, i18n]);
}
