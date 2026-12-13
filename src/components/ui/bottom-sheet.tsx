import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAnimatedValue, useNativeDriver, useReduceMotion } from '@/lib/motion/entrance';
import { colors, duration, easing, maxContentWidth, minTouchTarget, radii, spacing } from '@/theme';

import { AppText } from './app-text';

export type BottomSheetProps = {
  visible: boolean;
  title: string;
  /** Accessible name of the close button. */
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
};

/** Leaving is quicker than arriving: the person has already decided. */
const exitDuration = Math.round(duration.standard * 0.75);
/** How far, or how fast, the sheet must be pulled down to close it. */
const dismissDistance = 90;
const dismissVelocity = 0.9;

/**
 * A panel that rises from the bottom edge and covers only what it needs. It slides
 * in and slides back out, and can be closed four ways: the close button, a tap
 * outside, pulling it down by its top, or the system back action. With "reduce
 * motion" on it fades instead of sliding.
 */
export function BottomSheet({ visible, title, closeLabel, onClose, children }: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const [mounted, setMounted] = useState(visible);
  const [sheetHeight, setSheetHeight] = useState(0);
  const progress = useAnimatedValue(0);
  const drag = useAnimatedValue(0);

  // The slide needs the sheet's own height, so it waits for the first measurement.
  const ready = sheetHeight > 0 && reduceMotion !== undefined;

  // Stays mounted after `visible` turns false, until it has finished leaving.
  if (visible && !mounted) {
    setMounted(true);
  } else if (!visible && mounted && !ready) {
    setMounted(false);
  }

  useEffect(() => {
    if (!mounted || !ready) {
      return;
    }
    if (visible) {
      drag.setValue(0);
    }
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduceMotion ? duration.quick : visible ? duration.slow : exitDuration,
      easing: visible ? easing.enter : easing.exit,
      useNativeDriver,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) {
        setMounted(false);
      }
    });
    return () => animation.stop();
  }, [visible, mounted, ready, reduceMotion, progress, drag]);

  const settleBack = () =>
    Animated.timing(drag, {
      toValue: 0,
      duration: duration.quick,
      easing: easing.standard,
      useNativeDriver,
    }).start();

  // Pulling the top of the sheet down moves it with the finger; far or fast enough closes it.
  const pull = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderMove: (_, gesture) => drag.setValue(Math.max(0, gesture.dy)),
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy > dismissDistance || gesture.vy > dismissVelocity) {
        onClose();
      } else {
        settleBack();
      }
    },
    onPanResponderTerminate: settleBack,
  });

  const travel = sheetHeight > 0 ? sheetHeight : windowHeight;
  const slide = progress.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] });

  return (
    <Modal
      visible={mounted}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.layer}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessible={false}
            importantForAccessibility="no"
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            {
              maxHeight: (windowHeight - insets.top) * 0.88,
              paddingBottom: Math.max(insets.bottom, spacing.xl),
            },
            reduceMotion
              ? { opacity: progress, transform: [{ translateY: drag }] }
              : { transform: [{ translateY: Animated.add(slide, drag) }] },
          ]}
        >
          <View {...pull.panHandlers} style={styles.handle}>
            <View style={styles.grabber} />
            <View style={styles.header}>
              <AppText variant="title" style={styles.title}>
                {title}
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                onPress={onClose}
                hitSlop={spacing.xs}
                style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
              >
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  layer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    backgroundColor: colors.scrim,
  },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.background,
  },
  handle: {
    // With a mouse, selecting the title would interrupt the pull.
    userSelect: 'none',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    marginTop: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.borderStrong,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  title: {
    flex: 1,
  },
  close: {
    width: 40,
    height: 40,
    // Lines the icon up with the page margin while keeping a full touch area.
    marginRight: -spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  closePressed: {
    backgroundColor: colors.surfaceMuted,
  },
});
