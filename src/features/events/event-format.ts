import type { TFunction } from 'i18next';

import {
  compareDays,
  eventSpan,
  isSameDay,
  toLocalDate,
  type CalendarDay,
  type CalendarMonth,
} from './calendar-dates';
import type { FamilyEvent } from './types';

/**
 * How dates and times of events are written, in the person's language and this
 * device's timezone. Screens put these values into translated sentences; nothing
 * here decides wording.
 */
type Timed = Pick<FamilyEvent, 'startsAt' | 'endsAt' | 'allDay'>;

const capitalize = (text: string, language: string) =>
  text.charAt(0).toLocaleUpperCase(language) + text.slice(1);

/** "16:30", or "4:30 PM" where that is how the language writes it. */
export function formatTime(instant: Date, language: string): string {
  return new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(instant);
}

/** "Miércoles, 10 de marzo". */
export function formatDayLong(day: CalendarDay, language: string): string {
  const text = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(toLocalDate(day));
  return capitalize(text, language);
}

/** "10 mar", for the ends of a period. */
export function formatDayShort(day: CalendarDay, language: string): string {
  return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).format(
    toLocalDate(day),
  );
}

/** "Mié, 10 mar", with the year when it is not the current one. For compact controls. */
export function formatDayCompact(day: CalendarDay, language: string, currentYear: number): string {
  const text = new Intl.DateTimeFormat(language, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: day.year === currentYear ? undefined : 'numeric',
  }).format(toLocalDate(day));
  return capitalize(text, language);
}

/** "Mié": the weekday in a few letters, for a date drawn as a small tile. */
export function formatWeekdayShort(day: CalendarDay, language: string): string {
  const text = new Intl.DateTimeFormat(language, { weekday: 'short' }).format(toLocalDate(day));
  // Some languages abbreviate with a full stop, which is noise at this size.
  return capitalize(text.replace(/\.$/, ''), language);
}

/** The hour alone, as the language writes it: "16" or "4 PM". */
export function formatHour(hours: number, language: string): string {
  return new Intl.DateTimeFormat(language, { hour: 'numeric' }).format(
    new Date(2027, 0, 1, hours, 0),
  );
}

/** "Marzo de 2027". */
export function formatMonthTitle(month: CalendarMonth, language: string): string {
  const text = new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(
    toLocalDate({ ...month, day: 1 }),
  );
  return capitalize(text, language);
}

/** One letter or two per weekday, in the order of the given week. */
export function formatWeekdayInitials(week: CalendarDay[], language: string): string[] {
  const format = new Intl.DateTimeFormat(language, { weekday: 'narrow' });
  return week.map((day) => format.format(toLocalDate(day)).toLocaleUpperCase(language));
}

/**
 * What an event's line in one day's agenda says about time. An event that crosses
 * midnight reads differently on each of its days.
 */
export type AgendaTime =
  | { kind: 'allDay' }
  | { kind: 'range'; start: string; end: string }
  | { kind: 'from'; start: string }
  | { kind: 'until'; end: string };

export function agendaTime(event: Timed, day: CalendarDay, language: string): AgendaTime {
  if (event.allDay) {
    return { kind: 'allDay' };
  }
  const { first, last } = eventSpan(event);
  const start = formatTime(new Date(event.startsAt), language);
  const end = formatTime(new Date(event.endsAt), language);
  const startsHere = isSameDay(first, day);
  const endsHere = isSameDay(last, day);
  if (startsHere && endsHere) {
    return { kind: 'range', start, end };
  }
  if (startsHere) {
    return { kind: 'from', start };
  }
  return endsHere ? { kind: 'until', end } : { kind: 'allDay' };
}

/** The whole period of an event, for its own screen. */
export type EventWhen =
  | { kind: 'timed'; day: string; start: string; end: string }
  | { kind: 'allDay'; day: string }
  | { kind: 'range'; start: string; end: string }
  | { kind: 'allDayRange'; start: string; end: string };

export function eventWhen(event: Timed, language: string): EventWhen {
  const { first, last } = eventSpan(event);
  const oneDay = compareDays(first, last) === 0;
  if (event.allDay) {
    return oneDay
      ? { kind: 'allDay', day: formatDayLong(first, language) }
      : {
          kind: 'allDayRange',
          start: formatDayShort(first, language),
          end: formatDayShort(last, language),
        };
  }
  const start = formatTime(new Date(event.startsAt), language);
  const end = formatTime(new Date(event.endsAt), language);
  return oneDay
    ? { kind: 'timed', day: formatDayLong(first, language), start, end }
    : {
        kind: 'range',
        start: `${formatDayShort(first, language)}, ${start}`,
        end: `${formatDayShort(last, language)}, ${end}`,
      };
}

/** The whole period of an event as one line of text. */
export function whenText(when: EventWhen, t: TFunction): string {
  switch (when.kind) {
    case 'timed':
      return t('events.when.timed', when);
    case 'allDay':
      return t('events.when.allDay', when);
    case 'range':
      return t('events.when.range', when);
    case 'allDayRange':
      return t('events.when.allDayRange', when);
  }
}
