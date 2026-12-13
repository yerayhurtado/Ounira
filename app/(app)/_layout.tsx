import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { stackHeaderOptions } from '@/components/layout/stack-header';
import { SignUpCelebration } from '@/features/auth/sign-up-celebration';
import { useProfileLanguageSync } from '@/features/profile/use-profile';

export default function AppLayout() {
  const { t } = useTranslation();
  useProfileLanguageSync();

  return (
    <>
      <Stack screenOptions={stackHeaderOptions}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="account" options={{ title: t('account.title') }} />
      </Stack>
      <SignUpCelebration />
    </>
  );
}
