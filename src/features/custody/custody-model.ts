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

/** Whether two patterns give every day to the same adult, whatever the length of their cycles. */
export function isSamePattern(a: CustodyPattern, b: CustodyPattern): boolean {
  return Array.from({ length: 28 }, (_, index) => index).every(
    (index) => (a.days[index % a.days.length] ?? null) === (b.days[index % b.days.length] ?? null),
  );
}

/** What is saved: the pattern, anchored on the Monday of the week in course. */
export function toCustodyDraft(pattern: CustodyPattern, today: CalendarDay): CustodyDraft {
  return { ...pattern, startsOn: mondayOf(today) };
}

/** The days of one week of the pattern, Monday first, as positions in the cycle. */
export function weekOf(pattern: CustodyPattern, week: number): number[] {
  return Array.from({ length: 7 }, (_, day) => week * 7 + day);
}

/**
 * The ways families usually share custody, so that nobody has to think in cycles. Each
 * is a few answers that become a pattern; "custom" is the pattern itself, day by day.
 * Days of the week are counted from Monday here: 0 is Monday, 6 is Sunday.
 */
export const arrangementKinds = [
  'alternateWeeks',
  'fixedDays',
  'weekdaysWeekends',
  'custom',
] as const;

export type ArrangementKind = (typeof arrangementKinds)[number];

export type Arrangement =
  /** A week with one adult and the next with another, changing on a day of the week. */
  | { kind: 'alternateWeeks'; now: string; then: string; changeDay: number }
  /** The same days every week. */
  | { kind: 'fixedDays'; days: (string | null)[] }
  /** Monday to Friday with one adult, and the weekends in turns. */
  | { kind: 'weekdaysWeekends'; weekdays: string; thisWeekend: string; nextWeekend: string }
  | { kind: 'custom'; pattern: CustodyPattern };

/** Today's place in the week that started on Monday. */
export function weekIndexOf(day: CalendarDay): number {
  return Math.round(compareDays(day, mondayOf(day)) / msPerDay);
}

/** The pattern an arrangement comes to, starting on the Monday of this week. */
export function patternOf(arrangement: Arrangement, todayIndex: number): CustodyPattern {
  switch (arrangement.kind) {
    case 'alternateWeeks': {
      // The week in course began on the last change day, today included.
      const began =
        todayIndex >= arrangement.changeDay ? arrangement.changeDay : arrangement.changeDay - 7;
      return {
        weeks: 2,
        days: Array.from({ length: 14 }, (_, index) =>
          mod(index - began, 14) < 7 ? arrangement.now : arrangement.then,
        ),
      };
    }
    case 'fixedDays':
      return { weeks: 1, days: Array.from({ length: 7 }, (_, i) => arrangement.days[i] ?? null) };
    case 'weekdaysWeekends':
      return {
        weeks: 2,
        days: Array.from({ length: 14 }, (_, index) =>
          index % 7 < 5
            ? arrangement.weekdays
            : index < 7
              ? arrangement.thisWeekend
              : arrangement.nextWeekend,
        ),
      };
    case 'custom':
      return arrangement.pattern;
  }
}

/** The shortest cycle that says the same: four equal weeks are one. */
function shortest(pattern: CustodyPattern): CustodyPattern {
  return (
    cycleWeeks
      .filter((weeks) => weeks < pattern.weeks)
      .map((weeks) => resizePattern({ weeks, days: pattern.days.slice(0, weeks * 7) }, weeks))
      .find((candidate) => isSamePattern(candidate, pattern)) ?? pattern
  );
}

/**
 * The arrangement a written pattern is, so that it opens as the family chose it. A
 * pattern that is none of the usual ones opens as it is, day by day.
 */
export function arrangementOf(written: CustodyPattern, todayIndex: number): Arrangement {
  const pattern = shortest(written);
  const { days } = pattern;
  if (pattern.weeks === 1) {
    return { kind: 'fixedDays', days: [...days] };
  }
  if (pattern.weeks === 2) {
    const weekdays = days[0];
    const first = days[5];
    const second = days[12];
    if (
      weekdays != null &&
      first != null &&
      second != null &&
      first !== second &&
      days.every((who, index) =>
        index % 7 < 5 ? who === weekdays : who === (index < 7 ? first : second),
      )
    ) {
      return { kind: 'weekdaysWeekends', weekdays, thisWeekend: first, nextWeekend: second };
    }
    for (let changeDay = 0; changeDay < 7; changeDay += 1) {
      const one = days[changeDay];
      const other = days[(changeDay + 7) % 14];
      if (
        one != null &&
        other != null &&
        one !== other &&
        days.every((who, index) => who === (mod(index - changeDay, 14) < 7 ? one : other))
      ) {
        const now = days[todayIndex] ?? one;
        return { kind: 'alternateWeeks', now, then: now === one ? other : one, changeDay };
      }
    }
  }
  return { kind: 'custom', pattern };
}

/** Another adult than the one given, to take the other turn. The same one if there is nobody else. */
export function otherAdult(adult: string, adultIds: readonly string[]): string {
  return adultIds.find((id) => id !== adult) ?? adult;
}

/** Whether an arrangement can be offered: taking turns needs two adults. */
export function isArrangementAvailable(
  kind: ArrangementKind,
  adultIds: readonly string[],
): boolean {
  return kind === 'fixedDays' || kind === 'custom' || adultIds.length >= 2;
}

/**
 * The arrangement to start from when the family picks another way of sharing: as close
 * as it can be to what was on screen, so that nothing has to be said twice.
 */
export function changeArrangement(
  current: Arrangement,
  kind: ArrangementKind,
  todayIndex: number,
  adultIds: readonly string[],
  me: string,
): Arrangement {
  if (kind === current.kind) {
    return current;
  }
  const pattern = patternOf(current, todayIndex);
  const fallback = adultIds.includes(me) ? me : (adultIds[0] ?? me);
  switch (kind) {
    case 'alternateWeeks': {
      const now = pattern.days[todayIndex] ?? fallback;
      return { kind, now, then: otherAdult(now, adultIds), changeDay: 0 };
    }
    case 'fixedDays':
      return { kind, days: pattern.days.slice(0, 7) };
    case 'weekdaysWeekends': {
      const weekdays = pattern.days[0] ?? fallback;
      const thisWeekend = pattern.days[5] ?? fallback;
      return { kind, weekdays, thisWeekend, nextWeekend: otherAdult(thisWeekend, adultIds) };
    }
    case 'custom':
      return { kind, pattern };
  }
}

/**
 * Where a family that has written nothing yet starts: a week each, beginning with
 * whoever is looking, which is one tap from being saved. Alone, the same days every week.
 */
export function firstArrangement(adultIds: readonly string[], me: string): Arrangement {
  const now = adultIds.includes(me) ? me : adultIds[0];
  if (now === undefined || adultIds.length < 2) {
    return { kind: 'fixedDays', days: Array<string | null>(7).fill(now ?? null) };
  }
  return { kind: 'alternateWeeks', now, then: otherAdult(now, adultIds), changeDay: 0 };
}
