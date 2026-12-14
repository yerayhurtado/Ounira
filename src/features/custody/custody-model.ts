import { addDays, compareDays, type CalendarDay } from '@/features/events/calendar-dates';

/**
 * Shared custody as a family writes it down: which adult has the children on each
 * day of a cycle of one, two or four weeks that repeats by itself. Free of React so
 * the rules can be tested on their own. The database keeps the same pattern and
 * decides with it who hears about a child's medication.
 */
export const cycleWeeks = [1, 2, 4] as const;

export type CycleWeeks = (typeof cycleWeeks)[number];

export function toCycleWeeks(value: number): CycleWeeks {
  return cycleWeeks.find((weeks) => weeks === value) ?? 1;
}

export type CustodySchedule = {
  /** The first day of the cycle. It repeats from there in both directions. */
  startsOn: CalendarDay;
  weeks: CycleWeeks;
  /** Who has the children on each day of the cycle. Null: nobody written down. */
  days: (string | null)[];
  updatedBy: string | null;
  updatedAt: string;
};

/** What the screen edits: a cycle whose first day is the Monday of the week in course. */
export type CustodyPattern = { weeks: CycleWeeks; days: (string | null)[] };

export type CustodyDraft = CustodyPattern & { startsOn: CalendarDay };

const msPerDay = 86_400_000;

const mod = (value: number, by: number) => ((value % by) + by) % by;

/** The Monday of the week a day is in. Custody weeks run from Monday to Sunday. */
export function mondayOf(day: CalendarDay): CalendarDay {
  const weekday = new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
  return addDays(day, -mod(weekday - 1, 7));
}

/** Who the pattern names for a day, far ahead or long ago. */
export function custodianOn(schedule: CustodySchedule, day: CalendarDay): string | null {
  const offset = Math.round(compareDays(day, schedule.startsOn) / msPerDay);
  return schedule.days[mod(offset, schedule.weeks * 7)] ?? null;
}

/**
 * The pattern as the screen shows it: starting on the Monday of this week, so that
 * its first week is always "this week". Adults who are no longer in the family leave
 * their days with nobody. With nothing written yet, one empty week.
 */
export function patternFrom(
  schedule: CustodySchedule | null,
  today: CalendarDay,
  adultIds: readonly string[],
): CustodyPattern {
  if (schedule === null) {
    return { weeks: 1, days: Array<string | null>(7).fill(null) };
  }
  const monday = mondayOf(today);
  return {
    weeks: schedule.weeks,
    days: Array.from({ length: schedule.weeks * 7 }, (_, index) => {
      const adult = custodianOn(schedule, addDays(monday, index));
      return adult !== null && adultIds.includes(adult) ? adult : null;
    }),
  };
}

/** A longer cycle starts as the shorter one repeated; a shorter one keeps its first weeks. */
export function resizePattern(pattern: CustodyPattern, weeks: CycleWeeks): CustodyPattern {
  return {
    weeks,
    days: Array.from(
      { length: weeks * 7 },
      (_, index) => pattern.days[index % pattern.days.length] ?? null,
    ),
  };
}

/** Gives a day of the cycle to an adult, or to nobody. */
export function paintDay(
  pattern: CustodyPattern,
  index: number,
  adult: string | null,
): CustodyPattern {
  return { ...pattern, days: pattern.days.map((who, at) => (at === index ? adult : who)) };
}

export function isSamePattern(a: CustodyPattern, b: CustodyPattern): boolean {
  return a.weeks === b.weeks && a.days.every((who, index) => who === b.days[index]);
}

/** What is saved: the pattern, anchored on the Monday of the week in course. */
export function toCustodyDraft(pattern: CustodyPattern, today: CalendarDay): CustodyDraft {
  return { ...pattern, startsOn: mondayOf(today) };
}

/** The days of one week of the pattern, Monday first, as positions in the cycle. */
export function weekOf(pattern: CustodyPattern, week: number): number[] {
  return Array.from({ length: 7 }, (_, day) => week * 7 + day);
}
