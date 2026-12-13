import { StyleSheet, View } from 'react-native';

import { colors, radii, spacing, type ColorToken } from '@/theme';

import { AppText } from './app-text';

export type InlineMessageTone = 'error' | 'info' | 'success';

const tones: Record<InlineMessageTone, { text: ColorToken; surface: ColorToken }> = {
  error: { text: 'error', surface: 'errorSurface' },
  info: { text: 'info', surface: 'infoSurface' },
  success: { text: 'success', surface: 'successSurface' },
};

/** Feedback placed next to the thing it refers to. Errors are announced immediately. */
export function InlineMessage({ tone, children }: { tone: InlineMessageTone; children: string }) {
  const { text, surface } = tones[tone];
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      style={[styles.container, { backgroundColor: colors[surface] }]}
    >
      <AppText variant="label" color={text}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    borderRadius: radii.md,
  },
});
