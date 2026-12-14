import { Stack } from 'expo-router';
import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { HeaderBack } from '@/components/layout/header-back';
import { Screen } from '@/components/layout/screen';
import { stackHeaderOptions } from '@/components/layout/stack-header';
import { ErrorState } from '@/components/ui';
import { SignUpCelebration } from '@/features/auth/sign-up-celebration';
import { ActiveFamilyProvider, useActiveFamily } from '@/features/families/active-family-provider';
import { useFamilies } from '@/features/families/use-families';
import { LocationPublisher } from '@/features/location/location-publisher';
import { MedicationReminders } from '@/features/medication/medication-reminders';
import { PushRegistrar } from '@/features/notifications/push-registrar';
import { useProfileLanguageSync } from '@/features/profile/use-profile';
import {
  comfortableScale,
  setDisplayScale,
  standardScale,
  typography,
  useDisplayScale,
} from '@/theme';
import { AppSkeleton } from '@/features/home/home-skeleton';

/**
 * An elder sees the whole app in larger print: text, buttons and fields. It follows
 * the family being shown, because that is where the person is an elder, and is set
 * before the screen is painted so nothing is ever drawn at the wrong size.
 */
function ProfileDisplay() {
  const { activeFamily } = useActiveFamily();
  const elder = activeFamily?.kind === 'elder';
  useLayoutEffect(() => {
    setDisplayScale(elder ? comfortableScale : standardScale);
    return () => setDisplayScale(standardScale);
  }, [elder]);
  return null;
}

export default function AppLayout() {
  const { t } = useTranslation();
  const scale = useDisplayScale();
  useProfileLanguageSync();
  const families = useFamilies();

  // Which screens exist depends on whether the person belongs to a family, so
  // nothing is shown until that is known.
  if (families.data === undefined) {
    return (
      <Screen scroll>
        {families.isError ? (
          <ErrorState
            error={families.error}
            retrying={families.isFetching}
            onRetry={() => void families.refetch()}
          />
        ) : (
          <AppSkeleton />
        )}
      </Screen>
    );
  }

  const hasFamily = families.data.length > 0;

  return (
    <ActiveFamilyProvider families={families.data}>
      <ProfileDisplay />
      <Stack
        screenOptions={{
          ...stackHeaderOptions,
          headerTitleStyle: {
            ...stackHeaderOptions.headerTitleStyle,
            fontSize: typography.heading.fontSize * scale,
          },
          headerBackVisible: false,
          headerLeft: () => <HeaderBack />,
        }}
      >
        {/* Like every guard in the app, these choose what to show. The database decides access. */}
        <Stack.Protected guard={hasFamily} redirectTo={{ name: 'onboarding' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="rename-family" options={{ title: t('family.rename') }} />
          <Stack.Screen name="family-care" options={{ title: t('care.title') }} />
          <Stack.Screen name="delete-family" options={{ title: t('family.delete.title') }} />
          <Stack.Screen name="custody" options={{ title: t('custody.title') }} />
          <Stack.Screen name="member/[userId]" options={{ title: t('member.title') }} />
          <Stack.Screen name="invite" options={{ title: t('invitations.create.title') }} />
          <Stack.Screen name="location-map" options={{ title: t('location.map.title') }} />
          <Stack.Screen name="event/new" options={{ title: t('events.newTitle') }} />
          <Stack.Screen name="event/[eventId]/index" options={{ title: t('events.title') }} />
          <Stack.Screen name="event/[eventId]/edit" options={{ title: t('events.editTitle') }} />
          <Stack.Screen
            name="event/series/[seriesId]"
            options={{ title: t('events.repeat.editTitle') }}
          />
          <Stack.Screen name="medication/index" options={{ title: t('medication.title') }} />
          <Stack.Screen name="medication/new" options={{ title: t('medication.newTitle') }} />
          <Stack.Screen
            name="medication/[medicationId]"
            options={{ title: t('medication.editTitle') }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!hasFamily} redirectTo={{ name: '(tabs)' }}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Screen name="create-family" options={{ title: t('families.create.title') }} />
        <Stack.Screen name="join-family" options={{ title: t('invitations.join.title') }} />
        <Stack.Screen name="account" options={{ title: t('account.title') }} />
        <Stack.Screen name="notifications" options={{ title: t('notifications.title') }} />
        <Stack.Screen
          name="notification-preferences"
          options={{ title: t('notifications.preferences.title') }}
        />
        <Stack.Screen name="edit-profile" options={{ title: t('account.editProfile') }} />
      </Stack>
      <SignUpCelebration />
      <LocationPublisher />
      <PushRegistrar />
      <MedicationReminders />
    </ActiveFamilyProvider>
  );
}
