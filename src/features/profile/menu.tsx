import { Ionicons } from '@expo/vector-icons';
import { Children, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

const markSize = 40;

/** A named group of rows on one card, such as "Preferences". */
export function MenuGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <AppText
        variant="label"
        color="textSecondary"
        accessibilityRole="header"
        style={styles.title}
      >
        {title}
      </AppText>
      <View style={styles.card}>
        {Children.toArray(children).map((row, index) => (
          // Rows never reorder, so their position identifies them.
          <View key={index}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

export type MenuRowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  /** What is behind the row, in a few words. */
  hint?: string;
  /** The current choice, shown on the right, such as the language in use. */
  value?: string;
  /** Leave out for something that does not exist yet: the row is shown, but cannot be pressed. */
  onPress?: () => void;
  /** Said and shown in place of the arrow when there is no `onPress`, such as "Coming soon". */
  unavailableLabel?: string;
};

/**
 * One line of the account menu: what it is, a few words about it, and either where
 * it leads or that it is not there yet. A row that cannot be opened says so instead
 * of pretending.
 */
export function MenuRow({ icon, label, hint, value, onPress, unavailableLabel }: MenuRowProps) {
  const available = onPress !== undefined;
  const spoken = [label, value, available ? undefined : unavailableLabel]
    .filter((part) => part !== undefined)
    .join('. ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !available }}
      disabled={!available}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.mark, !available && styles.markQuiet]}>
        <Ionicons name={icon} size={20} color={available ? colors.brand : colors.textSecondary} />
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
        <>
          {value !== undefined ? (
            <AppText variant="label" color="brand" numberOfLines={1}>
              {value}
            </AppText>
          ) : null}
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </>
      ) : unavailableLabel !== undefined ? (
        <View style={styles.soon}>
          <AppText variant="caption" color="textSecondary">
            {unavailableLabel}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.sm,
  },
  title: {
    paddingHorizontal: spacing.xs,
  },
  card: {
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    // Starts where the words start, past the round mark.
    marginLeft: spacing.lg + markSize + spacing.md,
    backgroundColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget + spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  mark: {
    width: markSize,
    height: markSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  markQuiet: {
    backgroundColor: colors.surfaceMuted,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  soon: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
});
