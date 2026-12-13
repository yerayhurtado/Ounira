import {
  eventFormIssues,
  formDuration,
  formFromEvent,
  includeEveryone,
  formInstants,
  isEventFormValid,
  isPeriodChanged,
  moveStart,
  newEventForm,
  setAllDay,
  toEventDraft,
  toggleParticipant,
  toggleResponsible,
} from './event-form-model';
import type { FamilyEvent } from './types';

const day = { year: 2027, month: 3, day: 10 };
const at = (hours: number, minutes = 0) => new Date(2027, 2, 9, hours, minutes);
const local = (d: number, hours: number, minutes = 0) =>
  new Date(2027, 2, d, hours, minutes).toISOString();

const event = (overrides: Partial<FamilyEvent>): FamilyEvent => ({
  id: 'e1',
  familyId: 'f1',
  createdBy: 'ana',
  title: 'School pickup',
  description: null,
  startsAt: local(10, 16, 30),
  endsAt: local(10, 17, 15),
  allDay: false,
  locationLabel: 'School gate',
  participants: [
    { userId: 'ana', status: 'going', isResponsible: true },
    { userId: 'ben', status: 'pending', isResponsible: false },
  ],
  ...overrides,
});

describe('a new event', () => {
  it('starts at the next full hour, lasts an hour and puts its creator in charge', () => {
    const form = newEventForm(day, at(15, 20), 'ana');
    expect(form.startTime).toEqual({ hours: 16, minutes: 0 });
    expect(form.endDay).toEqual(day);
    expect(form.endTime).toEqual({ hours: 17, minutes: 0 });
    expect(form.participantIds).toEqual(['ana']);
    expect(form.responsibleIds).toEqual(['ana']);
  });

  it('starts in the morning when the next hour would run into the night', () => {
    expect(newEventForm(day, at(22, 5), 'ana').startTime).toEqual({ hours: 9, minutes: 0 });
    expect(newEventForm(day, at(23, 50), 'ana').startTime).toEqual({ hours: 9, minutes: 0 });
  });

  it('is not valid until it has a title', () => {
    const form = newEventForm(day, at(15), 'ana');
    expect(eventFormIssues(form).title).toEqual({ kind: 'required' });
    expect(isEventFormValid(eventFormIssues({ ...form, title: 'Dentist' }))).toBe(true);
  });
});

describe('editing an existing event', () => {
  it('reads a timed event back on this device', () => {
    const form = formFromEvent(event({}));
    expect(form.startDay).toEqual(day);
    expect(form.startTime).toEqual({ hours: 16, minutes: 30 });
    expect(form.endTime).toEqual({ hours: 17, minutes: 15 });
    expect(form.responsibleIds).toEqual(['ana']);
    expect(formInstants(form)).toEqual({ startsAt: local(10, 16, 30), endsAt: local(10, 17, 15) });
  });

  it('reads an all-day event as its dates and writes the same days back', () => {
    const stored = { startsAt: '2027-03-12T00:00:00.000Z', endsAt: '2027-03-14T00:00:00.000Z' };
    const form = formFromEvent(event({ allDay: true, ...stored }));
    expect(form.startDay).toEqual({ year: 2027, month: 3, day: 12 });
    expect(form.endDay).toEqual({ year: 2027, month: 3, day: 13 });
    expect(formInstants(form)).toEqual(stored);
  });

  it('knows when the moment changed and when only the details did', () => {
    const original = formFromEvent(event({}));
    expect(isPeriodChanged(original, { ...original, title: 'Other' })).toBe(false);
    expect(
      isPeriodChanged(original, moveStart(original, { time: { hours: 17, minutes: 0 } })),
    ).toBe(true);
    expect(isPeriodChanged(original, setAllDay(original, true))).toBe(true);
  });
});

describe('moving the start', () => {
  it('keeps the length of a timed event, across midnight too', () => {
    const form = moveStart(formFromEvent(event({})), { time: { hours: 23, minutes: 30 } });
    expect(form.endDay).toEqual({ year: 2027, month: 3, day: 11 });
    expect(form.endTime).toEqual({ hours: 0, minutes: 15 });
  });

  it('moves the last day of an all-day event by the same number of days', () => {
    const form = formFromEvent(
      event({
        allDay: true,
        startsAt: '2027-03-12T00:00:00.000Z',
        endsAt: '2027-03-14T00:00:00.000Z',
      }),
    );
    expect(moveStart(form, { day: { year: 2027, month: 3, day: 30 } }).endDay).toEqual({
      year: 2027,
      month: 3,
      day: 31,
    });
  });
});

describe('all day', () => {
  it('covers the days the timed event touched', () => {
    const overnight = formFromEvent(event({ startsAt: local(10, 22), endsAt: local(11, 2) }));
    expect(setAllDay(overnight, true).endDay).toEqual({ year: 2027, month: 3, day: 11 });

    const untilMidnight = formFromEvent(event({ startsAt: local(10, 20), endsAt: local(11, 0) }));
    expect(setAllDay(untilMidnight, true).endDay).toEqual(day);
  });

  it('goes back to an hour on the first day when turned off', () => {
    const form = setAllDay(
      formFromEvent(
        event({
          allDay: true,
          startsAt: '2027-03-12T00:00:00.000Z',
          endsAt: '2027-03-14T00:00:00.000Z',
        }),
      ),
      false,
    );
    expect(form.endDay).toEqual(form.startDay);
    expect(form.endTime).toEqual({ hours: 10, minutes: 0 });
  });
});

describe('the period', () => {
  it('must end after it starts', () => {
    const form = { ...formFromEvent(event({})), endTime: { hours: 16, minutes: 30 } };
    expect(eventFormIssues(form).period).toBe('endBeforeStart');
  });

  it('accepts an all-day event of a single day', () => {
    const form = setAllDay(formFromEvent(event({})), true);
    expect(eventFormIssues(form).period).toBeNull();
  });

  it('refuses an all-day event that ends before it starts, or lasts over a year', () => {
    const form = setAllDay(formFromEvent(event({})), true);
    expect(eventFormIssues({ ...form, endDay: { year: 2027, month: 3, day: 9 } }).period).toBe(
      'endBeforeStart',
    );
    expect(eventFormIssues({ ...form, endDay: { year: 2028, month: 6, day: 1 } }).period).toBe(
      'tooLong',
    );
  });
});

describe('people', () => {
  const form = formFromEvent(event({}));

  it('includes someone who is made responsible', () => {
    const next = toggleResponsible(form, 'cleo');
    expect(next.participantIds).toContain('cleo');
    expect(next.responsibleIds).toEqual(['ana', 'cleo']);
  });

  it('stops someone being responsible when they are taken out', () => {
    const next = toggleParticipant(form, 'ana');
    expect(next.participantIds).toEqual(['ben']);
    expect(next.responsibleIds).toEqual([]);
  });

  it('can take responsibility away and leave the person in', () => {
    const next = toggleResponsible(form, 'ana');
    expect(next.participantIds).toEqual(['ana', 'ben']);
    expect(next.responsibleIds).toEqual([]);
  });
});

describe('how long it lasts', () => {
  it('is told in hours and minutes for a timed event', () => {
    expect(formDuration(formFromEvent(event({})))).toEqual({ kind: 'time', hours: 0, minutes: 45 });
    expect(
      formDuration(formFromEvent(event({ startsAt: local(10, 22), endsAt: local(11, 0, 30) }))),
    ).toEqual({ kind: 'time', hours: 2, minutes: 30 });
  });

  it('is told in days for an all-day event, counting both ends', () => {
    const form = formFromEvent(
      event({
        allDay: true,
        startsAt: '2027-03-12T00:00:00.000Z',
        endsAt: '2027-03-14T00:00:00.000Z',
      }),
    );
    expect(formDuration(form)).toEqual({ kind: 'days', days: 2 });
  });

  it('is unknown while the end is not after the start', () => {
    const form = { ...formFromEvent(event({})), endTime: { hours: 16, minutes: 0 } };
    expect(formDuration(form)).toBeNull();
  });
});

describe('including everyone', () => {
  it('adds the people who were missing and changes nobody else', () => {
    const next = includeEveryone(formFromEvent(event({})), ['cleo', 'ana', 'ben']);
    expect(next.participantIds).toEqual(['ana', 'ben', 'cleo']);
    expect(next.responsibleIds).toEqual(['ana']);
  });
});

describe('the draft that is sent', () => {
  it('trims text and leaves out people who are no longer members', () => {
    const form = { ...formFromEvent(event({})), title: '  Pickup  ', locationLabel: ' ' };
    const draft = toEventDraft(form, new Set(['ana']));
    expect(draft.title).toBe('Pickup');
    expect(draft.locationLabel).toBe('');
    expect(draft.participantIds).toEqual(['ana']);
    expect(draft.responsibleIds).toEqual(['ana']);
    expect(draft.startsAt).toBe(local(10, 16, 30));
  });
});
