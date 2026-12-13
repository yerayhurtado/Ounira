import type { TextStyle } from 'react-native';

/**
 * Names registered by `useFonts` in the root layout. Three weights of the interface
 * typeface only: the design system asks us to avoid a wide spread of font weights.
 */
export const fontFamily = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  /** The product name only. Never used for interface text. */
  wordmark: 'Comfortaa_700Bold',
} as const;

export const typography = {
  /** Welcome screens only. */
  hero: { fontFamily: fontFamily.semibold, fontSize: 36, lineHeight: 44 },
  display: { fontFamily: fontFamily.semibold, fontSize: 30, lineHeight: 38 },
  title: { fontFamily: fontFamily.semibold, fontSize: 22, lineHeight: 30 },
  heading: { fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fontFamily.medium, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
