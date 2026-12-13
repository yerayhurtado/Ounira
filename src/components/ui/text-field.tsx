import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, fontFamily, minTouchTarget, radii, spacing, typography } from '@/theme';

import { AppText } from './app-text';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  /** Always visible. A placeholder is not a substitute for a label. */
  label: string;
  helper?: string;
  /** When set, replaces the helper and marks the field as invalid. */
  error?: string;
};

export function TextField({
  label,
  helper,
  error,
  editable = true,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const message = error ?? helper;

  return (
    <View style={styles.container}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={message}
        accessibilityState={{ disabled: !editable }}
        {...rest}
        editable={editable}
        placeholderTextColor={colors.textSecondary}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          focused && styles.inputFocused,
          error !== undefined && styles.inputError,
          !editable && styles.inputDisabled,
        ]}
      />
      {message !== undefined ? (
        <AppText
          variant="caption"
          color={error !== undefined ? 'error' : 'textSecondary'}
          accessibilityLiveRegion={error !== undefined ? 'polite' : 'none'}
        >
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  input: {
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    // Constant width so the field does not shift when the state changes.
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: typography.body.fontSize,
  },
  inputFocused: {
    borderColor: colors.focus,
  },
  inputError: {
    borderColor: colors.error,
  },
  inputDisabled: {
    backgroundColor: colors.surfaceMuted,
    opacity: 0.6,
  },
});
