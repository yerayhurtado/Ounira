import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

export type MonthHeaderProps = {
  title: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
  /** Shown when the view has moved away from today, as the way back. */
  todayLabel?: string;
  onToday?: () => void;
};

/** The month being shown and the controls to move through the calendar. */
export function MonthHeader({
  title,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
  todayLabel,
  onToday,
}: MonthHeaderProps) {
  return (
    <View style={styles.header}>
      <AppText variant="title" style={styles.title} accessibilityLiveRegion="polite">
        {title}
      </AppText>
      {todayLabel !== undefined && onToday !== undefined ? (
        <Pressable
          accessibilityRole="button"
          onPress={onToday}
          style={({ pressed }) => [styles.today, pressed && styles.pressed]}
        >
          <AppText variant="label" color="brand">
            {todayLabel}
          </AppText>
        </Pressable>
      ) : null}
      <Arrow icon="chevron-back" label={previousLabel} onPress={onPrevious} />
      <Arrow icon="chevron-forward" label={nextLabel} onPress={onNext} />
    </View>
  );
}

function Arrow({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={22} color={colors.brand} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    // Pulls the last arrow's touch area out so its icon lines up with the page margin.
    marginRight: -spacing.sm,
    marginBottom: spacing.sm,
  },
  title: {
    flex: 1,
  },
  today: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
  },
  arrow: {
    width: 44,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
