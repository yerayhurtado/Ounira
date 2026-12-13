import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, fontFamily, minTouchTarget, radii, shadows, spacing } from '@/theme';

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
      <Arrow icon="chevron-back" label={previousLabel} onPress={onPrevious} />
      <AppText
        variant="bodyStrong"
        numberOfLines={1}
        style={styles.title}
        accessibilityLiveRegion="polite"
      >
        {title}
      </AppText>
      {todayLabel !== undefined && onToday !== undefined ? (
        <Pressable accessibilityRole="button" onPress={onToday} style={styles.todayTouch}>
          {({ pressed }) => (
            <View style={[styles.today, pressed && styles.pressed]}>
              <AppText variant="caption" color="brand" style={styles.todayText}>
                {todayLabel}
              </AppText>
            </View>
          )}
        </Pressable>
      ) : null}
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
      style={styles.arrowTouch}
    >
      {({ pressed }) => (
        <View style={[styles.arrow, pressed && styles.pressed]}>
          <Ionicons name={icon} size={20} color={colors.brand} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamily.semibold,
  },
  // The touch areas are larger than the round controls drawn inside them.
  todayTouch: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxs,
  },
  today: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  todayText: {
    fontFamily: fontFamily.medium,
  },
  arrowTouch: {
    width: 44,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
