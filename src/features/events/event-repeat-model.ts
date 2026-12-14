import type { TFunction } from 'i18next';

import type { FamilyMember } from '@/features/families/types';

import { compareDays, dayKey, type CalendarDay } from './calendar-dates';
import { formInstants, isCarerKind, type EventFormState } from './event-form-model';
import type { RepeatEvery, RepeatState } from './event-repeat-state';

export { noRepeat, repeatChoices, type RepeatEvery, type RepeatState } from './event-repeat-state';

/**
 * An event that repeats: on which days of the week, every week or every other week,
 * and until when. Free of React so the rules can be tested on their own. The database
 * lays each time out as an ordinary event; this is what the form holds and sends.
 */
type Person = Pick<FamilyMember, 'userId' | 'kind'>;

/** The day of the week a calendar day falls on: 0 is Sunday. */
export function weekdayOf(day: CalendarDay): number {
  return new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
}

/** Turning repetition on starts from the day of the week the event is on. */
export function setRepeatEvery(form: EventFormState, every: RepeatEvery): EventFormState {
  if (every === 0) {
    return { ...form, repeat: { ...form.repeat, every, custody: false } };
  }
  const weekdays =
    form.repeat.weekdays.length > 0 ? form.repeat.weekdays : [weekdayOf(form.startDay)];
  return { ...form, repeat: { ...form.repeat, every, weekdays } };
}

export function toggleRepeatDay(form: EventFormState, weekday: number): EventFormState {
  const chosen = form.repeat.weekdays.includes(weekday);
  const weekdays = chosen
    ? form.repeat.weekdays.filter((day) => day !== weekday)
    : [...form.repeat.weekdays, weekday].sort((a, b) => a - b);
  return { ...form, repeat: { ...form.repeat, weekdays } };
}

const msPerMinute = 60_000;
const minutesPerDay = 1440;

/** How long each time lasts, in minutes. An all-day one covers its day. */
function lengthInMinutes(form: EventFormState): number {
  const { startsAt, endsAt } = formInstants(form);
  return Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / msPerMinute);
}

export type RepeatIssue = 'noDays' | 'untilBeforeStart' | 'tooLong' | null;

/** What stops a repeating event from being saved, if anything. */
export function repeatIssue(form: EventFormState): RepeatIssue {
  if (form.repeat.every === 0) {
    return null;
  }
  if (form.repeat.weekdays.length === 0) {
    return 'noDays';
  }
  if (form.repeat.until !== null && compareDays(form.repeat.until, form.startDay) < 0) {
    return 'untilBeforeStart';
  }
  // Each time is one day at most: a longer one would run into the next.
  return lengthInMinutes(form) > minutesPerDay ? 'tooLong' : null;
}

/** A repeating event as it is sent. */
export type SeriesDraft = {
  title: string;
  description: string;
  locationLabel: string;
  allDay: boolean;
  /** `09:30`, by the clock of this phone. */
  startTime: string;
  durationMinutes: number;
  everyWeeks: 1 | 2;
  weekdays: number[];
  /** `2027-03-09`. */
  startsOn: string;
  endsOn: string | null;
  participantIds: string[];
  responsibleIds: string[];
  charge: 'chosen' | 'custody';
};

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Only what the form can show is sent, as for a single event: someone may have left
 * the family, or changed kind, since the form opened.
 */
export function toSeriesDraft(form: EventFormState, members: readonly Person[]): SeriesDraft {
  const kinds = new Map(members.map((member) => [member.userId, member.kind]));
  const chosen = (ids: string[], carers: boolean) =>
    ids.filter((id) => {
      const kind = kinds.get(id);
      return kind !== undefined && isCarerKind(kind) === carers;
    });
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    locationLabel: form.locationLabel.trim(),
    allDay: form.allDay,
    startTime: `${pad(form.startTime.hours)}:${pad(form.startTime.minutes)}`,
    durationMinutes: form.allDay
      ? minutesPerDay
      : Math.min(Math.max(lengthInMinutes(form), 1), minutesPerDay),
    everyWeeks: form.repeat.every === 2 ? 2 : 1,
    weekdays: [...form.repeat.weekdays].sort((a, b) => a - b),
    startsOn: dayKey(form.startDay),
    endsOn: form.repeat.until !== null ? dayKey(form.repeat.until) : null,
    participantIds: chosen(form.forIds, false),
    responsibleIds: form.repeat.custody ? [] : chosen(form.carerIds, true),
    charge: form.repeat.custody ? 'custody' : 'chosen',
  };
}

/** A repeating event as the family wrote it. */
export type EventSeries = {
  id: string;
  familyId: string;
  createdBy: string | null;
  title: string;
  description: string | null;
  locationLabel: string | null;
  allDay: boolean;
  startTime: { hours: number; minutes: number };
  durationMinutes: number;
  everyWeeks: 1 | 2;
  weekdays: number[];
  startsOn: CalendarDay;
  endsOn: CalendarDay | null;
  participantIds: string[];
  responsibleIds: string[];
  charge: 'chosen' | 'custody';
};

/** The series as the form shows it, with its first day as the day of the event. */
export function formFromSeries(series: EventSeries, members: readonly Person[]): EventFormState {
  const kinds = new Map(members.map((member) => [member.userId, member.kind]));
  const end = series.startTime.hours * 60 + series.startTime.minutes + series.durationMinutes;
  const nextDay = end >= minutesPerDay;
  const startUtc = Date.UTC(series.startsOn.year, series.startsOn.month - 1, series.startsOn.day);
  const endDate = new Date(startUtc + (nextDay && !series.allDay ? 86_400_000 : 0));
  return {
    title: series.title,
    allDay: series.allDay,
    startDay: series.startsOn,
    startTime: series.startTime,
    endDay: {
      year: endDate.getUTCFullYear(),
      month: endDate.getUTCMonth() + 1,
      day: endDate.getUTCDate(),
    },
    endTime: series.allDay
      ? { hours: 10, minutes: 0 }
      : { hours: Math.floor((end % minutesPerDay) / 60), minutes: end % 60 },
    locationLabel: series.locationLabel ?? '',
    description: series.description ?? '',
    forIds: series.participantIds.filter((id) => {
      const kind = kinds.get(id);
      return kind !== undefined && !isCarerKind(kind);
    }),
    carerIds: series.responsibleIds.filter((id) => kinds.get(id) === 'adult'),
    repeat: {
      every: series.everyWeeks,
      weekdays: [...series.weekdays],
      until: series.endsOn,
      custody: series.charge === 'custody',
    },
  };
}

/** "Every week on Mon, Wed": how often and on which days, in the order the person's week runs. */
export function repeatText(
  repeat: Pick<RepeatState, 'every' | 'weekdays'>,
  language: string,
  firstWeekday: number,
  t: TFunction,
): string {
  const order = Array.from({ length: 7 }, (_, index) => (firstWeekday + index) % 7);
  // The third of January 2027 is a Sunday.
  const name = (weekday: number) =>
    new Intl.DateTimeFormat(language, { weekday: 'short', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2027, 0, 3 + weekday)),
    );
  const days = order.filter((weekday) => repeat.weekdays.includes(weekday));
  if (days.length === 7) {
    return t(repeat.every === 2 ? 'events.repeat.everyDayFortnight' : 'events.repeat.everyDay');
  }
  return t(repeat.every === 2 ? 'events.repeat.textFortnight' : 'events.repeat.textWeekly', {
    days: days.map(name).join(', '),
  });
}
