import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { isSameDay, type CalendarDay } from '@/features/events/calendar-dates';
import { formatWeekdayShort } from '@/features/events/event-format';
import { colors, fontFamily, gradients } from '@/theme';

export const dateTileWidth = 48;

/**
 * A date drawn the way a wall calendar shows it: the weekday over the day's number.
 * It answers "when?" before a word is read. Today is the green one.
 *
 * Decoration for sighted people: the date is also in the text or the label next to it.
 */
export function DateTile({ day, today }: { day: CalendarDay; today: CalendarDay }) {
  const { i18n } = useTranslation();
  const isToday = isSameDay(day, today);

  return (
    <View
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[styles.tile, isToday && styles.today]}
    >
      <AppText
        maxFontSizeMultiplier={1.2}
        style={[styles.weekday, isToday && styles.onToday]}
        numberOfLines={1}
      >
        {formatWeekdayShort(day, i18n.language)}
      </AppText>
      <AppText maxFontSizeMultiplier={1.2} style={[styles.number, isToday && styles.onToday]}>
        {day.day}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: dateTileWidth,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  today: {
    backgroundColor: colors.brand,
    backgroundImage: gradients.brand,
  },
  weekday: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.textSecondary,
  },
  number: {
    fontFamily: fontFamily.semibold,
    fontSize: 20,
    lineHeight: 24,
    color: colors.text,
  },
  onToday: {
    color: colors.textOnBrand,
  },
});
