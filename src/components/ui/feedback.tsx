import { Ionicons } from '@expo/vector-icons';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAnimatedValue, useNativeDriver, useReduceMotion } from '@/lib/motion/entrance';
import { colors, duration, easing, maxContentWidth, radii, spacing } from '@/theme';

import { AppText } from './app-text';

/**
 * How the app says "done". Two strengths, so the answer matches the size of what
 * happened:
 *
 * - `celebrate` for something the person made, such as a new event: a check settles
 *   in the middle of the screen for a moment and leaves by itself.
 * - `notify` for everything else that worked, such as saving a change: a short line
 *   at the top that leaves by itself.
 *
 * Neither asks for a tap, and neither holds the person on the screen they were on.
 */
type Feedback = {
  celebrate: (title: string, detail?: string) => void;
  notify: (message: string) => void;
};

type Current =
  | { kind: 'celebration'; id: number; title: string; detail?: string }
  | { kind: 'notice'; id: number; message: string };

const FeedbackContext = createContext<Feedback | null>(null);

const celebrationHold = 1500;
const noticeHold = 2400;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Current | null>(null);
  // Stable for the life of the provider, so screens can call it from callbacks freely.
  const [feedback] = useState<Feedback>(() => {
    let lastId = 0;
    const nextId = () => (lastId += 1);
    return {
      celebrate: (title, detail) =>
        setCurrent({ kind: 'celebration', id: nextId(), title, detail }),
      notify: (message) => setCurrent({ kind: 'notice', id: nextId(), message }),
    };
  });

  const dismiss = (id: number) =>
    setCurrent((shown) => (shown !== null && shown.id === id ? null : shown));

  return (
    <FeedbackContext value={feedback}>
      {children}
      {current?.kind === 'celebration' ? (
        <Celebration
          key={current.id}
          title={current.title}
          detail={current.detail}
          onDone={() => dismiss(current.id)}
        />
      ) : null}
      {current?.kind === 'notice' ? (
        <Notice key={current.id} message={current.message} onDone={() => dismiss(current.id)} />
      ) : null}
    </FeedbackContext>
  );
}

export function useFeedback(): Feedback {
  const feedback = use(FeedbackContext);
  if (feedback === null) {
    throw new Error('useFeedback must be used inside FeedbackProvider');
  }
  return feedback;
}

/**
 * Plays an entrance, holds, plays an exit and reports when it is over. `leaving`
 * lets a tap bring the exit forward.
 */
function useAppearance(hold: number, onDone: () => void) {
  const reduceMotion = useReduceMotion();
  const presence = useAnimatedValue(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (reduceMotion === undefined) {
      return;
    }
    const entrance = Animated.timing(presence, {
      toValue: 1,
      duration: reduceMotion ? duration.quick : duration.standard,
      easing: easing.enter,
      useNativeDriver,
    });
    entrance.start();
    const timer = setTimeout(() => setLeaving(true), hold);
    return () => {
      entrance.stop();
      clearTimeout(timer);
    };
  }, [hold, presence, reduceMotion]);

  useEffect(() => {
    if (!leaving) {
      return;
    }
    const exit = Animated.timing(presence, {
      toValue: 0,
      duration: duration.quick,
      easing: easing.exit,
      useNativeDriver,
    });
    exit.start(({ finished }) => {
      if (finished) {
        onDone();
      }
    });
    return () => exit.stop();
    // `onDone` is recreated by the provider on each render; the exit must not restart for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, presence]);

  return { presence, reduceMotion: reduceMotion === true, leave: () => setLeaving(true) };
}

const badgeSize = 76;

function Celebration({
  title,
  detail,
  onDone,
}: {
  title: string;
  detail?: string;
  onDone: () => void;
}) {
  const { presence, reduceMotion, leave } = useAppearance(celebrationHold, onDone);
  const badge = useAnimatedValue(0);
  const ring = useAnimatedValue(0);
  const words = useAnimatedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      badge.setValue(1);
      words.setValue(1);
      return;
    }
    // The check lands first, a single ring leaves it, and the words follow.
    const sequence = Animated.parallel([
      Animated.timing(badge, {
        toValue: 1,
        delay: 90,
        duration: duration.slow,
        easing: easing.settle,
        useNativeDriver,
      }),
      Animated.timing(ring, {
        toValue: 1,
        delay: 220,
        duration: 700,
        easing: easing.enter,
        useNativeDriver,
      }),
      Animated.timing(words, {
        toValue: 1,
        delay: 200,
        duration: duration.standard,
        easing: easing.enter,
        useNativeDriver,
      }),
    ]);
    sequence.start();
    return () => sequence.stop();
  }, [badge, reduceMotion, ring, words]);

  return (
    <Animated.View style={[styles.cover, { opacity: presence }]}>
      <Pressable
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        accessibilityLabel={detail !== undefined ? `${title}. ${detail}` : title}
        onPress={leave}
        style={styles.coverTouch}
      >
        <Animated.View
          style={[
            styles.celebration,
            !reduceMotion && {
              transform: [
                { scale: presence.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
              ],
            },
          ]}
        >
          <View style={styles.badgeArea}>
            <Animated.View
              style={[
                styles.ring,
                {
                  opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.5, 0] }),
                  transform: [
                    { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) },
                  ],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.badge,
                {
                  opacity: badge.interpolate({
                    inputRange: [0, 0.4],
                    outputRange: [0, 1],
                    extrapolate: 'clamp',
                  }),
                  transform: [
                    { scale: badge.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
                  ],
                },
              ]}
            >
              <Ionicons name="checkmark" size={40} color={colors.textOnBrand} />
            </Animated.View>
          </View>
          <Animated.View
            style={[
              styles.words,
              {
                opacity: words,
                transform: [
                  { translateY: words.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
                ],
              },
            ]}
          >
            <AppText variant="title" style={styles.centered}>
              {title}
            </AppText>
            {detail !== undefined ? (
              <AppText color="textSecondary" style={styles.centered}>
                {detail}
              </AppText>
            ) : null}
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

function Notice({ message, onDone }: { message: string; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { presence, reduceMotion, leave } = useAppearance(noticeHold, onDone);
  const check = useAnimatedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      check.setValue(1);
      return;
    }
    const pop = Animated.timing(check, {
      toValue: 1,
      delay: 120,
      duration: duration.standard,
      easing: easing.settle,
      useNativeDriver,
    });
    pop.start();
    return () => pop.stop();
  }, [check, reduceMotion]);

  return (
    <View style={[styles.noticeLayer, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.noticeMotion,
          { opacity: presence },
          !reduceMotion && {
            transform: [
              { translateY: presence.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) },
            ],
          },
        ]}
      >
        <Pressable
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          onPress={leave}
          style={styles.notice}
        >
          <Animated.View
            style={[
              styles.noticeCheck,
              {
                transform: [
                  { scale: check.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                ],
              },
            ]}
          >
            <Ionicons name="checkmark" size={16} color={colors.textOnBrand} />
          </Animated.View>
          <AppText variant="label" style={styles.noticeText}>
            {message}
          </AppText>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 5,
    backgroundColor: colors.scrim,
  },
  coverTouch: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  celebration: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    borderRadius: 28,
    backgroundColor: colors.background,
  },
  badgeArea: {
    width: badgeSize,
    height: badgeSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.brand,
  },
  badge: {
    width: badgeSize,
    height: badgeSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  words: {
    gap: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },

  noticeLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 5,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  noticeMotion: {
    maxWidth: maxContentWidth,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    boxShadow: '0 8px 24px rgba(30, 36, 34, 0.14), 0 1px 3px rgba(30, 36, 34, 0.08)',
  },
  noticeCheck: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  noticeText: {
    flexShrink: 1,
  },
});
