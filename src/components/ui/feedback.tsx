import { Ionicons } from '@expo/vector-icons';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAnimatedValue, useNativeDriver, useReduceMotion } from '@/lib/motion/entrance';
import { colors, duration, easing, radii, spacing } from '@/theme';

import { AppText } from './app-text';

/**
 * How the app says "done". Two strengths, so the answer matches the size of what
 * happened:
 *
 * - `celebrate` for something the person made, such as a new event: a check settles
 *   in the middle of the screen for a moment and leaves by itself.
 * - `notify` for everything else that worked, such as saving a change: a short line
 *   at the top that leaves by itself. What it says fits on one line; when there is
 *   something more to tell, such as what happens next, that goes in `detail`, on a
 *   quieter second line, and the notice stays longer so that it can be read.
 *
 * Neither asks for a tap, and neither holds the person on the screen they were on. A
 * notice can be sent away early with a tap or by pushing it up.
 */
type Feedback = {
  celebrate: (title: string, detail?: string) => void;
  notify: (message: string, detail?: string) => void;
};

type Current =
  | { kind: 'celebration'; id: number; title: string; detail?: string }
  | { kind: 'notice'; id: number; message: string; detail?: string };

const FeedbackContext = createContext<Feedback | null>(null);

const celebrationHold = 1500;
const noticeHold = 2400;
const noticeHoldMax = 6000;
/** Reading time for a second line, per character: about what an unhurried reader needs. */
const noticeHoldPerCharacter = 45;

/** How long a notice stays: long enough for one line, and longer the more its detail says. */
export function noticeHoldFor(detail?: string): number {
  return Math.min(noticeHoldMax, noticeHold + (detail?.length ?? 0) * noticeHoldPerCharacter);
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Current | null>(null);
  // Stable for the life of the provider, so screens can call it from callbacks freely.
  const [feedback] = useState<Feedback>(() => {
    let lastId = 0;
    const nextId = () => (lastId += 1);
    return {
      celebrate: (title, detail) =>
        setCurrent({ kind: 'celebration', id: nextId(), title, detail }),
      notify: (message, detail) => setCurrent({ kind: 'notice', id: nextId(), message, detail }),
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
        <Notice
          key={current.id}
          message={current.message}
          detail={current.detail}
          onDone={() => dismiss(current.id)}
        />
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
 * Plays an entrance, holds, plays an exit and reports when it is over. `leave` lets a
 * tap bring the exit forward, and `setHeld` keeps it on screen while it is being
 * touched: the hold starts again when the finger lets go.
 */
function useAppearance(hold: number, onDone: () => void) {
  const reduceMotion = useReduceMotion();
  const presence = useAnimatedValue(0);
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  // Stable, so that whatever follows a finger is not rebuilt while it moves.
  const [leave] = useState(() => () => setLeaving(true));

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
    return () => entrance.stop();
  }, [presence, reduceMotion]);

  useEffect(() => {
    if (reduceMotion === undefined || held) {
      return;
    }
    const timer = setTimeout(() => setLeaving(true), hold);
    return () => clearTimeout(timer);
  }, [held, hold, reduceMotion]);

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

  return {
    presence,
    reduceMotion: reduceMotion === true,
    leave,
    setHeld,
  };
}

const badgeSize = 76;
/** Wide enough for two comfortable lines, and never the whole width of a tablet. */
const noticeMaxWidth = 400;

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

/** How far up a notice must be pushed, or how fast, to be sent away. */
const dismissDistance = 24;
const dismissVelocity = 0.5;

function Notice({
  message,
  detail,
  onDone,
}: {
  message: string;
  detail?: string;
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { presence, reduceMotion, leave, setHeld } = useAppearance(noticeHoldFor(detail), onDone);
  const check = useAnimatedValue(0);
  const drag = useAnimatedValue(0);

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

  // The notice follows a finger that pushes it up, where it came from, and resists
  // one that pulls it down. Past a short way, or with a flick, it leaves.
  const responder = useMemo(() => {
    const settle = () => {
      setHeld(false);
      Animated.timing(drag, {
        toValue: 0,
        duration: duration.quick,
        easing: easing.standard,
        useNativeDriver,
      }).start();
    };
    return PanResponder.create({
      // Taken on the way down: the notice is itself a button, which would keep the touch.
      onMoveShouldSetPanResponderCapture: (_, gesture) =>
        !reduceMotion && Math.abs(gesture.dy) > 4 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderGrant: () => setHeld(true),
      onPanResponderMove: (_, gesture) =>
        drag.setValue(gesture.dy < 0 ? gesture.dy : gesture.dy * 0.2),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy < -dismissDistance || gesture.vy < -dismissVelocity) {
          leave();
        } else {
          settle();
        }
      },
      onPanResponderTerminate: settle,
    });
  }, [drag, leave, reduceMotion, setHeld]);

  return (
    <View style={[styles.noticeLayer, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <Animated.View
        {...responder.panHandlers}
        style={[
          styles.noticeMotion,
          { opacity: presence },
          !reduceMotion && {
            transform: [
              {
                translateY: Animated.add(
                  presence.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }),
                  drag,
                ),
              },
              { scale: presence.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
            ],
          },
        ]}
      >
        <Pressable
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          accessibilityLabel={detail !== undefined ? `${message}. ${detail}` : message}
          onPress={leave}
          style={[styles.notice, detail !== undefined && styles.noticeWithDetail]}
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
          <View style={styles.noticeWords}>
            <AppText variant="label" numberOfLines={2}>
              {message}
            </AppText>
            {detail !== undefined ? (
              <AppText variant="caption" color="textSecondary" numberOfLines={3}>
                {detail}
              </AppText>
            ) : null}
          </View>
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
    paddingHorizontal: spacing.lg,
  },
  noticeMotion: {
    maxWidth: noticeMaxWidth,
    // With a mouse, selecting the words would interrupt the push.
    userSelect: 'none',
  },
  // One line of text makes a pill; a second line makes the same shape a small card.
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    boxShadow: '0 8px 24px rgba(30, 36, 34, 0.14), 0 1px 3px rgba(30, 36, 34, 0.08)',
  },
  noticeWithDetail: {
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
  },
  noticeCheck: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  noticeWords: {
    flexShrink: 1,
    gap: spacing.xxs,
  },
});
