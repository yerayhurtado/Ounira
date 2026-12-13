import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, fontFamily, minTouchTarget, radii, spacing } from '@/theme';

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
      <AppText variant="bodyStrong" style={styles.title} accessibilityLiveRegion="polite">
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
      style={styles.arrowTouch}
    >
      {({ pressed }) => (
        <View style={[styles.arrow, pressed && styles.pressed]}>
          <Ionicons name={icon} size={18} color={colors.brand} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    flex: 1,
    paddingLeft: spacing.xs,
    fontFamily: fontFamily.semibold,
  },
  // The touch areas are larger than the round controls drawn inside them.
  todayTouch: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxs,
  },
  today: {
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  todayText: {
    fontFamily: fontFamily.medium,
  },
  arrowTouch: {
    width: 42,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
