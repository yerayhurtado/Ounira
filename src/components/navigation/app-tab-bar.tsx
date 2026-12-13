import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/tabs';
import { use, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useKeyboardVisible } from '@/lib/layout/use-keyboard-visible';
import {
  colors,
  fadeInto,
  fontFamily,
  minTouchTarget,
  radii,
  spacing,
  useDisplayScale,
} from '@/theme';

export type AppTabBarProps = BottomTabBarProps & {
  /** Accessible name of the middle button. */
  createLabel: string;
  /** Leave undefined for someone who can add nothing: the bar then has no middle button. */
  onCreate?: () => void;
};

const barMaxWidth = 480;
const iconSize = 24;
const iconHolderHeight = 28;
const tabHeight = 56;
const labelMaxScale = 1.12;
const labelSize = 12;
/** Air left on each side of the longest label, so it never touches its neighbours. */
const labelAir = 2;

/**
 * The app's main navigation: a bar that floats above the content, with the
 * destinations split around one middle button for adding things. Solid on purpose,
 * so labels keep their contrast whatever scrolls underneath.
 */
export function AppTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  createLabel,
  onCreate,
}: AppTabBarProps) {
  const reportHeight = use(BottomTabBarHeightCallbackContext);
  const keyboardVisible = useKeyboardVisible();

  // Every label is drawn at one size: the largest at which the longest of them fits
  // the width of a tab. Each tab reports how wide its label wants to be, and the bar
  // works the size out from the widest. Without this a long word ("Calendario") is cut
  // on a narrow phone, sooner still at an elder's larger print.
  const [tabWidth, setTabWidth] = useState<number>();
  const [wanted, setWanted] = useState<Record<string, number>>({});

  // It would otherwise ride on top of the keyboard and cover what is being typed.
  if (keyboardVisible) {
    return null;
  }

  const widest = Math.max(0, ...state.routes.map((route) => wanted[route.key] ?? 0));
  const labelFit =
    tabWidth !== undefined && widest > 0
      ? Math.min(1, Math.max(0, tabWidth - labelAir * 2) / widest)
      : 1;

  const half = Math.ceil(state.routes.length / 2);

  const tab = (index: number) => {
    const route = state.routes[index];
    const options = route === undefined ? undefined : descriptors[route.key]?.options;
    if (route === undefined || options === undefined) {
      return null;
    }
    const focused = index === state.index;
    return (
      <Tab
        key={route.key}
        label={options.title ?? route.name}
        focused={focused}
        labelFit={labelFit}
        onWidth={setTabWidth}
        onLabelWidth={(width) =>
          setWanted((known) =>
            known[route.key] === width ? known : { ...known, [route.key]: width },
          )
        }
        renderIcon={options.tabBarIcon}
        onPress={() => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        }}
        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
      />
    );
  };

  return (
    <View
      pointerEvents="box-none"
      onLayout={(event) => reportHeight?.(event.nativeEvent.layout.height)}
      style={[
        styles.layer,
        {
          paddingBottom: Math.max(insets.bottom, spacing.md),
          paddingLeft: Math.max(insets.left, spacing.md),
          paddingRight: Math.max(insets.right, spacing.md),
        },
      ]}
    >
      {/* Content dissolves into the page color as it passes under the bar. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.fade]} />
      <View role="tablist" style={styles.bar}>
        {state.routes.slice(0, half).map((_, index) => tab(index))}
        {onCreate !== undefined ? (
          <View style={styles.createSlot}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={createLabel}
              onPress={onCreate}
              style={({ pressed }) => [styles.create, pressed && styles.createPressed]}
            >
              <Ionicons name="add" size={28} color={colors.textOnBrand} />
            </Pressable>
          </View>
        ) : null}
        {state.routes.slice(half).map((_, index) => tab(half + index))}
      </View>
    </View>
  );
}

type TabProps = {
  label: string;
  focused: boolean;
  /** How much the label is reduced so that every label fits: 1 is its full size. */
  labelFit: number;
  /** Reports the width of the tab. */
  onWidth: (width: number) => void;
  /** Reports the width the label takes at full size, in its widest weight. */
  onLabelWidth: (width: number) => void;
  renderIcon: NonNullable<BottomTabBarProps['descriptors'][string]>['options']['tabBarIcon'];
  onPress: () => void;
  onLongPress: () => void;
};

function Tab({
  label,
  focused,
  labelFit,
  onWidth,
  onLabelWidth,
  renderIcon,
  onPress,
  onLongPress,
}: TabProps) {
  const color = focused ? colors.brand : colors.textSecondary;
  const scale = useDisplayScale();

  return (
    <Pressable
      role="tab"
      aria-selected={focused}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onLayout={(event) => onWidth(event.nativeEvent.layout.width)}
      style={({ pressed }) => [
        styles.tab,
        { minHeight: tabHeight * scale },
        pressed && styles.tabPressed,
      ]}
    >
      <View style={[styles.iconHolder, { height: iconHolderHeight * scale }]}>
        {renderIcon?.({ focused, color, size: iconSize * scale })}
      </View>
      <AppText
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        maxFontSizeMultiplier={1.3}
        // Five things share the width of the bar: the labels grow, but less than the rest.
        maxDisplayScale={labelMaxScale}
        style={[
          styles.label,
          { color },
          focused && styles.labelFocused,
          labelFit < 1 && { fontSize: labelSize * labelFit },
        ]}
      >
        {label}
      </AppText>
      {/* The same label at full size, out of sight, to learn how wide it wants to be. */}
      <View
        style={styles.ruler}
        pointerEvents="none"
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <View style={styles.rulerRoom}>
          <AppText
            maxFontSizeMultiplier={1.3}
            maxDisplayScale={labelMaxScale}
            onLayout={(event) => onLabelWidth(Math.ceil(event.nativeEvent.layout.width))}
            style={[styles.label, styles.labelFocused]}
          >
            {label}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.lg,
  },
  fade: {
    backgroundImage: fadeInto(colors.background),
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: barMaxWidth,
    alignSelf: 'center',
    padding: spacing.xs,
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    boxShadow: '0 8px 24px rgba(30, 36, 34, 0.12), 0 1px 3px rgba(30, 36, 34, 0.08)',
  },
  tab: {
    flex: 1,
    minHeight: tabHeight,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    borderRadius: radii.full,
  },
  tabPressed: {
    opacity: 0.7,
  },
  iconHolder: {
    height: iconHolderHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: labelSize,
    lineHeight: 16,
  },
  ruler: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    overflow: 'hidden',
    opacity: 0,
  },
  /** Wide enough for any label to lie on one line. */
  rulerRoom: {
    flexDirection: 'row',
    width: 600,
  },
  labelFocused: {
    fontFamily: fontFamily.semibold,
  },
  createSlot: {
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  create: {
    width: 52,
    height: 52,
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand,
    boxShadow: '0 4px 12px rgba(22, 90, 43, 0.28)',
  },
  createPressed: {
    backgroundColor: colors.brandPressed,
    transform: [{ scale: 0.95 }],
  },
});
