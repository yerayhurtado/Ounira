import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Modal, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, duration, easing, maxContentWidth, radii, spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';

export type SuccessSheetProps = {
  visible: boolean;
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
};

const useNativeDriver = Platform.OS !== 'web';

/** One animated value that lives as long as the component. */
function useAnimatedValue(initial: number): Animated.Value {
  return useState(() => new Animated.Value(initial))[0];
}
const sheetTravel = 360;
const badgeSize = 72;

/** A small burst behind the check. Fixed values keep it identical on every render. */
const confetti = [
  { angle: -160, distance: 58, size: 7, color: colors.brand },
  { angle: -128, distance: 46, size: 5, color: colors.warning },
  { angle: -100, distance: 62, size: 6, color: colors.info },
  { angle: -72, distance: 50, size: 5, color: colors.brand },
  { angle: -44, distance: 60, size: 7, color: colors.warning },
  { angle: -16, distance: 48, size: 5, color: colors.info },
  { angle: 22, distance: 56, size: 6, color: colors.brand },
  { angle: 158, distance: 50, size: 6, color: colors.info },
  { angle: 196, distance: 60, size: 5, color: colors.warning },
] as const;

/**
 * Confirms that something worth marking has happened. The sheet rises, the check
 * settles in and a few pieces of confetti drift out once. Nothing loops. With
 * "reduce motion" enabled the sheet simply fades in, complete.
 */
export function SuccessSheet({
  visible,
  title,
  message,
  actionLabel,
  onAction,
}: SuccessSheetProps) {
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState(false);
  const backdrop = useAnimatedValue(0);
  const sheet = useAnimatedValue(0);
  const badge = useAnimatedValue(0);
  const burst = useAnimatedValue(0);
  const content = useAnimatedValue(0);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) {
        setReduceMotion(enabled);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      [backdrop, sheet, badge, burst, content].forEach((value) => value.setValue(0));
      return;
    }
    if (reduceMotion) {
      [sheet, badge, content].forEach((value) => value.setValue(1));
      const fade = Animated.timing(backdrop, {
        toValue: 1,
        duration: duration.quick,
        easing: easing.standard,
        useNativeDriver,
      });
      fade.start();
      return () => fade.stop();
    }
    const sequence = Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 1,
        duration: duration.standard,
        easing: easing.standard,
        useNativeDriver,
      }),
      Animated.timing(sheet, {
        toValue: 1,
        duration: duration.slow,
        easing: easing.enter,
        useNativeDriver,
      }),
      Animated.timing(badge, {
        toValue: 1,
        delay: 240,
        duration: duration.standard,
        easing: easing.settle,
        useNativeDriver,
      }),
      Animated.timing(burst, {
        toValue: 1,
        delay: 320,
        duration: 760,
        easing: easing.enter,
        useNativeDriver,
      }),
      Animated.timing(content, {
        toValue: 1,
        delay: 360,
        duration: duration.standard,
        easing: easing.enter,
        useNativeDriver,
      }),
    ]);
    sequence.start();
    return () => sequence.stop();
  }, [visible, reduceMotion, backdrop, sheet, badge, burst, content]);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onAction}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]} />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, spacing.xl) },
            {
              opacity: reduceMotion ? backdrop : 1,
              transform: [
                {
                  translateY: sheet.interpolate({
                    inputRange: [0, 1],
                    outputRange: [sheetTravel, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.badgeArea}>
            {reduceMotion
              ? null
              : confetti.map((piece) => {
                  const radians = (piece.angle * Math.PI) / 180;
                  return (
                    <Animated.View
                      key={piece.angle}
                      style={[
                        styles.confetti,
                        {
                          width: piece.size,
                          height: piece.size,
                          backgroundColor: piece.color,
                          opacity: burst.interpolate({
                            inputRange: [0, 0.1, 0.6, 1],
                            outputRange: [0, 1, 1, 0],
                          }),
                          transform: [
                            {
                              translateX: burst.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, Math.cos(radians) * piece.distance],
                              }),
                            },
                            {
                              translateY: burst.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, Math.sin(radians) * piece.distance],
                              }),
                            },
                            {
                              rotate: burst.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0deg', `${piece.angle}deg`],
                              }),
                            },
                          ],
                        },
                      ]}
                    />
                  );
                })}
            <Animated.View
              style={[
                styles.halo,
                {
                  opacity: badge,
                  transform: [
                    { scale: badge.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
                  ],
                },
              ]}
            >
              <View style={styles.badge}>
                <Ionicons name="checkmark" size={36} color={colors.textOnBrand} />
              </View>
            </Animated.View>
          </View>
          <Animated.View
            style={[
              styles.content,
              {
                opacity: content,
                transform: [
                  {
                    translateY: content.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.text}>
              <AppText variant="title" style={styles.centered}>
                {title}
              </AppText>
              <AppText color="textSecondary" style={styles.centered}>
                {message}
              </AppText>
            </View>
            <Button label={actionLabel} onPress={onAction} />
          </Animated.View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(32, 38, 34, 0.45)',
  },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.xl,
    gap: spacing.xl,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg * 2,
    borderTopRightRadius: radii.lg * 2,
  },
  badgeArea: {
    height: badgeSize + spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    width: badgeSize + spacing.xl,
    height: badgeSize + spacing.xl,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceBrandSubtle,
  },
  badge: {
    width: badgeSize,
    height: badgeSize,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand,
  },
  confetti: {
    position: 'absolute',
    borderRadius: 2,
  },
  content: {
    gap: spacing.xl,
  },
  text: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});
