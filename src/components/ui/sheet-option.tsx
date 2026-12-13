import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, minTouchTarget, radii, spacing } from '@/theme';

import { AppText } from './app-text';

export type SheetOptionProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  hint?: string;
  /** Leave out for something that is not available yet: it is shown, but cannot be pressed. */
  onPress?: () => void;
  /** Said and shown in place of the arrow when there is no `onPress`, such as "Coming soon". */
  unavailableLabel?: string;
};

/** One choice in a bottom sheet: an icon, what it does, and where it leads. */
export function SheetOption({ icon, label, hint, onPress, unavailableLabel }: SheetOptionProps) {
  const available = onPress !== undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        available || unavailableLabel === undefined ? label : `${label}. ${unavailableLabel}`
      }
      accessibilityHint={hint}
      accessibilityState={{ disabled: !available }}
      disabled={!available}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
    >
      <View style={[styles.icon, !available && styles.iconMuted]}>
        <Ionicons name={icon} size={22} color={available ? colors.brand : colors.textSecondary} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" color={available ? 'text' : 'textSecondary'}>
          {label}
        </AppText>
        {hint !== undefined ? (
          <AppText variant="caption" color="textSecondary">
            {hint}
          </AppText>
        ) : null}
      </View>
      {available ? (
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      ) : unavailableLabel !== undefined ? (
        <View style={styles.tag}>
          <AppText variant="caption" color="textSecondary">
            {unavailableLabel}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceBrandSubtle,
  },
  iconMuted: {
    backgroundColor: colors.surfaceMuted,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  tag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
});
