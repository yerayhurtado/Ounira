import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoLockup } from '@/components/brand/logo';
import { AppText } from '@/components/ui';
import { colors, maxContentWidth, radii, spacing } from '@/theme';

/**
 * Frame for the signed-out screens: the brand color carries over from the welcome
 * screens and the form sits on a light panel that rises over it.
 */
export function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.brandBand}>
        <LogoLockup variant="reverse" size={56} />
      </SafeAreaView>
      <View style={styles.panel}>
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, spacing.xl) },
          ]}
        >
          <View style={styles.titles}>
            <AppText variant="display" style={styles.centered}>
              {title}
            </AppText>
            <AppText color="textSecondary" style={styles.centered}>
              {subtitle}
            </AppText>
          </View>
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.brand,
  },
  brandBand: {
    alignItems: 'center',
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  panel: {
    flex: 1,
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg * 2,
    borderTopRightRadius: radii.lg * 2,
    overflow: 'hidden',
  },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    gap: spacing.xxl,
  },
  titles: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});
