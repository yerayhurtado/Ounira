import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomSheet } from '@/components/ui';
import { getFirstWeekday } from '@/lib/i18n/device';

import { addMonths, localDay, type CalendarDay } from './calendar-dates';
import { formatDayLong, formatMonthTitle } from './event-format';
import { MonthGrid } from './month-grid';
import { MonthHeader } from './month-header';

export type DayPickerSheetProps = {
  visible: boolean;
  title: string;
  value: CalendarDay;
  onSelect: (day: CalendarDay) => void;
  onClose: () => void;
};

/** Choosing a day on the same month grid the calendar uses. One tap chooses and closes. */
export function DayPickerSheet({ visible, title, value, onSelect, onClose }: DayPickerSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} title={title} closeLabel={t('common.close')} onClose={onClose}>
      <DayPicker
        value={value}
        onSelect={(day) => {
          onSelect(day);
          onClose();
        }}
      />
    </BottomSheet>
  );
}

/** Mounted each time the sheet opens, so it always starts on the month of the current value. */
function DayPicker({
  value,
  onSelect,
}: {
  value: CalendarDay;
  onSelect: (day: CalendarDay) => void;
}) {
  const { t, i18n } = useTranslation();
  const [today] = useState(() => localDay(new Date()));
  const [month, setMonth] = useState({ year: value.year, month: value.month });

  return (
    <View>
      <MonthHeader
        title={formatMonthTitle(month, i18n.language)}
        previousLabel={t('calendar.previousMonth')}
        nextLabel={t('calendar.nextMonth')}
        onPrevious={() => setMonth(addMonths(month, -1))}
        onNext={() => setMonth(addMonths(month, 1))}
      />
      <MonthGrid
        month={month}
        weekStartsOn={getFirstWeekday()}
        language={i18n.language}
        selected={value}
        today={today}
        dayLabel={(day) => formatDayLong(day, i18n.language)}
        onSelect={onSelect}
      />
    </View>
  );
}
