import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, maxContentWidth, spacing } from '@/theme';

export type ScreenProps = {
  children: ReactNode;
  /** Use for content that can exceed the viewport, including at large text sizes. */
  scroll?: boolean;
  /** Set to true on screens that sit under a navigation header, which already covers the top. */
  hasHeader?: boolean;
};

const allEdges: Edge[] = ['top', 'bottom', 'left', 'right'];
const edgesBelowHeader: Edge[] = ['bottom', 'left', 'right'];

/** Page frame: safe areas, background, side padding and a readable maximum width. */
export function Screen({ children, scroll = false, hasHeader = false }: ScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={hasHeader ? edgesBelowHeader : allEdges}>
      {scroll ? (
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fill: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
});
