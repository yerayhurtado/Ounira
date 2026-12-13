import { StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import {
  colors,
  typography,
  useDisplayScale,
  type ColorToken,
  type TypographyVariant,
} from '@/theme';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorToken;
  /** For the few places with no room to grow, such as a tab's label: the most the text is enlarged. */
  maxDisplayScale?: number;
};

const headingVariants: readonly TypographyVariant[] = ['hero', 'display', 'title', 'heading'];

/**
 * The only way screens should render text, so type and color always come from tokens.
 * Heading variants are announced as headings by screen readers. The text is drawn at
 * the display scale in use, so a profile that asks for larger print gets it everywhere.
 */
export function AppText({
  variant = 'body',
  color = 'text',
  maxDisplayScale,
  style,
  ...rest
}: AppTextProps) {
  const displayScale = useDisplayScale();
  const scale =
    maxDisplayScale === undefined ? displayScale : Math.min(displayScale, maxDisplayScale);
  const base = [typography[variant], { color: colors[color] }, style];
  // The size may come from the variant or from the caller's own style: enlarge whichever won.
  const { fontSize, lineHeight }: TextStyle =
    StyleSheet.flatten(base as StyleProp<TextStyle>) ?? {};

  return (
    <Text
      accessibilityRole={headingVariants.includes(variant) ? 'header' : undefined}
      {...rest}
      style={
        scale === 1
          ? base
          : [
              base,
              {
                fontSize: fontSize !== undefined ? fontSize * scale : undefined,
                lineHeight: lineHeight !== undefined ? lineHeight * scale : undefined,
              },
            ]
      }
    />
  );
}
