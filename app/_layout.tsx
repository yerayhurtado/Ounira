import '@/lib/i18n';
// Declares what the app does with a position delivered while it is closed. It has to
// be loaded with the app's code, before any screen.
import '@/features/location/background-task';

import { Comfortaa_700Bold } from '@expo-google-fonts/comfortaa/700Bold';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { LaunchScreen } from '@/components/brand/launch-screen';
import { CrashScreen } from '@/components/layout/crash-screen';
import { FeedbackProvider } from '@/components/ui';
import { useIntroState } from '@/features/auth/intro-store';
import { SessionProvider, useSession } from '@/features/auth/session-provider';
import { queryClient } from '@/lib/query/query-client';
import { colors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

/** What Expo Router shows in place of the app when a screen breaks while drawing. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <CrashScreen error={error} onRetry={() => void retry()} />;
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StatusBar style="dark" />
        <FeedbackProvider>
          <RootNavigator />
        </FeedbackProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { t } = useTranslation();
  const session = useSession();
  const [launching, setLaunching] = useState(true);
  const introState = useIntroState();
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Comfortaa_700Bold,
  });

  // If the fonts fail to load the app still opens, falling back to the system font.
  const fontsReady = fontsLoaded || fontError !== null;
  // Private screens must not render until we know whether there is a session, and the
  // signed-out area needs to know whether to start with the welcome screens.
  const ready = fontsReady && session.status !== 'loading' && introState !== 'unknown';

  return (
    <>
      {ready ? (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          {/* These guards decide what is shown, not what is allowed: the database enforces access. */}
          <Stack.Protected guard={session.status === 'signedIn'}>
            <Stack.Screen name="(app)" />
          </Stack.Protected>
          <Stack.Protected guard={session.status === 'signedOut'}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
        </Stack>
      ) : null}
      {/* Takes over from the system splash, which shows the same symbol in the same place. */}
      {launching ? (
        <LaunchScreen
          nameReady={fontsReady}
          done={ready}
          label={t('common.loading')}
          onShown={() => void SplashScreen.hideAsync()}
          onFinished={() => setLaunching(false)}
        />
      ) : null}
    </>
  );
}
