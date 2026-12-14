import i18n from '@/lib/i18n';

import { newEventForm, type EventFormState } from './event-form-model';
import {
  formFromSeries,
  repeatIssue,
  repeatText,
  setRepeatEvery,
  toSeriesDraft,
  toggleRepeatDay,
  weekdayOf,
  type EventSeries,
} from './event-repeat-model';

/** Ana and Ben are the adults of the family; it looks after Leo, a child, and Rosa, an elder. */
const members = [
  { userId: 'ana', kind: 'adult' },
  { userId: 'ben', kind: 'adult' },
  { userId: 'leo', kind: 'child' },
  { userId: 'rosa', kind: 'elder' },
] as const;

// The tenth of March 2027 is a Wednesday.
const wednesday = { year: 2027, month: 3, day: 10 };

const form = (overrides: Partial<EventFormState> = {}): EventFormState => ({
  ...newEventForm(wednesday, new Date(2027, 2, 9, 15, 20), members[0]),
  title: 'School pickup',
  startTime: { hours: 16, minutes: 30 },
  endDay: wednesday,
  endTime: { hours: 17, minutes: 15 },
  forIds: ['leo'],
  ...overrides,
});

beforeAll(() => i18n.changeLanguage('en'));

describe('a repeating event', () => {
  it('starts on the day of the week the event is on', () => {
    expect(weekdayOf(wednesday)).toBe(3);
    const weekly = setRepeatEvery(form(), 1);
    expect(weekly.repeat).toEqual({ every: 1, weekdays: [3], until: null, custody: false });
    // The days chosen are kept when only how often changes.
    expect(setRepeatEvery(toggleRepeatDay(weekly, 1), 2).repeat.weekdays).toEqual([1, 3]);
  });

  it('adds and removes days of the week, kept in order', () => {
    const weekly = setRepeatEvery(form(), 1);
    expect(toggleRepeatDay(toggleRepeatDay(weekly, 5), 1).repeat.weekdays).toEqual([1, 3, 5]);
    expect(toggleRepeatDay(weekly, 3).repeat.weekdays).toEqual([]);
  });

  it('forgets custody when it stops repeating', () => {
    const weekly = setRepeatEvery(form(), 1);
    const byCustody = { ...weekly, repeat: { ...weekly.repeat, custody: true } };
    expect(setRepeatEvery(byCustody, 0).repeat.custody).toBe(false);
  });

  it('needs a day of the week, an end after its start, and to fit in a day', () => {
    const weekly = setRepeatEvery(form(), 1);
    expect(repeatIssue(form())).toBeNull();
    expect(repeatIssue(weekly)).toBeNull();
    expect(repeatIssue(toggleRepeatDay(weekly, 3))).toBe('noDays');
    expect(
      repeatIssue({ ...weekly, repeat: { ...weekly.repeat, until: { ...wednesday, day: 9 } } }),
    ).toBe('untilBeforeStart');
    expect(repeatIssue({ ...weekly, repeat: { ...weekly.repeat, until: wednesday } })).toBeNull();
    expect(repeatIssue({ ...weekly, endDay: { ...wednesday, day: 12 } })).toBe('tooLong');
  });

  it('is sent with its time, how long it lasts, and who it is for', () => {
    const weekly = toggleRepeatDay(setRepeatEvery(form({ carerIds: ['ben', 'leo'] }), 2), 1);

    expect(toSeriesDraft({ ...weekly, title: '  School pickup ' }, members)).toEqual({
      title: 'School pickup',
      description: '',
      locationLabel: '',
      allDay: false,
      startTime: '16:30',
      durationMinutes: 45,
      everyWeeks: 2,
      weekdays: [1, 3],
      startsOn: '2027-03-10',
      endsOn: null,
      participantIds: ['leo'],
      // A child is never in charge, whatever the form held.
      responsibleIds: ['ben'],
      charge: 'chosen',
    });
  });

  it('leaves nobody chosen when whoever has the children is in charge', () => {
    const weekly = setRepeatEvery(form({ carerIds: ['ana'] }), 1);
    const draft = toSeriesDraft(
      { ...weekly, repeat: { ...weekly.repeat, custody: true, until: { ...wednesday, month: 6 } } },
      members,
    );

    expect(draft.charge).toBe('custody');
    expect(draft.responsibleIds).toEqual([]);
    expect(draft.endsOn).toBe('2027-06-10');
  });

  it('covers its day when it takes the whole day', () => {
    const weekly = setRepeatEvery(form({ allDay: true }), 1);
    expect(toSeriesDraft(weekly, members)).toMatchObject({ allDay: true, durationMinutes: 1440 });
  });

  it('opens again as it was written', () => {
    const series: EventSeries = {
      id: 's1',
      familyId: 'f1',
      createdBy: 'ana',
      title: 'School pickup',
      description: null,
      locationLabel: 'School gate',
      allDay: false,
      startTime: { hours: 16, minutes: 30 },
      durationMinutes: 45,
      everyWeeks: 2,
      weekdays: [1, 3],
      startsOn: wednesday,
      endsOn: null,
      // Someone who has left the family is not shown.
      participantIds: ['leo', 'gone'],
      responsibleIds: ['ben'],
      charge: 'chosen',
    };
    const opened = formFromSeries(series, members);

    expect(opened).toMatchObject({
      title: 'School pickup',
      locationLabel: 'School gate',
      startDay: wednesday,
      startTime: { hours: 16, minutes: 30 },
      endDay: wednesday,
      endTime: { hours: 17, minutes: 15 },
      forIds: ['leo'],
      carerIds: ['ben'],
      repeat: { every: 2, weekdays: [1, 3], until: null, custody: false },
    });
    expect(toSeriesDraft(opened, members)).toMatchObject({
      startTime: '16:30',
      durationMinutes: 45,
      everyWeeks: 2,
      weekdays: [1, 3],
      startsOn: '2027-03-10',
    });
  });

  it('ends on the next day when it runs past midnight', () => {
    const opened = formFromSeries(
      {
        id: 's1',
        familyId: 'f1',
        createdBy: 'ana',
        title: 'Night shift',
        description: null,
        locationLabel: null,
        allDay: false,
        startTime: { hours: 23, minutes: 0 },
        durationMinutes: 120,
        everyWeeks: 1,
        weekdays: [3],
        startsOn: wednesday,
        endsOn: null,
        participantIds: [],
        responsibleIds: [],
        charge: 'chosen',
      },
      members,
    );

    expect(opened.endDay).toEqual({ ...wednesday, day: 11 });
    expect(opened.endTime).toEqual({ hours: 1, minutes: 0 });
    expect(repeatIssue(opened)).toBeNull();
  });

  it('is said in words, in the order the week runs', () => {
    expect(repeatText({ every: 1, weekdays: [0, 1, 3] }, 'en', 1, i18n.t)).toBe(
      'Every week: Mon, Wed, Sun',
    );
    expect(repeatText({ every: 2, weekdays: [5] }, 'en', 1, i18n.t)).toBe('Every two weeks: Fri');
    expect(repeatText({ every: 1, weekdays: [0, 1, 2, 3, 4, 5, 6] }, 'en', 1, i18n.t)).toBe(
      'Every day',
    );
  });
});
