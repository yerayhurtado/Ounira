import {
  addDays,
  compareDays,
  compareEvents,
  dayKey,
  eventSpan,
  groupEventsByDay,
  type CalendarDay,
} from '@/features/events/calendar-dates';
import type { FamilyEvent } from '@/features/events/types';

/**
 * What the home screen says about the family's calendar, worked out from the events
 * of the coming days. Free of React so it can be tested on its own.
 */

/** How many days after today the home screen looks ahead. */
export const upcomingDays = 7;

export type Dashboard = {
  /** Everything that touches today, in the order of the day. */
  today: FamilyEvent[];
  /** What is happening or comes next today, if anything is left. */
  next: FamilyEvent | null;
  /** The rest of today, without `next`. */
  alsoToday: FamilyEvent[];
  /** Events not yet over that include the person and still wait for their answer. */
  toAnswer: FamilyEvent[];
  /** Events not yet over that nobody is responsible for. */
  unassigned: FamilyEvent[];
  /** The days after today that have something starting on them. */
  upcoming: { day: CalendarDay; events: FamilyEvent[] }[];
};

/** Whether an event is already behind us. An all-day event lasts until its last day ends. */
export function isOver(event: FamilyEvent, today: CalendarDay, now: Date): boolean {
  if (event.allDay) {
    return compareDays(eventSpan(event).last, today) < 0;
  }
  return new Date(event.endsAt).getTime() <= now.getTime();
}

export function buildDashboard(
  events: FamilyEvent[],
  today: CalendarDay,
  now: Date,
  userId: string,
  /**
   * For someone the family looks after: only the events they take part in. Nothing
   * waits for their answer, and what has nobody in charge is the adults' concern.
   */
  ownOnly = false,
): Dashboard {
  const horizon = addDays(today, upcomingDays);
  if (ownOnly) {
    events = events.filter((event) =>
      event.participants.some((participant) => participant.userId === userId),
    );
  }
  const byDay = groupEventsByDay(events);
  const todayEvents = byDay.get(dayKey(today)) ?? [];

  // A timed event still to finish says more about "now" than one that lasts all day.
  const live = todayEvents.filter((event) => !isOver(event, today, now));
  const next = live.find((event) => !event.allDay) ?? live[0] ?? null;

  const open = events
    .filter(
      (event) => !isOver(event, today, now) && compareDays(eventSpan(event).first, horizon) <= 0,
    )
    .sort((a, b) => compareDays(eventSpan(a).first, eventSpan(b).first) || compareEvents(a, b));

  const upcoming: Dashboard['upcoming'] = [];
  for (let offset = 1; offset <= upcomingDays; offset += 1) {
    const day = addDays(today, offset);
    // An event that lasts several days is listed once, on the day it starts.
    const starting = (byDay.get(dayKey(day)) ?? []).filter(
      (event) => compareDays(eventSpan(event).first, day) === 0,
    );
    if (starting.length > 0) {
      upcoming.push({ day, events: starting });
    }
  }

  return {
    today: todayEvents,
    next,
    alsoToday: todayEvents.filter((event) => event !== next),
    toAnswer: (ownOnly ? [] : open).filter((event) =>
      event.participants.some(
        (participant) => participant.userId === userId && participant.status === 'pending',
      ),
    ),
    unassigned: ownOnly
      ? []
      : open.filter(
          (event) => !event.participants.some((participant) => participant.isResponsible),
        ),
    upcoming,
  };
}

/** How close an event of today is, for a few words next to it. */
export type StartsIn =
  { kind: 'now' } | { kind: 'minutes'; count: number } | { kind: 'hours'; count: number };

/**
 * How long until a timed event starts, or that it is under way. Nothing for an
 * all-day event, for one already over, or for one a day or more away: there the date
 * says it better.
 */
export function startsIn(event: FamilyEvent, now: Date): StartsIn | null {
  if (event.allDay) {
    return null;
  }
  const untilStart = new Date(event.startsAt).getTime() - now.getTime();
  if (untilStart <= 0) {
    return new Date(event.endsAt).getTime() > now.getTime() ? { kind: 'now' } : null;
  }
  const minutes = Math.ceil(untilStart / 60_000);
  if (minutes < 60) {
    return { kind: 'minutes', count: minutes };
  }
  const hours = Math.round(minutes / 60);
  return hours < 24 ? { kind: 'hours', count: hours } : null;
}
