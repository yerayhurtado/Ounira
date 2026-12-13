import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { addMonths, type CalendarMonth } from './calendar-dates';
import { formatMonthTitle } from './event-format';
import { MonthGrid, type MonthGridProps } from './month-grid';
import { MonthHeader } from './month-header';

export type MonthCalendarProps = Omit<MonthGridProps, 'language'> & {
  onMonthChange: (month: CalendarMonth) => void;
  /** Given when the view has moved away from today: shows the way back. */
  onToday?: () => void;
};

/**
 * A month in its own card: which month it is, the controls to move, and the days as
 * round chips. The calendar tab and the day picker of the event form both use it, so
 * a date looks and is chosen the same way everywhere.
 */
export function MonthCalendar({ month, onMonthChange, onToday, ...grid }: MonthCalendarProps) {
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.card}>
      <MonthHeader
        title={formatMonthTitle(month, i18n.language)}
        previousLabel={t('calendar.previousMonth')}
        nextLabel={t('calendar.nextMonth')}
        onPrevious={() => onMonthChange(addMonths(month, -1))}
        onNext={() => onMonthChange(addMonths(month, 1))}
        todayLabel={onToday !== undefined ? t('calendar.today') : undefined}
        onToday={onToday}
      />
      <MonthGrid month={month} language={i18n.language} {...grid} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
});
