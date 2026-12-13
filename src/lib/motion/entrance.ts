import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform } from 'react-native';

import { duration, easing } from '@/theme';

/** Animations run off the JavaScript thread wherever the platform allows it. */
export const useNativeDriver = Platform.OS !== 'web';

/** One animated value that lives as long as the component. */
export function useAnimatedValue(initial: number): Animated.Value {
  return useState(() => new Animated.Value(initial))[0];
}

/**
 * Whether the person has asked their device for less motion. `undefined` until the
 * device has answered, so nothing starts moving before we know.
 */
export function useReduceMotion(): boolean | undefined {
  const [reduceMotion, setReduceMotion] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) {
        setReduceMotion(enabled);
      }
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}

/**
 * A staggered entrance: each step fades in while rising into place, one shortly after
 * the other. It starts when `start` becomes true and plays again when `replayKey`
 * changes. With "reduce motion" on, everything fades in together and nothing moves.
 */
export function useEntrance(
  steps: number,
  start: boolean,
  {
    stagger = 70,
    delay = 0,
    replayKey,
  }: { stagger?: number; delay?: number; replayKey?: string } = {},
) {
  const reduceMotion = useReduceMotion();
  const [values] = useState(() => Array.from({ length: steps }, () => new Animated.Value(0)));

  useEffect(() => {
    if (!start || reduceMotion === undefined) {
      return;
    }
    values.forEach((value) => value.setValue(0));
    const animation = reduceMotion
      ? Animated.parallel(
          values.map((value) =>
            Animated.timing(value, {
              toValue: 1,
              duration: duration.quick,
              easing: easing.standard,
              useNativeDriver,
            }),
          ),
        )
      : Animated.sequence([
          Animated.delay(delay),
          Animated.stagger(
            stagger,
            values.map((value) =>
              Animated.timing(value, {
                toValue: 1,
                duration: duration.slow,
                easing: easing.enter,
                useNativeDriver,
              }),
            ),
          ),
        ]);
    animation.start();
    return () => animation.stop();
  }, [start, reduceMotion, values, stagger, delay, replayKey]);

  /** Progress of a step, from 0 (not yet arrived) to 1 (in place). */
  function progress(step: number): Animated.Value {
    const value = values[Math.min(step, values.length - 1)];
    if (value === undefined) {
      throw new Error('An entrance needs at least one step.');
    }
    return value;
  }

  return {
    /** `undefined` until the device has said whether it wants less motion. */
    reduceMotion,
    /** Fades the step in while it rises `distance` points into place. */
    rise: (step: number, distance = 20) => ({
      opacity: progress(step),
      transform: [
        {
          translateY: progress(step).interpolate({
            inputRange: [0, 1],
            outputRange: [reduceMotion === true ? 0 : distance, 0],
          }),
        },
      ],
    }),
    /**
     * Moves the step up into place without fading it: for a panel that must keep
     * covering what is behind it while it arrives.
     */
    lift: (step: number, distance = 20) => ({
      transform: [
        {
          translateY: progress(step).interpolate({
            inputRange: [0, 1],
            outputRange: [reduceMotion === true ? 0 : distance, 0],
          }),
        },
      ],
    }),
    /** Fades the step in while it eases back from slightly enlarged: for photographs. */
    settle: (step: number) => ({
      opacity: progress(step),
      transform: [
        {
          scale: progress(step).interpolate({
            inputRange: [0, 1],
            outputRange: [reduceMotion === true ? 1 : 1.06, 1],
          }),
        },
      ],
    }),
    /** Fades the step in without moving it. */
    fade: (step: number) => ({ opacity: progress(step) }),
  };
}
