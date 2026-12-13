import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { colors, fontFamily, type ColorToken } from '@/theme';

/**
 * The official Ounira symbol, shown from the supplied files exactly as delivered.
 *
 * The files are square JPEGs with no transparency: each one carries its own
 * background. So a variant only belongs on the surface it was drawn for:
 *
 *   primary     forest-green symbol on white  -> `surface` (white) areas
 *   reverse     white symbol on forest green  -> `brand` areas
 *   monochrome  charcoal symbol on white      -> `surface` areas where color is unavailable
 *
 * The symbol sits inside its canvas with the clear space the brand requires, so the
 * image is never cropped, padded, tinted, rotated or given a different aspect ratio.
 * `size` is the side of that whole canvas; the visible symbol is about 63% as wide.
 */
export type LogoVariant = 'primary' | 'reverse' | 'monochrome';

const sources: Record<LogoVariant, ImageSourcePropType> = {
  primary: require('../../../assets/brand/logo-primary.jpg'),
  reverse: require('../../../assets/brand/logo-reverse.jpg'),
  monochrome: require('../../../assets/brand/logo-monochrome.jpg'),
};

const nameColor: Record<LogoVariant, ColorToken> = {
  primary: 'brand',
  reverse: 'textOnBrand',
  monochrome: 'text',
};

/** The product name. A proper noun, never translated. */
const productName = 'Ounira';
/** How the name is written in the wordmark. */
const wordmark = 'ounira';

export type LogoSymbolProps = {
  variant: LogoVariant;
  /** Side of the square canvas, in points. */
  size: number;
  /** Set when the name is already written next to it, so it is not announced twice. */
  decorative?: boolean;
};

/** The symbol on its own, for compact placements. */
export function LogoSymbol({ variant, size, decorative = false }: LogoSymbolProps) {
  return (
    <Image
      source={sources[variant]}
      resizeMode="contain"
      style={{ width: size, height: size }}
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={decorative ? undefined : productName}
    />
  );
}

/**
 * The product name as a wordmark: lowercase, in its own rounded typeface (Comfortaa
 * Bold). It is the only place that typeface is used.
 *
 * `onPhoto` adds a soft shadow so the name stays readable over a picture. A wordmark
 * is a logo, not body text, so it grows only a little with the device's text size.
 */
export function Wordmark({
  color,
  size,
  onPhoto = false,
}: {
  color: ColorToken;
  /** Font size, in points. */
  size: number;
  onPhoto?: boolean;
}) {
  return (
    <Text
      accessibilityRole="text"
      accessibilityLabel={productName}
      maxFontSizeMultiplier={1.2}
      style={[
        styles.wordmark,
        { color: colors[color], fontSize: size, lineHeight: Math.round(size * 1.3) },
        onPhoto && styles.wordmarkOnPhoto,
      ]}
    >
      {wordmark}
    </Text>
  );
}

/** The symbol with the wordmark beside it. `compact` sets the name smaller. */
export function LogoLockup({
  variant,
  size,
  compact = false,
}: {
  variant: LogoVariant;
  size: number;
  compact?: boolean;
}) {
  return (
    <View
      style={styles.lockup}
      accessible
      accessibilityRole="image"
      accessibilityLabel={productName}
    >
      <LogoSymbol variant={variant} size={size} decorative />
      {/* No gap is added: the clear space built into the file separates symbol and name. */}
      <Wordmark color={nameColor[variant]} size={compact ? 18 : 24} />
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    fontFamily: fontFamily.wordmark,
  },
  wordmarkOnPhoto: {
    textShadowColor: colors.scrim,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
});
