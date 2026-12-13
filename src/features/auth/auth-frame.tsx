import { StatusBar } from 'expo-status-bar';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/brand/logo';
import { AppText } from '@/components/ui';
import { coverRect, type FocalPoint } from '@/lib/layout/cover-rect';
import { useCompactHeight } from '@/lib/layout/use-compact-height';
import { useKeyboardVisible } from '@/lib/layout/use-keyboard-visible';
import { useAnimatedValue, useEntrance } from '@/lib/motion/entrance';
import { colors, duration, easing, fadeFrom, maxContentWidth, spacing } from '@/theme';

import { replayIntro } from './intro-store';

/** One photograph per screen. Sources and licenses: assets/images/README.md. */
export type AuthPhoto = 'signIn' | 'signUp' | 'recovery';

/** `focus` marks where the faces are, so they stay in view however the picture is cut. */
const photos: Record<AuthPhoto, { source: ImageSourcePropType; focus: FocalPoint }> = {
  signIn: {
    source: require('../../../assets/images/auth/sign-in.jpg'),
    focus: { x: 0.5, y: 0.42 },
  },
  signUp: {
    source: require('../../../assets/images/auth/sign-up.jpg'),
    focus: { x: 0.5, y: 0.25 },
  },
  recovery: {
    source: require('../../../assets/images/auth/recovery.jpg'),
    focus: { x: 0.68, y: 0.38 },
  },
};

/** All three files are cropped to 4:3. */
const photoAspect = 4 / 3;

/**
 * How far the form panel rises over the photograph. The panel keeps a defined,
 * rounded edge here: a form reads better on a clear surface, and a pale fade would
 * wash out the lower part of the picture. (The welcome screens, on green, do fade.)
 */
const panelOverlap = 28;
/** How far the panel travels when it arrives. The photograph continues under it that far. */
const panelTravel = 40;

/** Height of the shade at the top of the photograph, below the status bar. */
const topShadeHeight = 120;

/** Steps of the content's entrance: the titles, then each block passed as a child. */
const contentSteps = 4;

/**
 * Frame for the signed-out screens: a family photograph on top and the form on a
 * panel that rises over it.
 *
 * The screen is laid out to fit: the photograph takes exactly the height the form
 * leaves free, so nothing scrolls. Scrolling only switches on when it is the one way
 * to reach a field: while the keyboard is up, or when the text is set so large that
 * the form is taller than the screen.
 *
 * @param contentKey Change it when the content is replaced (a second step, say) to
 * play the content's entrance again.
 */
export function AuthFrame({
  photo,
  title,
  subtitle,
  contentKey,
  children,
}: {
  photo: AuthPhoto;
  title: string;
  /** Leave it out on short screens when the form needs the room. */
  subtitle?: string;
  contentKey?: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const keyboardVisible = useKeyboardVisible();
  const [contentHeight, setContentHeight] = useState(0);

  // Short phones get tighter spacing and a smaller title, so the form still fits.
  const compact = useCompactHeight();
  const bottomPadding = Math.max(insets.bottom, compact ? spacing.lg : spacing.xl);

  const ready = contentHeight > 0;
  const leftover = height - (contentHeight + bottomPadding) + panelOverlap;
  const smallestPhoto = Math.max(height * 0.17, 108);
  const fits = leftover >= smallestPhoto;
  // Never more than about half the screen: past that the form looks lost.
  const photoHeight = Math.round(Math.min(Math.max(leftover, smallestPhoto), height * 0.5));

  const frame = useEntrance(2, ready, { stagger: 60 });
  const content = useEntrance(contentSteps, ready, { delay: 140, replayKey: contentKey });

  // The photograph's height follows the form: when a message appears or the step
  // changes, it glides to its new size instead of jumping.
  const animatedPhotoHeight = useAnimatedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!ready) {
      return;
    }
    if (!placed.current || frame.reduceMotion !== false) {
      placed.current = true;
      animatedPhotoHeight.setValue(photoHeight);
      return;
    }
    const resize = Animated.timing(animatedPhotoHeight, {
      toValue: photoHeight,
      duration: duration.standard,
      easing: easing.standard,
      // Height is a layout property: the native driver cannot animate it.
      useNativeDriver: false,
    });
    resize.start();
    return () => resize.stop();
  }, [ready, photoHeight, animatedPhotoHeight, frame.reduceMotion]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        scrollEnabled={!fits || keyboardVisible}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        // No stretch past the top edge: it would show a gap above the photograph.
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.scroll}
      >
        <Animated.View
          style={[styles.photoFrame, { height: Animated.add(animatedPhotoHeight, panelTravel) }]}
        >
          <Animated.View style={[StyleSheet.absoluteFill, frame.settle(0)]}>
            {/* Atmosphere, not information: hidden from screen readers. */}
            <Image
              source={photos[photo].source}
              style={[
                styles.photo,
                coverRect(
                  { width, height: photoHeight + panelTravel },
                  photoAspect,
                  photos[photo].focus,
                  // Faces go in the middle of the part the panel leaves uncovered.
                  { x: width / 2, y: (photoHeight - panelOverlap) / 2 },
                ),
              ]}
              accessible={false}
              importantForAccessibility="no"
              accessibilityElementsHidden
            />
            <View style={[StyleSheet.absoluteFill, styles.tint]} />
            <View style={[styles.topShade, { height: insets.top + topShadeHeight }]} />
          </Animated.View>
          {/* The name alone: the supplied symbol files have a solid background, so they cannot sit on a picture. */}
          <Pressable
            // Development only: a long press on the name shows the welcome screens again.
            onLongPress={__DEV__ ? replayIntro : undefined}
            disabled={!__DEV__}
            accessible={false}
            style={[styles.brand, { top: insets.top + spacing.md, left: insets.left + spacing.xl }]}
          >
            <Wordmark color="textOnBrand" size={26} onPhoto />
          </Pressable>
        </Animated.View>
        <Animated.View
          style={[styles.panel, { paddingBottom: bottomPadding }, frame.lift(1, panelTravel)]}
        >
          <View
            style={[styles.content, compact && styles.contentCompact]}
            onLayout={(event) => setContentHeight(Math.round(event.nativeEvent.layout.height))}
          >
            <Animated.View style={[styles.titles, content.rise(0)]}>
              <AppText variant={compact ? 'title' : 'display'} style={styles.centered}>
                {title}
              </AppText>
              {subtitle !== undefined ? (
                <AppText color="textSecondary" style={styles.centered}>
                  {subtitle}
                </AppText>
              ) : null}
            </Animated.View>
            {Children.toArray(children).map((child, index) => (
              // The blocks are positional: they are never reordered.
              <Animated.View key={index} style={content.rise(index + 1)}>
                {child}
              </Animated.View>
            ))}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flexGrow: 1,
  },
  photoFrame: {
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  photo: {
    position: 'absolute',
  },
  tint: {
    // Keeps the status bar readable over bright skies and ties the three photographs together.
    backgroundColor: colors.photoTint,
  },
  topShade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    // Keeps the status bar and the name readable over a bright picture.
    backgroundImage: fadeFrom(colors.text, 0.5),
  },
  brand: {
    position: 'absolute',
  },
  panel: {
    flexGrow: 1,
    marginTop: -(panelOverlap + panelTravel),
    backgroundColor: colors.background,
    borderTopLeftRadius: panelOverlap,
    borderTopRightRadius: panelOverlap,
  },
  content: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    gap: spacing.xl,
  },
  contentCompact: {
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  titles: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});
