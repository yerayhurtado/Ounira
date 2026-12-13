import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/tabs';
import { use, useEffect } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useKeyboardVisible } from '@/lib/layout/use-keyboard-visible';
import { useAnimatedValue, useNativeDriver, useReduceMotion } from '@/lib/motion/entrance';
import {
  colors,
  duration,
  easing,
  fadeInto,
  fontFamily,
  minTouchTarget,
  radii,
  spacing,
} from '@/theme';

export type AppTabBarProps = BottomTabBarProps & {
  /** Accessible name of the middle button. */
  createLabel: string;
  onCreate: () => void;
};

const barMaxWidth = 480;
const iconSize = 24;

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

  // It would otherwise ride on top of the keyboard and cover what is being typed.
  if (keyboardVisible) {
    return null;
  }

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
        {state.routes.slice(half).map((_, index) => tab(half + index))}
      </View>
    </View>
  );
}

type TabProps = {
  label: string;
  focused: boolean;
  renderIcon: NonNullable<BottomTabBarProps['descriptors'][string]>['options']['tabBarIcon'];
  onPress: () => void;
  onLongPress: () => void;
};

function Tab({ label, focused, renderIcon, onPress, onLongPress }: TabProps) {
  const reduceMotion = useReduceMotion();
  const selection = useAnimatedValue(focused ? 1 : 0);
  const color = focused ? colors.brand : colors.textSecondary;

  useEffect(() => {
    const animation = Animated.timing(selection, {
      toValue: focused ? 1 : 0,
      duration: duration.quick,
      easing: focused ? easing.enter : easing.exit,
      useNativeDriver,
    });
    animation.start();
    return () => animation.stop();
  }, [focused, selection]);

  return (
    <Pressable
      role="tab"
      aria-selected={focused}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
    >
      <View style={styles.iconHolder}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.selection,
            {
              opacity: selection,
              transform:
                reduceMotion === true
                  ? []
                  : [
                      {
                        scaleX: selection.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.6, 1],
                        }),
                      },
                    ],
            },
          ]}
        />
        {renderIcon?.({ focused, color, size: iconSize })}
      </View>
      <AppText
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        maxFontSizeMultiplier={1.3}
        style={[styles.label, { color }, focused && styles.labelFocused]}
      >
        {label}
      </AppText>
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
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    borderRadius: radii.full,
  },
  tabPressed: {
    opacity: 0.7,
  },
  iconHolder: {
    width: 52,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selection: {
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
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
