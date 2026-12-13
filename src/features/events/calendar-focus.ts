import type { CalendarDay } from './calendar-dates';

/**
 * A one-off request for the calendar to show a certain day, made from outside it: an
 * event has just been created there, and the person should find it without looking.
 * The calendar takes the request the next time it comes into view. A request nobody
 * took soon is dropped, so the calendar never jumps for something long past.
 */
const lifetime = 2 * 60_000;

let pending: { day: CalendarDay; at: number } | null = null;

export function requestCalendarDay(day: CalendarDay): void {
  pending = { day, at: Date.now() };
}

export function takeCalendarDay(): CalendarDay | null {
  const request = pending;
  pending = null;
  return request !== null && Date.now() - request.at < lifetime ? request.day : null;
}
