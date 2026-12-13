import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useAnimatedValue, useNativeDriver, useReduceMotion } from '@/lib/motion/entrance';
import { colors, duration, easing } from '@/theme';

import { LogoSymbol, Wordmark } from './logo';

/**
 * Side of the symbol's canvas. The system splash screen draws the same file at the
 * same size (`imageWidth` in app.json), so the symbol does not move when this
 * screen takes over from it.
 */
export const launchSymbolSize = 180;

/** Long enough for the name to arrive and be read, so the screen never just flashes. */
const minimumVisible = 900;

export type LaunchScreenProps = {
  /** The wordmark's typeface is loaded. Until then only the symbol is shown. */
  nameReady: boolean;
  /** The app behind is ready to be seen. */
  done: boolean;
  /** Accessible description while it is up, such as "Loading". */
  label: string;
  /** Called once this screen is on the glass and can replace the system splash. */
  onShown: () => void;
  /** Called when it has faded away and can be removed. */
  onFinished: () => void;
};

/**
 * What the person sees while the app starts: the symbol on forest green, with the
 * name arriving under it. It covers the app until that is ready, then fades out.
 */
export function LaunchScreen({ nameReady, done, label, onShown, onFinished }: LaunchScreenProps) {
  const reduceMotion = useReduceMotion();
  const name = useAnimatedValue(0);
  const cover = useAnimatedValue(1);
  const [heldLongEnough, setHeldLongEnough] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setHeldLongEnough(true), minimumVisible);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!nameReady || reduceMotion === undefined) {
      return;
    }
    const arrival = Animated.timing(name, {
      toValue: 1,
      duration: reduceMotion ? duration.quick : duration.slow,
      easing: easing.enter,
      useNativeDriver,
    });
    arrival.start();
    return () => arrival.stop();
  }, [nameReady, reduceMotion, name]);

  const leaving = done && heldLongEnough;

  useEffect(() => {
    if (!leaving) {
      return;
    }
    const departure = Animated.timing(cover, {
      toValue: 0,
      duration: duration.standard,
      easing: easing.standard,
      useNativeDriver,
    });
    departure.start(({ finished }) => {
      if (finished) {
        onFinished();
      }
    });
    return () => departure.stop();
  }, [leaving, cover, onFinished]);

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      onLayout={onShown}
      // Once it starts to fade, touches go to the app underneath.
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, styles.cover, { opacity: cover }]}
    >
      <StatusBar style="light" />
      <View style={styles.mark}>
        <LogoSymbol variant="reverse" size={launchSymbolSize} decorative />
        <Animated.View
          style={[
            styles.name,
            {
              opacity: name,
              transform:
                reduceMotion === true
                  ? []
                  : [
                      {
                        translateY: name.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }),
                      },
                    ],
            },
          ]}
        >
          <Wordmark color="textOnBrand" size={36} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: {
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand,
  },
  // Exactly the symbol's size, so the symbol sits in the true center of the screen.
  mark: {
    width: launchSymbolSize,
    height: launchSymbolSize,
  },
  // Hangs below the symbol without pushing it up. The file's own clear space makes the gap.
  name: {
    position: 'absolute',
    top: launchSymbolSize - 6,
    left: -120,
    right: -120,
    alignItems: 'center',
  },
});
