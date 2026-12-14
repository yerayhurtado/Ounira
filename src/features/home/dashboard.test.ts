import type { EventParticipant, FamilyEvent } from '@/features/events/types';

import { buildDashboard, startsIn, isOver } from './dashboard';

const today = { year: 2027, month: 3, day: 10 };
const now = new Date(2027, 2, 10, 12, 0);
const local = (day: number, hours: number, minutes = 0) =>
  new Date(2027, 2, day, hours, minutes).toISOString();

const me = (status: EventParticipant['status'], isResponsible = false): EventParticipant => ({
  userId: 'ana',
  status,
  isResponsible,
});
const ben: EventParticipant = { userId: 'ben', status: 'going', isResponsible: true };

let count = 0;
const event = (overrides: Partial<FamilyEvent>): FamilyEvent => ({
  id: `e${(count += 1)}`,
  familyId: 'f1',
  createdBy: 'ben',
  title: 'Event',
  description: null,
  startsAt: local(10, 16),
  endsAt: local(10, 17),
  allDay: false,
  locationLabel: null,
  seriesId: null,
  participants: [ben],
  ...overrides,
});

const allDay = (first: number, last: number, overrides: Partial<FamilyEvent> = {}) =>
  event({
    allDay: true,
    startsAt: new Date(Date.UTC(2027, 2, first)).toISOString(),
    endsAt: new Date(Date.UTC(2027, 2, last + 1)).toISOString(),
    ...overrides,
  });

const titles = (events: FamilyEvent[]) => events.map((item) => item.title);

describe('isOver', () => {
  it('lets a timed event go once it has ended', () => {
    expect(isOver(event({ startsAt: local(10, 9), endsAt: local(10, 10) }), today, now)).toBe(true);
    expect(isOver(event({ startsAt: local(10, 11), endsAt: local(10, 13) }), today, now)).toBe(
      false,
    );
  });

  it('keeps an all-day event until its last day is behind', () => {
    expect(isOver(allDay(9, 10), today, now)).toBe(false);
    expect(isOver(allDay(8, 9), today, now)).toBe(true);
  });
});

describe('today', () => {
  it('puts forward what is happening or comes next, not what already ended', () => {
    const board = buildDashboard(
      [
        event({ title: 'Breakfast', startsAt: local(10, 8), endsAt: local(10, 9) }),
        event({ title: 'Dinner', startsAt: local(10, 20), endsAt: local(10, 21) }),
        event({ title: 'Pickup', startsAt: local(10, 16), endsAt: local(10, 17) }),
      ],
      today,
      now,
      'ana',
    );

    expect(board.next?.title).toBe('Pickup');
    expect(titles(board.today)).toEqual(['Breakfast', 'Pickup', 'Dinner']);
    expect(titles(board.alsoToday)).toEqual(['Breakfast', 'Dinner']);
  });

  it('prefers a timed event to one that lasts all day', () => {
    const board = buildDashboard(
      [allDay(10, 10, { title: 'Holiday' }), event({ title: 'Pickup' })],
      today,
      now,
      'ana',
    );

    expect(board.next?.title).toBe('Pickup');
  });

  it('falls back to an all-day event, and to nothing when the day is done', () => {
    const holiday = allDay(10, 10, { title: 'Holiday' });
    const done = event({ title: 'Breakfast', startsAt: local(10, 8), endsAt: local(10, 9) });

    expect(buildDashboard([holiday, done], today, now, 'ana').next?.title).toBe('Holiday');
    expect(buildDashboard([done], today, now, 'ana').next).toBeNull();
  });
});

describe('what needs someone', () => {
  it('lists the events still waiting for the person’s answer, soonest first', () => {
    const board = buildDashboard(
      [
        event({
          title: 'Later',
          startsAt: local(13, 10),
          endsAt: local(13, 11),
          participants: [ben, me('pending')],
        }),
        event({ title: 'Soon', participants: [ben, me('pending')] }),
        event({ title: 'Answered', participants: [ben, me('going')] }),
        event({ title: 'Not mine' }),
        event({
          title: 'Gone',
          startsAt: local(10, 8),
          endsAt: local(10, 9),
          participants: [ben, me('pending')],
        }),
      ],
      today,
      now,
      'ana',
    );

    expect(titles(board.toAnswer)).toEqual(['Soon', 'Later']);
  });

  it('lists the events nobody is responsible for', () => {
    const board = buildDashboard(
      [
        event({ title: 'Covered' }),
        event({ title: 'Open', participants: [me('going')] }),
        event({ title: 'Empty', startsAt: local(11, 9), endsAt: local(11, 10), participants: [] }),
      ],
      today,
      now,
      'ana',
    );

    expect(titles(board.unassigned)).toEqual(['Open', 'Empty']);
  });
});

describe('the coming days', () => {
  it('groups what starts on each of the next seven days and skips empty ones', () => {
    const board = buildDashboard(
      [
        event({ title: 'Today' }),
        event({ title: 'Friday', startsAt: local(12, 9), endsAt: local(12, 10) }),
        event({ title: 'Tomorrow', startsAt: local(11, 9), endsAt: local(11, 10) }),
        event({ title: 'Edge', startsAt: local(17, 9), endsAt: local(17, 10) }),
        event({ title: 'Too far', startsAt: local(18, 9), endsAt: local(18, 10) }),
      ],
      today,
      now,
      'ana',
    );

    expect(board.upcoming.map((group) => [group.day.day, titles(group.events)])).toEqual([
      [11, ['Tomorrow']],
      [12, ['Friday']],
      [17, ['Edge']],
    ]);
  });

  it('lists an event of several days once, on the day it starts', () => {
    const board = buildDashboard(
      [allDay(12, 14, { title: 'Trip' }), allDay(9, 11, { title: 'Visit' })],
      today,
      now,
      'ana',
    );

    expect(board.upcoming.map((group) => [group.day.day, titles(group.events)])).toEqual([
      [12, ['Trip']],
    ]);
    expect(titles(board.today)).toEqual(['Visit']);
  });
});

describe('how close an event is', () => {
  const at = (hours: number, minutes = 0) => new Date(2027, 2, 10, hours, minutes);
  const timed = (start: Date, end: Date) =>
    ({ allDay: false, startsAt: start.toISOString(), endsAt: end.toISOString() }) as FamilyEvent;

  it('counts minutes inside the hour and hours after that', () => {
    const pickup = timed(at(16, 30), at(17));

    expect(startsIn(pickup, at(16, 5))).toEqual({ kind: 'minutes', count: 25 });
    expect(startsIn(pickup, at(14, 20))).toEqual({ kind: 'hours', count: 2 });
  });

  it('says now while the event is under way, and nothing once it is over', () => {
    const pickup = timed(at(16, 30), at(17));

    expect(startsIn(pickup, at(16, 45))).toEqual({ kind: 'now' });
    expect(startsIn(pickup, at(17))).toBeNull();
  });

  it('leaves all-day events and events a day away to their date', () => {
    const allDay = { ...timed(at(0), at(23)), allDay: true };
    const far = timed(new Date(2027, 2, 12, 9), new Date(2027, 2, 12, 10));

    expect(startsIn(allDay, at(8))).toBeNull();
    expect(startsIn(far, at(8))).toBeNull();
  });
});

describe('for someone the family looks after', () => {
  const mine = event({ title: 'My check-up', participants: [me('pending'), ben] });
  const theirs = event({ title: 'Lawyer', startsAt: local(10, 18), endsAt: local(10, 19) });
  const open = event({
    title: 'Nobody yet',
    startsAt: local(12, 9),
    endsAt: local(12, 10),
    participants: [me('going')],
  });

  it('shows only the events the person takes part in, and asks them for no answer', () => {
    const board = buildDashboard([mine, theirs, open], today, now, 'ana', true);

    expect(titles(board.today)).toEqual(['My check-up']);
    expect(board.toAnswer).toEqual([]);
    expect(board.upcoming.flatMap((day) => titles(day.events))).toEqual(['Nobody yet']);
  });

  it("never lists events waiting for somebody to take charge: that is the adults' concern", () => {
    expect(buildDashboard([mine, theirs, open], today, now, 'ana', true).unassigned).toEqual([]);
    expect(titles(buildDashboard([mine, theirs, open], today, now, 'ana').unassigned)).toEqual([
      'Nobody yet',
    ]);
  });
});
