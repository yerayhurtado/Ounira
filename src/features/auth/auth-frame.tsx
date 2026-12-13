import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoLockup } from '@/components/brand/logo';
import { AppText } from '@/components/ui';
import { colors, maxContentWidth, radii, spacing } from '@/theme';

/** One photograph per screen. Sources and licenses: assets/photos/README.md. */
export type AuthPhoto = 'signIn' | 'signUp' | 'recovery';

const photos: Record<AuthPhoto, ImageSourcePropType> = {
  signIn: require('../../../assets/photos/auth/sign-in.jpg'),
  signUp: require('../../../assets/photos/auth/sign-up.jpg'),
  recovery: require('../../../assets/photos/auth/recovery.jpg'),
};

/** How far the form panel rises over the photograph. */
const panelOverlap = 28;

/**
 * The photograph takes a little over a third of the screen: enough to set the tone
 * without pushing the form off small phones, where it takes less.
 */
function photoHeight(windowHeight: number): number {
  const share = windowHeight < 700 ? 0.3 : 0.38;
  return Math.round(Math.min(Math.max(windowHeight * share, 180), 400));
}

/**
 * Frame for the signed-out screens: a family photograph on top and the form on a
 * panel that rises over it. Everything scrolls together, so on a small phone or
 * with the keyboard open no field or button is out of reach.
 */
export function AuthFrame({
  photo,
  title,
  subtitle,
  children,
}: {
  photo: AuthPhoto;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        // No stretch past the top edge: it would show a gap above the photograph.
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.scroll}
      >
        <View style={{ height: photoHeight(height) + panelOverlap }}>
          {/* Atmosphere, not information: hidden from screen readers. */}
          <Image
            source={photos[photo]}
            resizeMode="cover"
            style={styles.photo}
            accessible={false}
            importantForAccessibility="no"
            accessibilityElementsHidden
          />
          <View style={[StyleSheet.absoluteFill, styles.tint]} />
          <View
            style={[styles.brand, { top: insets.top + spacing.md, left: insets.left + spacing.lg }]}
          >
            <LogoLockup variant="primary" size={40} compact />
          </View>
        </View>
        <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, spacing.xl) }]}>
          <View style={styles.content}>
            <View style={styles.titles}>
              <AppText variant="display" style={styles.centered}>
                {title}
              </AppText>
              <AppText color="textSecondary" style={styles.centered}>
                {subtitle}
              </AppText>
            </View>
            {children}
          </View>
        </View>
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
  photo: {
    width: '100%',
    height: '100%',
  },
  tint: {
    // Keeps the status bar readable over bright skies and ties the three photographs together.
    backgroundColor: colors.photoTint,
  },
  brand: {
    position: 'absolute',
    // The official logo file has a white background, so it sits on a white badge.
    backgroundColor: colors.surface,
    borderRadius: radii.full,
    paddingRight: spacing.lg,
    overflow: 'hidden',
  },
  panel: {
    flexGrow: 1,
    marginTop: -panelOverlap,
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
  titles: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});
