import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Image,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/brand/logo';
import { AppText, Button } from '@/components/ui';
import { coverRect, type FocalPoint } from '@/lib/layout/cover-rect';
import { useAnimatedValue, useEntrance, useNativeDriver } from '@/lib/motion/entrance';
import {
  colors,
  duration,
  easing,
  fadeFrom,
  fadeInto,
  maxContentWidth,
  radii,
  spacing,
} from '@/theme';

import { markIntroSeen } from './intro-store';

const slides = ['care', 'coordination', 'everyday'] as const;
type Slide = (typeof slides)[number];

/**
 * One photograph per slide. Sources and licenses: assets/images/README.md.
 * `focus` marks where the faces are, so they stay in view however the picture is cut.
 */
const photos: Record<Slide, { source: ImageSourcePropType; focus: FocalPoint }> = {
  care: {
    source: require('../../../assets/images/onboarding/care.jpg'),
    focus: { x: 0.48, y: 0.3 },
  },
  coordination: {
    source: require('../../../assets/images/onboarding/coordination.jpg'),
    focus: { x: 0.4, y: 0.45 },
  },
  everyday: {
    source: require('../../../assets/images/onboarding/everyday.jpg'),
    focus: { x: 0.65, y: 0.42 },
  },
};

/** All three files are cropped square. */
const photoAspect = 1;

/** The panel has no hard top edge: it fades into the photograph over this height at most. */
const longestFade = 144;
/** How far the panel travels when it arrives. The photograph continues under it that far. */
const panelTravel = 40;

/** Height of the shade at the top of the photograph, below the status bar. */
const topShadeHeight = 120;

const dotSize = 6;
const activeDotWidth = 24;

/**
 * First-run welcome: three short screens about what Ounira is for, each under its
 * own photograph, then a choice between creating an account and signing in. Shown
 * once per device.
 *
 * Each screen is laid out to fit: the photograph takes exactly the height the text
 * leaves free. A slide only scrolls when the text is set so large that it cannot fit.
 */
export function WelcomeScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  // Slides are sized explicitly: a horizontal scroll view does not stretch its children.
  const [pagerHeight, setPagerHeight] = useState(0);
  // Every panel is as tall as the longest text, so the photographs line up from slide to slide.
  const [textHeights, setTextHeights] = useState<Partial<Record<Slide, number>>>({});

  const isLast = index === slides.length - 1;
  const ready = pagerHeight > 0 && slides.every((slide) => textHeights[slide] !== undefined);
  const panelHeight = Math.max(0, ...slides.map((slide) => textHeights[slide] ?? 0));
  const leftover = pagerHeight - panelHeight;
  const smallestPhoto = Math.max(height * 0.3, 160);
  const fits = leftover >= smallestPhoto;
  const photoHeight = Math.round(Math.max(leftover, smallestPhoto));
  const fadeHeight = Math.round(Math.min(longestFade, photoHeight * 0.4));

  // Arrival: the photograph settles, the panel rises, then text, dots and buttons follow.
  const entrance = useEntrance(5, ready, { stagger: 80 });
  const still = entrance.reduceMotion === true;
  // The text of each slide follows the swipe: it rises into place as its slide arrives.
  const scrollX = useAnimatedValue(0);

  function goTo(nextIndex: number) {
    pager.current?.scrollTo({ x: nextIndex * width, animated: true });
    setIndex(nextIndex);
  }

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / width);
    if (nextIndex !== index && nextIndex >= 0 && nextIndex < slides.length) {
      setIndex(nextIndex);
    }
  }

  function setTextHeight(slide: Slide, nextHeight: number) {
    setTextHeights((current) =>
      current[slide] === nextHeight ? current : { ...current, [slide]: nextHeight },
    );
  }

  /** Opacity and lift of a slide's text for the current swipe position. */
  function followSwipe(slideIndex: number, lift: number) {
    const inputRange = [(slideIndex - 0.7) * width, slideIndex * width, (slideIndex + 0.7) * width];
    return {
      opacity: scrollX.interpolate({ inputRange, outputRange: [0, 1, 0], extrapolate: 'clamp' }),
      transform: [
        {
          translateY: scrollX.interpolate({
            inputRange,
            // Arrives from below, leaves upwards.
            outputRange: still ? [0, 0, 0] : [lift, 0, -lift / 2],
            extrapolate: 'clamp',
          }),
        },
      ],
    };
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Animated.ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
          useNativeDriver,
          listener: handleScroll,
        })}
        onLayout={(event) => setPagerHeight(Math.round(event.nativeEvent.layout.height))}
        style={styles.pager}
      >
        {slides.map((slide, slideIndex) => (
          <ScrollView
            key={slide}
            style={{ width, height: pagerHeight }}
            contentContainerStyle={styles.slide}
            scrollEnabled={!fits}
            showsVerticalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
          >
            <View style={[styles.photoFrame, { height: photoHeight + panelTravel }]}>
              <Animated.View style={[StyleSheet.absoluteFill, entrance.settle(0)]}>
                {ready ? (
                  // Atmosphere, not information: hidden from screen readers.
                  <Image
                    source={photos[slide].source}
                    style={[
                      styles.photo,
                      coverRect(
                        { width, height: photoHeight + panelTravel },
                        photoAspect,
                        photos[slide].focus,
                        // Faces go in the middle of the part the fade leaves clear.
                        { x: width / 2, y: (photoHeight - fadeHeight * 0.6) / 2 },
                      ),
                    ]}
                    accessible={false}
                    importantForAccessibility="no"
                    accessibilityElementsHidden
                  />
                ) : null}
                <View style={[StyleSheet.absoluteFill, styles.tint]} />
                <View style={[styles.topShade, { height: insets.top + topShadeHeight }]} />
              </Animated.View>
            </View>
            <Animated.View
              style={[
                styles.panel,
                { marginTop: -(fadeHeight + panelTravel) },
                entrance.lift(1, panelTravel),
              ]}
            >
              <View style={[styles.fade, { height: fadeHeight }]} pointerEvents="none" />
              <View style={[styles.sheet, { minHeight: panelHeight }]}>
                <Animated.View
                  style={[styles.slideContent, entrance.rise(2)]}
                  onLayout={(event) =>
                    setTextHeight(slide, Math.round(event.nativeEvent.layout.height))
                  }
                  accessible
                  accessibilityLabel={t('welcome.slideLabel', {
                    current: slideIndex + 1,
                    total: slides.length,
                    title: t(`welcome.slides.${slide}.title`),
                    body: t(`welcome.slides.${slide}.body`),
                  })}
                >
                  <Animated.View style={followSwipe(slideIndex, 28)}>
                    <AppText variant={height < 700 ? 'display' : 'hero'} color="textOnBrand">
                      {t(`welcome.slides.${slide}.title`)}
                    </AppText>
                  </Animated.View>
                  <Animated.View style={followSwipe(slideIndex, 44)}>
                    <AppText color="textOnBrandSecondary">
                      {t(`welcome.slides.${slide}.body`)}
                    </AppText>
                  </Animated.View>
                </Animated.View>
              </View>
            </Animated.View>
          </ScrollView>
        ))}
      </Animated.ScrollView>

      {/*
        Stays in place while the photographs change beneath it. The name alone: the
        supplied symbol files have a solid background, so they cannot sit on a picture.
      */}
      <Animated.View
        style={[
          styles.brand,
          { top: insets.top + spacing.md, left: insets.left + spacing.xl },
          entrance.fade(0),
        ]}
      >
        <Wordmark color="textOnBrand" size={26} onPhoto />
      </Animated.View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.xl }]}>
        <Animated.View
          style={[styles.dots, entrance.rise(3)]}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {slides.map((slide, slideIndex) => (
            <Dot key={slide} active={slideIndex === index} still={still} />
          ))}
        </Animated.View>
        <Animated.View style={entrance.rise(4)}>
          {/* Remounting on the last slide lets the new pair of buttons arrive, not swap. */}
          <Actions key={isLast ? 'choose' : 'continue'} still={still}>
            {isLast ? (
              <>
                <Button
                  label={t('welcome.createAccount')}
                  variant="inverse"
                  onPress={() => markIntroSeen('/sign-up')}
                />
                <Button
                  label={t('welcome.haveAccount')}
                  variant="inverseQuiet"
                  onPress={() => markIntroSeen('/sign-in')}
                />
              </>
            ) : (
              <>
                <Button
                  label={t('common.continue')}
                  variant="inverse"
                  onPress={() => goTo(index + 1)}
                />
                <Button
                  label={t('welcome.skip')}
                  variant="inverseQuiet"
                  onPress={() => goTo(slides.length - 1)}
                />
              </>
            )}
          </Actions>
        </Animated.View>
      </View>
    </View>
  );
}

/** A page dot that stretches into a short bar while its slide is showing. */
function Dot({ active, still }: { active: boolean; still: boolean }) {
  const progress = useAnimatedValue(active ? 1 : 0);

  useEffect(() => {
    if (still) {
      progress.setValue(active ? 1 : 0);
      return;
    }
    const change = Animated.timing(progress, {
      toValue: active ? 1 : 0,
      duration: duration.standard,
      easing: easing.standard,
      // Width is a layout property: the native driver cannot animate it.
      useNativeDriver: false,
    });
    change.start();
    return () => change.stop();
  }, [active, still, progress]);

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          width: progress.interpolate({
            inputRange: [0, 1],
            outputRange: [dotSize, activeDotWidth],
          }),
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
        },
      ]}
    />
  );
}

/** The pair of buttons under the dots. Fades in with a small lift each time it mounts. */
function Actions({ still, children }: { still: boolean; children: ReactNode }) {
  const arrival = useAnimatedValue(0);

  useEffect(() => {
    const arrive = Animated.timing(arrival, {
      toValue: 1,
      duration: duration.standard,
      easing: easing.enter,
      useNativeDriver,
    });
    arrive.start();
    return () => arrive.stop();
  }, [arrival]);

  return (
    <Animated.View
      style={[
        styles.actions,
        {
          opacity: arrival,
          transform: [
            {
              translateY: arrival.interpolate({
                inputRange: [0, 1],
                outputRange: [still ? 0 : 10, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.brand,
  },
  pager: {
    flex: 1,
  },
  slide: {
    flexGrow: 1,
  },
  photoFrame: {
    overflow: 'hidden',
    backgroundColor: colors.brandPressed,
  },
  photo: {
    position: 'absolute',
  },
  tint: {
    // Keeps the status bar readable over bright skies and ties the photographs together.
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
  },
  fade: {
    backgroundImage: fadeInto(colors.brand),
  },
  sheet: {
    flexGrow: 1,
    backgroundColor: colors.brand,
  },
  slideContent: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    // The fade above already separates the title from the photograph.
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  footer: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.xl,
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dot: {
    height: dotSize,
    borderRadius: radii.full,
    backgroundColor: colors.textOnBrand,
  },
  actions: {
    gap: spacing.sm,
  },
});
