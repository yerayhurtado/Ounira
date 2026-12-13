import { Text, type TextProps } from 'react-native';

import { colors, typography, type ColorToken, type TypographyVariant } from '@/theme';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorToken;
};

const headingVariants: readonly TypographyVariant[] = ['hero', 'display', 'title', 'heading'];

/**
 * The only way screens should render text, so type and color always come from tokens.
 * Heading variants are announced as headings by screen readers.
 */
export function AppText({ variant = 'body', color = 'text', style, ...rest }: AppTextProps) {
  return (
    <Text
      accessibilityRole={headingVariants.includes(variant) ? 'header' : undefined}
      {...rest}
      style={[typography[variant], { color: colors[color] }, style]}
    />
  );
}
