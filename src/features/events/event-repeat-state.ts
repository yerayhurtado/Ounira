import type { CalendarDay } from './calendar-dates';

/** Whether an event repeats, as its form holds it. The rules are in `event-repeat-model`. */
export const repeatChoices = [0, 1, 2] as const;

/** How many weeks apart: 0 is an event that happens once. */
export type RepeatEvery = (typeof repeatChoices)[number];

export type RepeatState = {
  every: RepeatEvery;
  /** The days of the week it happens on: 0 is Sunday. */
  weekdays: number[];
  /** The last day it can happen, or null for no end. */
  until: CalendarDay | null;
  /** In charge each time: whoever has the children that day, by the family's custody. */
  custody: boolean;
};

export const noRepeat: RepeatState = { every: 0, weekdays: [], until: null, custody: false };
