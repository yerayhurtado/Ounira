import { BottomTabBarHeightContext } from 'expo-router/tabs';
import { use, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, maxContentWidth, spacing } from '@/theme';

import { Backdrop } from './backdrop';

export type ScreenProps = {
  children: ReactNode;
  /** Use for content that can exceed the viewport, including at large text sizes. */
  scroll?: boolean;
  /** Set to true on screens that sit under a navigation header, which already covers the top. */
  hasHeader?: boolean;
  /** Stays at the bottom edge while the content scrolls. For the one action that completes a form. */
  footer?: ReactNode;
};

const allEdges: Edge[] = ['top', 'bottom', 'left', 'right'];
const edgesBelowHeader: Edge[] = ['bottom', 'left', 'right'];
const withoutBottom = (edges: Edge[]) => edges.filter((edge) => edge !== 'bottom');

/** Page frame: safe areas, background, side padding and a readable maximum width. */
export function Screen({ children, scroll = false, hasHeader = false, footer }: ScreenProps) {
  // Inside the tabs the navigation bar floats over the page, so the content keeps
  // clear of it here. The bar already accounts for the bottom safe area.
  const tabBarHeight = use(BottomTabBarHeightContext);
  const underTabBar = tabBarHeight !== undefined && tabBarHeight > 0;
  const edges = hasHeader ? edgesBelowHeader : allEdges;
  const clearance = underTabBar ? { paddingBottom: tabBarHeight + spacing.sm } : undefined;

  return (
    <SafeAreaView style={styles.safeArea} edges={underTabBar ? withoutBottom(edges) : edges}>
      <Backdrop belowHeader={hasHeader} />
      {scroll ? (
        <ScrollView
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, styles.grow, clearance]}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill, clearance]}>{children}</View>
      )}
      {footer !== undefined ? (
        <View style={styles.footerEdge}>
          <View style={styles.footer}>{footer}</View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  footerEdge: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  footer: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fill: {
    flex: 1,
  },
  /** Lets a short page (an error, an empty state) use the whole height to centre itself. */
  grow: {
    flexGrow: 1,
  },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
});
