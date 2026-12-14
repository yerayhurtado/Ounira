import type { TFunction } from 'i18next';

import { parseDayKey } from '@/features/events/calendar-dates';
import { formatDayShort, formatTime } from '@/features/events/event-format';

import {
  everyDay,
  parseClock,
  weekOrder,
  type Medication,
  type MedicationSummary,
} from './medication-model';

/** A time of day as the person's language says it: "9:00", "9:00 AM". */
export function clockLabel(text: string, language: string): string {
  const time = parseClock(text);
  return time === null
    ? text
    : formatTime(new Date(2027, 0, 1, time.hours, time.minutes), language);
}

// The third of January 2027 is a Sunday.
const dayName = (day: number, language: string, width: 'short' | 'long') =>
  new Intl.DateTimeFormat(language, { weekday: width, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2027, 0, 3 + day)),
  );

export function weekdayLabel(day: number, language: string, width: 'short' | 'long' = 'short') {
  return dayName(day, language, width);
}

/** "Every day", or the days it is taken, in the order the person's week runs. */
export function weekdaysText(
  weekdays: readonly number[],
  language: string,
  firstWeekday: number,
  t: TFunction,
): string {
  if (everyDay.every((day) => weekdays.includes(day))) {
    return t('medication.everyDay');
  }
  return weekOrder(firstWeekday)
    .filter((day) => weekdays.includes(day))
    .map((day) => dayName(day, language, 'short'))
    .join(', ');
}

/** A day kept as `2027-03-10`, said as "10 Mar". */
export function dayText(key: string, language: string): string {
  const day = parseDayKey(key);
  return day === null ? key : formatDayShort(day, language);
}

/** "1 pill · 9:00, 21:00 · Every day", and "· Until 10 Mar" when it has a last day. */
export function scheduleText(
  medication: Medication,
  language: string,
  firstWeekday: number,
  t: TFunction,
): string {
  return [
    medication.dose,
    medication.times.map((time) => clockLabel(time, language)).join(', '),
    weekdaysText(medication.weekdays, language, firstWeekday, t),
    ...(medication.endsOn !== null
      ? [t('medication.until', { date: dayText(medication.endsOn, language) })]
      : []),
  ].join(' · ');
}

/** The one line about a person's medication, said to an adult or to the person themselves. */
export function summaryText(
  summary: MedicationSummary,
  audience: 'family' | 'own',
  language: string,
  t: TFunction,
): string {
  if (summary.kind === 'outOfStock') {
    return t(`medication.summary.${audience}.outOfStock`, { name: summary.name });
  }
  if (summary.kind === 'done' || summary.kind === 'none') {
    return t(`medication.summary.${audience}.${summary.kind}`);
  }
  return t(`medication.summary.${audience}.${summary.kind}`, {
    time: formatTime(new Date(summary.at), language),
  });
}
