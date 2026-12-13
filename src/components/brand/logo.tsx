import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, radii, spacing, type ColorToken } from '@/theme';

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
 * The symbol with the product name beside it. `compact` sets the name smaller, for
 * small placements such as a badge.
 */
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
      <AppText
        variant={compact ? 'heading' : 'title'}
        color={nameColor[variant]}
        accessibilityRole="text"
      >
        {productName}
      </AppText>
    </View>
  );
}

/**
 * The logo for placing over a photograph. The supplied file has a white background
 * and no transparency, so it sits on a white badge instead of on the picture.
 */
export function LogoBadge() {
  return (
    <View style={styles.badge}>
      <LogoLockup variant="primary" size={40} compact />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.surface,
    borderRadius: radii.full,
    paddingRight: spacing.lg,
    overflow: 'hidden',
  },
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
