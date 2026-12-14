import type { FamilyMember, MemberKind } from '@/features/families/types';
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
import { noRepeat, type RepeatState } from './event-repeat-state';
import type { EventDraft, EventParticipant, FamilyEvent } from './types';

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
  /** Whose event it is: the children and elders of the family it is made for. */
  forIds: string[];
  /** The adults who are in charge of it. */
  carerIds: string[];
  /** Whether it repeats, and how. */
  repeat: RepeatState;
};

/** What the form needs to know of a person: who they are, and whether the family looks after them. */
type Person = Pick<FamilyMember, 'userId' | 'kind'>;

/** An adult looks after an event; a child or an elder is who it is for. */
export const isCarerKind = (kind: MemberKind): boolean => kind === 'adult';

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
 * the same day, otherwise in the morning, and lasts an hour. An adult who creates it
 * starts in charge of it, which they can undo: an event should not be born without
 * anyone in charge. An elder who writes one writes it for themselves, and chooses the
 * adult who looks after it, or leaves it for one of them to take.
 */
export function newEventForm(day: CalendarDay, now: Date, creator: Person): EventFormState {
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
    forIds: isCarerKind(creator.kind) ? [] : [creator.userId],
    carerIds: isCarerKind(creator.kind) ? [creator.userId] : [],
    repeat: noRepeat,
  };
}

/**
 * The event as the form shows it. Whose it is are the children and elders in it; who
 * is in charge are the adults responsible for it. The form shows nothing else, and
 * what it shows is what gets saved.
 */
export function formFromEvent(event: FamilyEvent, members: readonly Person[]): EventFormState {
  const kinds = new Map(members.map((member) => [member.userId, member.kind]));
  const idsOf = (wanted: (participant: EventParticipant, kind: MemberKind) => boolean) =>
    event.participants
      .filter((participant) => {
        const kind = kinds.get(participant.userId);
        return kind !== undefined && wanted(participant, kind);
      })
      .map((participant) => participant.userId);
  const people = {
    title: event.title,
    locationLabel: event.locationLabel ?? '',
    description: event.description ?? '',
    forIds: idsOf((_, kind) => !isCarerKind(kind)),
    carerIds: idsOf((participant, kind) => participant.isResponsible && isCarerKind(kind)),
    // One time of a repeating event is changed on its own, as a single event.
    repeat: noRepeat,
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

const toggled = (ids: string[], userId: string) =>
  ids.includes(userId) ? ids.filter((id) => id !== userId) : [...ids, userId];

/** Makes the event one person's, or stops it being theirs. */
export function toggleFor(form: EventFormState, userId: string): EventFormState {
  return { ...form, forIds: toggled(form.forIds, userId) };
}

/** Puts an adult in charge of the event, or takes them off it. */
export function toggleCarer(form: EventFormState, userId: string): EventFormState {
  return { ...form, carerIds: toggled(form.carerIds, userId) };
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

/**
 * The event as it is sent: everyone chosen takes part, and the adults chosen are
 * responsible for it. Only what the form can show is sent: someone may have left the
 * family, or stopped being an adult or become one, since the form opened.
 */
export function toEventDraft(form: EventFormState, members: readonly Person[]): EventDraft {
  const kinds = new Map(members.map((member) => [member.userId, member.kind]));
  const chosen = (ids: string[], carers: boolean) =>
    ids.filter((id) => {
      const kind = kinds.get(id);
      return kind !== undefined && isCarerKind(kind) === carers;
    });
  const forIds = chosen(form.forIds, false);
  const carerIds = chosen(form.carerIds, true);
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    locationLabel: form.locationLabel.trim(),
    allDay: form.allDay,
    ...formInstants(form),
    participantIds: [...forIds, ...carerIds],
    responsibleIds: carerIds,
  };
}
