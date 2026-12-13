import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import {
  colors,
  fontFamily,
  minTouchTarget,
  radii,
  spacing,
  typography,
  useDisplayScale,
} from '@/theme';

import { AppText } from './app-text';

export type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  /** Always visible. A placeholder is not a substitute for a label. */
  label: string;
  helper?: string;
  /** When set, replaces the helper and marks the field as invalid. */
  error?: string;
  /** A control shown inside the field at its trailing edge, such as a visibility toggle. */
  trailing?: ReactNode;
};

export function TextField({
  label,
  helper,
  error,
  trailing,
  editable = true,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const scale = useDisplayScale();
  const message = error ?? helper;

  return (
    <View style={styles.container}>
      <AppText variant="label">{label}</AppText>
      <View
        style={[
          styles.field,
          { minHeight: minTouchTarget * scale },
          focused && styles.fieldFocused,
          error !== undefined && styles.fieldError,
          !editable && styles.fieldDisabled,
        ]}
      >
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={message}
          aria-disabled={!editable}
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
          style={[styles.input, { fontSize: typography.body.fontSize * scale }]}
        />
        {trailing}
      </View>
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
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTouchTarget,
    borderRadius: radii.md,
    // Constant width so the field does not shift when the state changes.
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  fieldFocused: {
    borderColor: colors.focus,
  },
  fieldError: {
    borderColor: colors.error,
  },
  fieldDisabled: {
    backgroundColor: colors.surfaceMuted,
    opacity: 0.6,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: typography.body.fontSize,
  },
});
