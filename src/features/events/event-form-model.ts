import {
  eventDescriptionMaxLength,
  eventLocationMaxLength,
  validateEventTitle,
  validateOptionalText,
  type FieldIssue,
} from '@/lib/validation/rules';

import {
  addDays,
  allDayInstants,
  compareDays,
  eventSpan,
  localDay,
  toLocalDate,
  type CalendarDay,
} from './calendar-dates';
import type { EventDraft, FamilyEvent } from './types';

/**
 * What the event form holds while it is being filled in, and the rules that turn it
 * into an event. Free of React so the rules can be tested on their own.
 */
export type ClockTime = { hours: number; minutes: number };

export type EventFormState = {
  title: string;
  allDay: boolean;
  startDay: CalendarDay;
  startTime: ClockTime;
  /** For an all-day event, the last day it covers. */
  endDay: CalendarDay;
  endTime: ClockTime;
  locationLabel: string;
  description: string;
  participantIds: string[];
  responsibleIds: string[];
};

const msPerDay = 86_400_000;
const msPerHour = 3_600_000;
/** The database refuses anything longer. */
const maxDurationMs = 366 * msPerDay;

const clockOf = (instant: Date): ClockTime => ({
  hours: instant.getHours(),
  minutes: instant.getMinutes(),
});

const instantOf = (day: CalendarDay, time: ClockTime) => toLocalDate(day, time.hours, time.minutes);

/**
 * A new event on the given day. It starts at the next full hour when that is still
 * the same day, otherwise in the morning, and lasts an hour. The person creating it
 * is included and responsible, which they can undo: an event should not be born
 * without anyone in charge.
 */
export function newEventForm(day: CalendarDay, now: Date, creatorId: string): EventFormState {
  const nextHour = now.getHours() + 1;
  const startTime: ClockTime = { hours: nextHour <= 22 ? nextHour : 9, minutes: 0 };
  const end = new Date(instantOf(day, startTime).getTime() + msPerHour);
  return {
    title: '',
    allDay: false,
    startDay: day,
    startTime,
    endDay: localDay(end),
    endTime: clockOf(end),
    locationLabel: '',
    description: '',
    participantIds: [creatorId],
    responsibleIds: [creatorId],
  };
}

export function formFromEvent(event: FamilyEvent): EventFormState {
  const people = {
    title: event.title,
    locationLabel: event.locationLabel ?? '',
    description: event.description ?? '',
    participantIds: event.participants.map((participant) => participant.userId),
    responsibleIds: event.participants
      .filter((participant) => participant.isResponsible)
      .map((participant) => participant.userId),
  };
  if (event.allDay) {
    const { first, last } = eventSpan(event);
    return {
      ...people,
      allDay: true,
      startDay: first,
      endDay: last,
      // Ready for when the person turns "all day" off.
      startTime: { hours: 9, minutes: 0 },
      endTime: { hours: 10, minutes: 0 },
    };
  }
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  return {
    ...people,
    allDay: false,
    startDay: localDay(start),
    startTime: clockOf(start),
    endDay: localDay(end),
    endTime: clockOf(end),
  };
}

/** The instants the form describes, as the database stores them. */
export function formInstants(
  form: Pick<EventFormState, 'allDay' | 'startDay' | 'startTime' | 'endDay' | 'endTime'>,
): { startsAt: string; endsAt: string } {
  if (form.allDay) {
    return allDayInstants(form.startDay, form.endDay);
  }
  return {
    startsAt: instantOf(form.startDay, form.startTime).toISOString(),
    endsAt: instantOf(form.endDay, form.endTime).toISOString(),
  };
}

/** Moving the start moves the end with it, so the event keeps its length. */
export function moveStart(
  form: EventFormState,
  change: { day?: CalendarDay; time?: ClockTime },
): EventFormState {
  const startDay = change.day ?? form.startDay;
  const startTime = change.time ?? form.startTime;
  if (form.allDay) {
    const days = Math.round(compareDays(startDay, form.startDay) / msPerDay);
    return { ...form, startDay, startTime, endDay: addDays(form.endDay, days) };
  }
  const shift =
    instantOf(startDay, startTime).getTime() - instantOf(form.startDay, form.startTime).getTime();
  const end = new Date(instantOf(form.endDay, form.endTime).getTime() + shift);
  return { ...form, startDay, startTime, endDay: localDay(end), endTime: clockOf(end) };
}

/** Switching between a timed and an all-day event keeps the days and tidies the end. */
export function setAllDay(form: EventFormState, allDay: boolean): EventFormState {
  if (allDay === form.allDay) {
    return form;
  }
  if (allDay) {
    // A timed event ending at midnight covers the day before, not the one starting then.
    const { last } = eventSpan({ ...formInstants(form), allDay: false });
    return { ...form, allDay, endDay: compareDays(last, form.startDay) < 0 ? form.startDay : last };
  }
  const end = new Date(instantOf(form.startDay, form.startTime).getTime() + msPerHour);
  return { ...form, allDay, endDay: localDay(end), endTime: clockOf(end) };
}

/** How long the form's event lasts, or null while its end is not after its start. */
export type FormDuration =
  { kind: 'days'; days: number } | { kind: 'time'; hours: number; minutes: number };

export function formDuration(form: EventFormState): FormDuration | null {
  const { startsAt, endsAt } = formInstants(form);
  const length = new Date(endsAt).getTime() - new Date(startsAt).getTime();
  if (length <= 0) {
    return null;
  }
  if (form.allDay) {
    return { kind: 'days', days: Math.round(length / msPerDay) };
  }
  const minutes = Math.round(length / 60_000);
  return { kind: 'time', hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

/** Includes every member, keeping the order people were added in. */
export function includeEveryone(form: EventFormState, memberIds: string[]): EventFormState {
  const missing = memberIds.filter((id) => !form.participantIds.includes(id));
  return { ...form, participantIds: [...form.participantIds, ...missing] };
}

/** Leaving an event also gives up being responsible for it. */
export function toggleParticipant(form: EventFormState, userId: string): EventFormState {
  if (form.participantIds.includes(userId)) {
    return {
      ...form,
      participantIds: form.participantIds.filter((id) => id !== userId),
      responsibleIds: form.responsibleIds.filter((id) => id !== userId),
    };
  }
  return { ...form, participantIds: [...form.participantIds, userId] };
}

/** Whoever is responsible takes part, so making someone responsible includes them. */
export function toggleResponsible(form: EventFormState, userId: string): EventFormState {
  if (form.responsibleIds.includes(userId)) {
    return { ...form, responsibleIds: form.responsibleIds.filter((id) => id !== userId) };
  }
  return {
    ...form,
    responsibleIds: [...form.responsibleIds, userId],
    participantIds: form.participantIds.includes(userId)
      ? form.participantIds
      : [...form.participantIds, userId],
  };
}

export type EventFormIssues = {
  title: FieldIssue | null;
  locationLabel: FieldIssue | null;
  description: FieldIssue | null;
  period: 'endBeforeStart' | 'tooLong' | null;
};

export function eventFormIssues(form: EventFormState): EventFormIssues {
  const { startsAt, endsAt } = formInstants(form);
  const length = new Date(endsAt).getTime() - new Date(startsAt).getTime();
  return {
    title: validateEventTitle(form.title),
    locationLabel: validateOptionalText(form.locationLabel, eventLocationMaxLength),
    description: validateOptionalText(form.description, eventDescriptionMaxLength),
    period: length <= 0 ? 'endBeforeStart' : length > maxDurationMs ? 'tooLong' : null,
  };
}

export function isEventFormValid(issues: EventFormIssues): boolean {
  return (
    issues.title === null &&
    issues.locationLabel === null &&
    issues.description === null &&
    issues.period === null
  );
}

/** Whether the form describes a different moment than the original. Answers reset when it does. */
export function isPeriodChanged(original: EventFormState, form: EventFormState): boolean {
  const before = formInstants(original);
  const after = formInstants(form);
  return (
    original.allDay !== form.allDay ||
    before.startsAt !== after.startsAt ||
    before.endsAt !== after.endsAt
  );
}

/** Only people who are still members can be sent: someone may have left since the form opened. */
export function toEventDraft(form: EventFormState, memberIds: ReadonlySet<string>): EventDraft {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    locationLabel: form.locationLabel.trim(),
    allDay: form.allDay,
    ...formInstants(form),
    participantIds: form.participantIds.filter((id) => memberIds.has(id)),
    responsibleIds: form.responsibleIds.filter((id) => memberIds.has(id)),
  };
}
