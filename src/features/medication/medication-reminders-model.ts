/**
 * Which medication reminders a phone sets on its own clock, worked out from the
 * medicines alone so that it needs no connection. Free of React and of the platform.
 */
import {
  addDays,
  dayKey,
  localDay,
  parseDayKey,
  type CalendarDay,
} from '@/features/events/calendar-dates';
import { dayIn } from '@/features/check-in/check-in-model';
import type { ClockTime } from '@/features/events/event-form-model';

import { parseClock, type Medication } from './medication-model';

/** How far ahead the phone sets reminders, and how many at most (a phone holds 64). */
export const reminderDays = 3;
export const maxReminders = 48;

const dayMs = 24 * 60 * 60_000;

/** How far a timezone's clock is ahead of UTC at an instant, in milliseconds. */
function offsetAt(timezone: string, instant: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instant);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const shown = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
  return shown - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The instant at which the clock of a timezone reads a day and a time. Where the
 * platform does not know the timezone, the phone's own clock is used.
 */
export function instantIn(timezone: string, day: CalendarDay, time: ClockTime): Date {
  try {
    const wall = Date.UTC(day.year, day.month - 1, day.day, time.hours, time.minutes);
    // Twice, so that a day on which the clocks change still lands on the right side.
    const guess = wall - offsetAt(timezone, new Date(wall));
    return new Date(wall - offsetAt(timezone, new Date(guess)));
  } catch {
    return new Date(day.year, day.month - 1, day.day, time.hours, time.minutes);
  }
}

/**
 * The moments in the coming days at which a person takes something, soonest first and
 * each once however many medicines are due then. A moment already answered is left
 * out, and so is a medicine on a day it is not taken or after its last day.
 */
export function upcomingDoses(
  medications: readonly Medication[],
  answered: ReadonlySet<number>,
  now: Date,
  days = reminderDays,
): Date[] {
  const until = now.getTime() + days * dayMs;
  const moments = new Set<number>();

  for (const medication of medications) {
    const today = parseDayKey(dayIn(medication.timezone, now) ?? '') ?? localDay(now);
    for (let ahead = 0; ahead <= days; ahead += 1) {
      const day = addDays(today, ahead);
      const weekday = new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
      if (
        !medication.weekdays.includes(weekday) ||
        (medication.endsOn !== null && dayKey(day) > medication.endsOn)
      ) {
        continue;
      }
      for (const text of medication.times) {
        const time = parseClock(text);
        if (time === null) {
          continue;
        }
        const moment = instantIn(medication.timezone, day, time).getTime();
        if (moment > now.getTime() && moment <= until && !answered.has(moment)) {
          moments.add(moment);
        }
      }
    }
  }

  return [...moments]
    .sort((a, b) => a - b)
    .slice(0, maxReminders)
    .map((moment) => new Date(moment));
}
