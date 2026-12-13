import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { HeaderBack } from '@/components/layout/header-back';
import { Screen } from '@/components/layout/screen';
import { stackHeaderOptions } from '@/components/layout/stack-header';
import { ErrorState, LoadingState } from '@/components/ui';
import { SignUpCelebration } from '@/features/auth/sign-up-celebration';
import { ActiveFamilyProvider } from '@/features/families/active-family-provider';
import { useFamilies } from '@/features/families/use-families';
import { useProfileLanguageSync } from '@/features/profile/use-profile';
import { toAppErrorCode } from '@/lib/errors';

export default function AppLayout() {
  const { t } = useTranslation();
  useProfileLanguageSync();
  const families = useFamilies();

  // Which screens exist depends on whether the person belongs to a family, so
  // nothing is shown until that is known.
  if (families.data === undefined) {
    return (
      <Screen>
        {families.isError ? (
          <ErrorState
            message={t(`errors.${toAppErrorCode(families.error)}`)}
            retryLabel={t('common.retry')}
            onRetry={() => void families.refetch()}
          />
        ) : (
          <LoadingState label={t('common.loading')} />
        )}
      </Screen>
    );
  }

  const hasFamily = families.data.length > 0;

  return (
    <ActiveFamilyProvider families={families.data}>
      <Stack
        screenOptions={{
          ...stackHeaderOptions,
          headerBackVisible: false,
          headerLeft: () => <HeaderBack />,
        }}
      >
        {/* Like every guard in the app, these choose what to show. The database decides access. */}
        <Stack.Protected guard={hasFamily} redirectTo={{ name: 'onboarding' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="rename-family" options={{ title: t('family.rename') }} />
          <Stack.Screen name="member/[userId]" options={{ title: t('member.title') }} />
          <Stack.Screen name="invite" options={{ title: t('invitations.create.title') }} />
          <Stack.Screen name="event/new" options={{ title: t('events.newTitle') }} />
          <Stack.Screen name="event/[eventId]/index" options={{ title: t('events.title') }} />
          <Stack.Screen name="event/[eventId]/edit" options={{ title: t('events.editTitle') }} />
        </Stack.Protected>
        <Stack.Protected guard={!hasFamily} redirectTo={{ name: '(tabs)' }}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Screen name="create-family" options={{ title: t('families.create.title') }} />
        <Stack.Screen name="join-family" options={{ title: t('invitations.join.title') }} />
        <Stack.Screen name="account" options={{ title: t('account.title') }} />
        <Stack.Screen name="edit-profile" options={{ title: t('account.editProfile') }} />
      </Stack>
      <SignUpCelebration />
    </ActiveFamilyProvider>
  );
}
