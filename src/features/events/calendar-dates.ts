import type { FamilyEvent } from './types';

/**
 * Calendar arithmetic for the events feature, kept free of React and of any date
 * library. A `CalendarDay` is a date on the wall calendar with no time and no zone;
 * instants only appear where an event's stored times are read or written.
 */
export type CalendarDay = { year: number; month: number; day: number };

const msPerDay = 86_400_000;
const pad = (value: number) => String(value).padStart(2, '0');

/** `2027-03-09`: sorts correctly as text and is used to index events by day. */
export function dayKey(day: CalendarDay): string {
  return `${day.year}-${pad(day.month)}-${pad(day.day)}`;
}

export function parseDayKey(key: string): CalendarDay | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (match === null) {
    return null;
  }
  const day = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  // Rejects dates that do not exist, such as 2027-02-31.
  return dayKey(fromUtc(toUtc(day))) === key ? day : null;
}

/** The day's position on a zone-free timeline, used only to add and compare days. */
function toUtc(day: CalendarDay): number {
  return Date.UTC(day.year, day.month - 1, day.day);
}

function fromUtc(ms: number): CalendarDay {
  const date = new Date(ms);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** The calendar day an instant falls on, on this device. */
export function localDay(instant: Date): CalendarDay {
  return { year: instant.getFullYear(), month: instant.getMonth() + 1, day: instant.getDate() };
}

export function addDays(day: CalendarDay, amount: number): CalendarDay {
  return fromUtc(toUtc(day) + amount * msPerDay);
}

export function isSameDay(a: CalendarDay, b: CalendarDay): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function compareDays(a: CalendarDay, b: CalendarDay): number {
  return toUtc(a) - toUtc(b);
}

export type CalendarMonth = { year: number; month: number };

export function addMonths(month: CalendarMonth, amount: number): CalendarMonth {
  const index = month.year * 12 + (month.month - 1) + amount;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function monthKey(month: CalendarMonth): string {
  return `${month.year}-${pad(month.month)}`;
}

/** A local `Date` for a day and a time on this device. Noon keeps date-only formatting safe. */
export function toLocalDate(day: CalendarDay, hours = 12, minutes = 0): Date {
  return new Date(day.year, day.month - 1, day.day, hours, minutes, 0, 0);
}

/**
 * The weeks a month view shows: whole weeks, starting on `weekStartsOn` (0 Sunday,
 * 1 Monday, ...), with the days of the neighbouring months that fill the first and
 * last rows.
 */
export function monthGrid(month: CalendarMonth, weekStartsOn: number): CalendarDay[][] {
  const first: CalendarDay = { year: month.year, month: month.month, day: 1 };
  const weekday = new Date(toUtc(first)).getUTCDay();
  const lead = (weekday - weekStartsOn + 7) % 7;
  const daysInMonth = fromUtc(toUtc({ ...addMonths(month, 1), day: 1 }) - msPerDay).day;
  const weekCount = Math.ceil((lead + daysInMonth) / 7);
  const start = addDays(first, -lead);

  return Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: 7 }, (__, weekdayIndex) => addDays(start, week * 7 + weekdayIndex)),
  );
}

/**
 * The instants to ask the server for so that every event touching the month view is
 * returned. A day is added on each side because an all-day event is stored on UTC
 * days, which can sit up to a day away from this device's days.
 */
export function monthQueryRange(
  month: CalendarMonth,
  weekStartsOn: number,
): { from: string; to: string } {
  const weeks = monthGrid(month, weekStartsOn);
  const first = weeks[0]?.[0] ?? { ...month, day: 1 };
  const last = weeks[weeks.length - 1]?.[6] ?? { ...month, day: 28 };
  return {
    from: toLocalDate(addDays(first, -1), 0).toISOString(),
    to: toLocalDate(addDays(last, 2), 0).toISOString(),
  };
}

/** The stored instants of an all-day event covering `first` to `last`, both included. */
export function allDayInstants(
  first: CalendarDay,
  last: CalendarDay,
): { startsAt: string; endsAt: string } {
  return {
    startsAt: new Date(toUtc(first)).toISOString(),
    endsAt: new Date(toUtc(last) + msPerDay).toISOString(),
  };
}

type Timed = Pick<FamilyEvent, 'startsAt' | 'endsAt' | 'allDay'>;

/**
 * The first and last calendar day an event occupies, both included. An all-day
 * event reads its stored UTC days as plain dates, so it is the same day everywhere;
 * a timed event falls on whichever days its instants are on this device.
 */
export function eventSpan(event: Timed): { first: CalendarDay; last: CalendarDay } {
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  if (event.allDay) {
    return { first: fromUtc(start.getTime()), last: fromUtc(end.getTime() - msPerDay) };
  }
  // An event that ends exactly at midnight does not occupy the day that starts then.
  const first = localDay(start);
  const last = localDay(new Date(end.getTime() - 1));
  return { first, last: compareDays(last, first) < 0 ? first : last };
}

/** Every day key an event occupies, in order. */
export function eventDayKeys(event: Timed): string[] {
  const { first, last } = eventSpan(event);
  const count = Math.round((toUtc(last) - toUtc(first)) / msPerDay) + 1;
  return Array.from({ length: count }, (_, index) => dayKey(addDays(first, index)));
}

/** All-day events lead the day; the rest follow by start time, then by title. */
export function compareEvents<E extends Timed & { title: string }>(a: E, b: E): number {
  if (a.allDay !== b.allDay) {
    return a.allDay ? -1 : 1;
  }
  return (
    new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime() ||
    a.title.localeCompare(b.title)
  );
}

/** Events indexed by each day they occupy, each day's list already in display order. */
export function groupEventsByDay<E extends Timed & { title: string }>(
  events: E[],
): Map<string, E[]> {
  const days = new Map<string, E[]>();
  for (const event of [...events].sort(compareEvents)) {
    for (const key of eventDayKeys(event)) {
      days.set(key, [...(days.get(key) ?? []), event]);
    }
  }
  return days;
}
