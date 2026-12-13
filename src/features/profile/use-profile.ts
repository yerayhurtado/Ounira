import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useSignedInUser } from '@/features/auth/session-provider';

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
