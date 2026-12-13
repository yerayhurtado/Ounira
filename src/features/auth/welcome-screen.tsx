import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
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

import { LogoBadge } from '@/components/brand/logo';
import { AppText, Button } from '@/components/ui';
import { coverRect, type FocalPoint } from '@/lib/layout/cover-rect';
import { colors, maxContentWidth, radii, spacing } from '@/theme';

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

/** How far the text panel rises over the photograph. */
const panelOverlap = 28;

/**
 * First-run welcome: three short screens about what Ounira is for, each under its
 * own photograph, then a choice between creating an account and signing in. Shown
 * once per device.
 */
export function WelcomeScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  // Slides are sized explicitly: a horizontal scroll view does not stretch its children.
  const [pagerHeight, setPagerHeight] = useState(0);
  // Every panel is as tall as the longest text, so the photographs line up from slide to slide.
  const [textHeights, setTextHeights] = useState<Partial<Record<Slide, number>>>({});

  const isLast = index === slides.length - 1;
  const measured = slides.every((slide) => textHeights[slide] !== undefined);
  const panelHeight = Math.max(0, ...slides.map((slide) => textHeights[slide] ?? 0));
  // The photograph takes what the text leaves, and never less than a third of the
  // screen: with very large text the slide scrolls instead of squeezing the picture.
  const photoHeight = Math.round(
    Math.max(pagerHeight - panelHeight + panelOverlap, height * 0.33, 180),
  );

  function goTo(nextIndex: number) {
    scrollView.current?.scrollTo({ x: nextIndex * width, animated: true });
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

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        ref={scrollView}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onLayout={(event) => setPagerHeight(event.nativeEvent.layout.height)}
        style={styles.pager}
      >
        {slides.map((slide, slideIndex) => (
          <ScrollView
            key={slide}
            style={{ width, height: pagerHeight }}
            contentContainerStyle={styles.slide}
            showsVerticalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
          >
            <View style={[styles.photoFrame, { height: photoHeight }]}>
              {measured && pagerHeight > 0 ? (
                // Atmosphere, not information: hidden from screen readers.
                <Image
                  source={photos[slide].source}
                  style={[
                    styles.photo,
                    coverRect({ width, height: photoHeight }, photoAspect, photos[slide].focus),
                  ]}
                  accessible={false}
                  importantForAccessibility="no"
                  accessibilityElementsHidden
                />
              ) : null}
              <View style={[StyleSheet.absoluteFill, styles.tint]} />
            </View>
            <View style={[styles.panel, { minHeight: panelHeight }]}>
              <View
                style={styles.slideContent}
                onLayout={(event) => setTextHeight(slide, event.nativeEvent.layout.height)}
                accessible
                accessibilityLabel={t('welcome.slideLabel', {
                  current: slideIndex + 1,
                  total: slides.length,
                  title: t(`welcome.slides.${slide}.title`),
                  body: t(`welcome.slides.${slide}.body`),
                })}
              >
                <AppText variant={height < 700 ? 'display' : 'hero'} color="textOnBrand">
                  {t(`welcome.slides.${slide}.title`)}
                </AppText>
                <AppText color="textOnBrandSecondary">{t(`welcome.slides.${slide}.body`)}</AppText>
              </View>
            </View>
          </ScrollView>
        ))}
      </ScrollView>

      {/* Stays in place while the photographs change beneath it. */}
      <View
        style={[styles.brand, { top: insets.top + spacing.md, left: insets.left + spacing.lg }]}
      >
        <LogoBadge />
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.xl }]}>
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no">
          {slides.map((slide, slideIndex) => (
            <View
              key={slide}
              style={[styles.dot, slideIndex === index ? styles.dotActive : styles.dotInactive]}
            />
          ))}
        </View>
        {isLast ? (
          <View style={styles.actions}>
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
          </View>
        ) : (
          <View style={styles.actions}>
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
          </View>
        )}
      </View>
    </View>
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
  brand: {
    position: 'absolute',
  },
  panel: {
    flexGrow: 1,
    marginTop: -panelOverlap,
    backgroundColor: colors.brand,
    borderTopLeftRadius: panelOverlap,
    borderTopRightRadius: panelOverlap,
  },
  slideContent: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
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
    height: 6,
    borderRadius: radii.full,
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.textOnBrand,
  },
  dotInactive: {
    width: 6,
    backgroundColor: colors.textOnBrandSecondary,
    opacity: 0.5,
  },
  actions: {
    gap: spacing.sm,
  },
});
