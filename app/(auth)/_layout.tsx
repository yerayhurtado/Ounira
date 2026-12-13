import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { takeIntroDestination, useIntroState } from '@/features/auth/intro-store';
import { colors, duration } from '@/theme';

export default function AuthLayout() {
  const router = useRouter();
  const introSeen = useIntroState() === 'seen';

  // Finishing the welcome unlocks the screens below and lands on sign-in. If the
  // person chose to create an account instead, take them there.
  useEffect(() => {
    if (introSeen && takeIntroDestination() === '/sign-up') {
      router.replace('/sign-up');
    }
  }, [introSeen, router]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // A short cross-fade: the photograph changes, the form stays in place.
        animation: 'fade',
        animationDuration: duration.standard,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {/* Until the welcome screens have been seen on this device, they come first. */}
      <Stack.Protected guard={introSeen} redirectTo={{ name: 'welcome' }}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>
      {/* Once seen, the welcome gives way to sign-in, wherever it was opened from. */}
      <Stack.Protected guard={!introSeen} redirectTo={{ name: 'sign-in' }}>
        <Stack.Screen name="welcome" />
      </Stack.Protected>
    </Stack>
  );
}
