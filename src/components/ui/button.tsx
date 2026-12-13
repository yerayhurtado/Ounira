import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  colors,
  gradients,
  minTouchTarget,
  radii,
  shadows,
  spacing,
  type ColorToken,
  useDisplayScale,
} from '@/theme';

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
  /** A small picture of the action, before its label. */
  icon?: ComponentProps<typeof Ionicons>['name'];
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
  icon,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const inactive = disabled || loading;
  const variantStyle = variantStyles[variant];
  const scale = useDisplayScale();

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
          minHeight: minTouchTarget * scale,
          backgroundColor: pressed ? variantStyle.backgroundPressed : variantStyle.background,
          borderColor: variantStyle.border,
        },
        // The main action is lit like the brand surfaces, and lifts off the page.
        variant === 'primary' && !pressed && styles.primary,
        variant === 'primary' && !pressed && !inactive && styles.primaryRaised,
        disabled && styles.disabled,
      ]}
    >
      {/* The label stays in the layout while loading so the button keeps its width. */}
      <View style={[styles.content, loading && styles.hidden]}>
        {icon !== undefined ? (
          <Ionicons name={icon} size={20} color={colors[variantStyle.label]} />
        ) : null}
        <AppText variant="label" color={variantStyle.label} style={styles.label}>
          {label}
        </AppText>
      </View>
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundImage: gradients.brand,
  },
  primaryRaised: {
    boxShadow: shadows.card,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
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
