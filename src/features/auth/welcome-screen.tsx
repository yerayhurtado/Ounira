import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components/ui';
import { colors, maxContentWidth, radii, spacing } from '@/theme';

import { markIntroSeen } from './intro-store';

const slides = ['care', 'coordination', 'everyday'] as const;

/**
 * First-run welcome: three short screens about what Ounira is for, then a choice
 * between creating an account and signing in. Shown once per device.
 */
export function WelcomeScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  // Slides are sized explicitly: a horizontal scroll view does not stretch its children.
  const [pagerHeight, setPagerHeight] = useState(0);

  const isLast = index === slides.length - 1;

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

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          {/* The product name is a proper noun and is never translated. */}
          {/* eslint-disable-next-line react/jsx-no-literals */}
          <AppText variant="heading" color="textOnBrand" accessibilityRole="text">
            Ounira
          </AppText>
          {isLast ? null : (
            <Button
              label={t('welcome.skip')}
              variant="inverseQuiet"
              onPress={() => goTo(slides.length - 1)}
            />
          )}
        </View>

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
            <View
              key={slide}
              style={[styles.slide, { width, height: pagerHeight }]}
              accessible
              accessibilityLabel={t('welcome.slideLabel', {
                current: slideIndex + 1,
                total: slides.length,
                title: t(`welcome.slides.${slide}.title`),
                body: t(`welcome.slides.${slide}.body`),
              })}
            >
              <View style={styles.slideContent}>
                <AppText variant="hero" color="textOnBrand">
                  {t(`welcome.slides.${slide}.title`)}
                </AppText>
                <AppText color="textOnBrandSecondary">{t(`welcome.slides.${slide}.body`)}</AppText>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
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
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.brand,
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingLeft: spacing.xl,
    paddingRight: spacing.sm,
  },
  pager: {
    flex: 1,
  },
  slide: {
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  slideContent: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    gap: spacing.lg,
  },
  footer: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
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
    // Keeps the footer the same height on every slide, so the text does not jump.
    minHeight: 104,
    justifyContent: 'flex-end',
  },
});
