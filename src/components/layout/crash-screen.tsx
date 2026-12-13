import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { ErrorState } from '@/components/ui';
import { colors, maxContentWidth, spacing } from '@/theme';

import { Backdrop } from './backdrop';

/**
 * Stands in for the whole app when a screen breaks while drawing. Nothing around it
 * can be relied on (no navigation, no session, no data), so it brings its own frame.
 */
export function CrashScreen({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  // A crash on the very first screen would otherwise leave the launch image up forever.
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page}>
        <Backdrop />
        <ScrollView contentContainerStyle={styles.content}>
          <ErrorState kind="crash" error={error} onRetry={onRetry} />
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    padding: spacing.xl,
  },
});
