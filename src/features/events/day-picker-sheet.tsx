import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from '@/components/ui';
import { getFirstWeekday } from '@/lib/i18n/device';

import { localDay, type CalendarDay } from './calendar-dates';
import { formatDayLong } from './event-format';
import { MonthCalendar } from './month-calendar';

export type DayPickerSheetProps = {
  visible: boolean;
  title: string;
  value: CalendarDay;
  onSelect: (day: CalendarDay) => void;
  onClose: () => void;
};

/** Choosing a day on the same month card the calendar uses. One tap chooses and closes. */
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
  const { i18n } = useTranslation();
  const [today] = useState(() => localDay(new Date()));
  const [month, setMonth] = useState({ year: value.year, month: value.month });

  return (
    <MonthCalendar
      month={month}
      onMonthChange={setMonth}
      weekStartsOn={getFirstWeekday()}
      selected={value}
      today={today}
      dayLabel={(day) => formatDayLong(day, i18n.language)}
      onSelect={onSelect}
    />
  );
}
