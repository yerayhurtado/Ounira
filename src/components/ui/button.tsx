import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { colors, minTouchTarget, radii, spacing, type ColorToken } from '@/theme';

import { AppText } from './app-text';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'destructive'
  /** Opens a destructive flow without shouting. The confirmation uses `destructive`. */
  | 'destructiveQuiet'
  /** Main action on a brand-colored background. */
  | 'inverse'
  /** Quiet action on a brand-colored background. */
  | 'inverseQuiet';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Shows a spinner and blocks presses, so an action cannot be submitted twice. */
  loading?: boolean;
  disabled?: boolean;
  /** For buttons that act as one choice in a set. Announced to screen readers. */
  selected?: boolean;
  accessibilityHint?: string;
  testID?: string;
};

type VariantStyle = {
  background: string;
  backgroundPressed: string;
  border: string;
  label: ColorToken;
};

const variantStyles: Record<ButtonVariant, VariantStyle> = {
  primary: {
    background: colors.brand,
    backgroundPressed: colors.brandPressed,
    border: colors.brand,
    label: 'textOnBrand',
  },
  secondary: {
    background: colors.surface,
    backgroundPressed: colors.surfaceMuted,
    border: colors.borderStrong,
    label: 'text',
  },
  tertiary: {
    background: 'transparent',
    backgroundPressed: colors.surfaceBrandSubtle,
    border: 'transparent',
    label: 'brand',
  },
  destructive: {
    background: colors.error,
    backgroundPressed: colors.errorPressed,
    border: colors.error,
    label: 'textOnDestructive',
  },
  destructiveQuiet: {
    background: 'transparent',
    backgroundPressed: colors.errorSurface,
    border: 'transparent',
    label: 'error',
  },
  inverse: {
    background: colors.surface,
    backgroundPressed: colors.surfaceBrandSubtle,
    border: colors.surface,
    label: 'brand',
  },
  inverseQuiet: {
    background: 'transparent',
    backgroundPressed: colors.brandPressed,
    border: 'transparent',
    label: 'textOnBrand',
  },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  selected,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const inactive = disabled || loading;
  const variantStyle = variantStyles[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      // aria-* props reach screen readers on iOS, Android and web alike.
      aria-disabled={inactive}
      aria-busy={loading}
      aria-selected={selected}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.container,
        {
          backgroundColor: pressed ? variantStyle.backgroundPressed : variantStyle.background,
          borderColor: variantStyle.border,
        },
        disabled && styles.disabled,
      ]}
    >
      {/* The label stays in the layout while loading so the button keeps its width. */}
      <AppText
        variant="label"
        color={variantStyle.label}
        style={[styles.label, loading && styles.hidden]}
      >
        {label}
      </AppText>
      {loading ? (
        <View style={[StyleSheet.absoluteFill, styles.spinner]}>
          <ActivityIndicator color={colors[variantStyle.label]} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  hidden: {
    opacity: 0,
  },
  spinner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
