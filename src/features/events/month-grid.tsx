import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, fontFamily, radii, spacing } from '@/theme';

import {
  dayKey,
  isSameDay,
  monthGrid,
  type CalendarDay,
  type CalendarMonth,
} from './calendar-dates';
import { formatWeekdayInitials } from './event-format';

export type MonthGridProps = {
  month: CalendarMonth;
  /** 0 is Sunday, 1 is Monday. */
  weekStartsOn: number;
  language: string;
  selected: CalendarDay;
  today: CalendarDay;
  /** Day keys that get a dot: the days with something on them. */
  marked?: ReadonlySet<string>;
  /**
   * A colour for a day, drawn as a short bar under it: who has the children that day,
   * where custody is shared. Whoever passes it says next to the grid what each means.
   */
  tint?: (day: CalendarDay) => string | undefined;
  /** What a screen reader says for a day, such as "Wednesday, 10 March, 2 events". */
  dayLabel: (day: CalendarDay) => string;
  onSelect: (day: CalendarDay) => void;
};

const cellHeight = 54;
const circle = 40;

/**
 * One month as a grid of days. Used by the calendar and by the day picker of the
 * event form, so a date is chosen the same way everywhere.
 */
export function MonthGrid({
  month,
  weekStartsOn,
  language,
  selected,
  today,
  marked,
  tint,
  dayLabel,
  onSelect,
}: MonthGridProps) {
  const weeks = monthGrid(month, weekStartsOn);
  const initials = formatWeekdayInitials(weeks[0] ?? [], language);

  return (
    <View>
      <View style={styles.week} importantForAccessibility="no-hide-descendants" aria-hidden>
        {initials.map((initial, index) => (
          // The same letter can stand for two weekdays, so position is the identity here.
          <View key={index} style={styles.weekday}>
            <AppText variant="caption" color="textSecondary">
              {initial}
            </AppText>
          </View>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={dayKey(week[0] ?? { ...month, day: 1 })} style={styles.week}>
          {week.map((day) => {
            const isSelected = isSameDay(day, selected);
            const isToday = isSameDay(day, today);
            const outside = day.month !== month.month;
            const colour = tint?.(day);
            return (
              <Pressable
                key={dayKey(day)}
                accessibilityRole="button"
                accessibilityLabel={dayLabel(day)}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelect(day)}
                style={styles.cell}
              >
                {({ pressed }) => (
                  <>
                    <View
                      style={[
                        styles.circle,
                        !outside && styles.circleInMonth,
                        isToday && styles.circleToday,
                        pressed && styles.circlePressed,
                        isSelected && styles.circleSelected,
                      ]}
                    >
                      <AppText
                        maxFontSizeMultiplier={1.3}
                        style={[
                          styles.number,
                          outside && styles.numberOutside,
                          isToday && styles.numberToday,
                          isSelected && styles.numberSelected,
                        ]}
                      >
                        {day.day}
                      </AppText>
                    </View>
                    <View style={styles.marks}>
                      {colour !== undefined ? (
                        <View
                          style={[
                            styles.tint,
                            { backgroundColor: colour },
                            outside && styles.tintOutside,
                          ]}
                        />
                      ) : null}
                      {colour === undefined || marked?.has(dayKey(day)) === true ? (
                        <View
                          style={[
                            styles.dot,
                            marked?.has(dayKey(day)) === true && styles.dotVisible,
                          ]}
                        />
                      ) : null}
                    </View>
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  week: {
    flexDirection: 'row',
  },
  weekday: {
    flex: 1,
    alignItems: 'center',
    paddingBottom: spacing.xs,
  },
  cell: {
    flex: 1,
    height: cellHeight,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  circle: {
    width: circle,
    height: circle,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  // Each day of the month is a chip of its own. The days that only complete a week are not.
  circleInMonth: {
    backgroundColor: colors.surface,
    boxShadow: '0 2px 6px rgba(20, 60, 34, 0.06)',
  },
  circleToday: {
    borderColor: colors.brand,
  },
  circlePressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  circleSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
    boxShadow: '0 6px 12px rgba(13, 63, 29, 0.24)',
  },
  number: {
    fontFamily: fontFamily.medium,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
  },
  numberOutside: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
  },
  numberToday: {
    color: colors.brand,
    fontFamily: fontFamily.semibold,
  },
  numberSelected: {
    color: colors.textOnBrand,
    fontFamily: fontFamily.semibold,
  },
  marks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 5,
  },
  tint: {
    width: 14,
    height: 4,
    borderRadius: radii.full,
  },
  tintOutside: {
    opacity: 0.35,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: radii.full,
    backgroundColor: 'transparent',
  },
  dotVisible: {
    backgroundColor: colors.brand,
  },
});
