import {
  addDays,
  addMonths,
  allDayInstants,
  dayKey,
  eventDayKeys,
  eventSpan,
  groupEventsByDay,
  monthGrid,
  monthQueryRange,
  parseDayKey,
  toLocalDate,
} from './calendar-dates';

const local = (year: number, month: number, day: number, hours = 0, minutes = 0) =>
  new Date(year, month - 1, day, hours, minutes).toISOString();

describe('day keys', () => {
  it('writes a day as sortable text and reads it back', () => {
    expect(dayKey({ year: 2027, month: 3, day: 9 })).toBe('2027-03-09');
    expect(parseDayKey('2027-03-09')).toEqual({ year: 2027, month: 3, day: 9 });
  });

  it('rejects text that is not a real date', () => {
    expect(parseDayKey('2027-02-31')).toBeNull();
    expect(parseDayKey('tomorrow')).toBeNull();
    expect(parseDayKey('2027-3-9')).toBeNull();
  });
});

describe('moving through the calendar', () => {
  it('adds days across month and year ends', () => {
    expect(addDays({ year: 2027, month: 12, day: 31 }, 1)).toEqual({
      year: 2028,
      month: 1,
      day: 1,
    });
    expect(addDays({ year: 2028, month: 3, day: 1 }, -1)).toEqual({
      year: 2028,
      month: 2,
      day: 29,
    });
  });

  it('adds months across year ends in both directions', () => {
    expect(addMonths({ year: 2027, month: 12 }, 1)).toEqual({ year: 2028, month: 1 });
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
    expect(addMonths({ year: 2027, month: 5 }, 0)).toEqual({ year: 2027, month: 5 });
  });
});

describe('monthGrid', () => {
  it('shows whole weeks starting on Monday', () => {
    // March 2027 starts on a Monday and has 31 days: five weeks, ending Sunday 4 April.
    const weeks = monthGrid({ year: 2027, month: 3 }, 1);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.[0]).toEqual({ year: 2027, month: 3, day: 1 });
    expect(weeks[4]?.[6]).toEqual({ year: 2027, month: 4, day: 4 });
  });

  it('shows whole weeks starting on Sunday', () => {
    const weeks = monthGrid({ year: 2027, month: 3 }, 0);
    expect(weeks[0]?.[0]).toEqual({ year: 2027, month: 2, day: 28 });
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it('uses six weeks when the month needs them and four when it fits', () => {
    // May 2027 starts on a Saturday; February 2027 starts on a Monday with 28 days.
    expect(monthGrid({ year: 2027, month: 5 }, 1)).toHaveLength(6);
    expect(monthGrid({ year: 2027, month: 2 }, 1)).toHaveLength(4);
  });
});

describe('monthQueryRange', () => {
  it('covers the visible weeks with a day to spare on each side', () => {
    const { from, to } = monthQueryRange({ year: 2027, month: 3 }, 1);
    expect(new Date(from).getTime()).toBe(new Date(2027, 1, 28).getTime());
    expect(new Date(to).getTime()).toBe(new Date(2027, 3, 6).getTime());
  });
});

describe('all-day events', () => {
  it('are stored as whole UTC days, ending the day after the last one', () => {
    expect(
      allDayInstants({ year: 2027, month: 3, day: 12 }, { year: 2027, month: 3, day: 13 }),
    ).toEqual({
      startsAt: '2027-03-12T00:00:00.000Z',
      endsAt: '2027-03-14T00:00:00.000Z',
    });
  });

  it('read back as the same dates whatever the device zone', () => {
    const event = {
      startsAt: '2027-03-12T00:00:00.000Z',
      endsAt: '2027-03-14T00:00:00.000Z',
      allDay: true,
    };
    expect(eventSpan(event)).toEqual({
      first: { year: 2027, month: 3, day: 12 },
      last: { year: 2027, month: 3, day: 13 },
    });
    expect(eventDayKeys(event)).toEqual(['2027-03-12', '2027-03-13']);
  });
});

describe('timed events', () => {
  it('occupy the day they happen on', () => {
    const event = {
      startsAt: local(2027, 3, 10, 16),
      endsAt: local(2027, 3, 10, 17),
      allDay: false,
    };
    expect(eventDayKeys(event)).toEqual(['2027-03-10']);
  });

  it('occupy both days when they cross midnight', () => {
    const event = {
      startsAt: local(2027, 3, 10, 22),
      endsAt: local(2027, 3, 11, 2),
      allDay: false,
    };
    expect(eventDayKeys(event)).toEqual(['2027-03-10', '2027-03-11']);
  });

  it('do not occupy the day that begins when they end', () => {
    const event = {
      startsAt: local(2027, 3, 10, 20),
      endsAt: local(2027, 3, 11, 0),
      allDay: false,
    };
    expect(eventDayKeys(event)).toEqual(['2027-03-10']);
  });
});

describe('groupEventsByDay', () => {
  it('lists each day with all-day events first, then by start time', () => {
    const events = [
      {
        title: 'Dinner',
        startsAt: local(2027, 3, 10, 20),
        endsAt: local(2027, 3, 10, 22),
        allDay: false,
      },
      {
        title: 'Pickup',
        startsAt: local(2027, 3, 10, 16),
        endsAt: local(2027, 3, 10, 17),
        allDay: false,
      },
      {
        title: 'Holiday',
        startsAt: '2027-03-10T00:00:00.000Z',
        endsAt: '2027-03-12T00:00:00.000Z',
        allDay: true,
      },
    ];
    const days = groupEventsByDay(events);

    expect(days.get('2027-03-10')?.map((event) => event.title)).toEqual([
      'Holiday',
      'Pickup',
      'Dinner',
    ]);
    expect(days.get('2027-03-11')?.map((event) => event.title)).toEqual(['Holiday']);
    expect(days.has('2027-03-12')).toBe(false);
  });
});

describe('toLocalDate', () => {
  it('builds the instant for a day and a time on this device', () => {
    const date = toLocalDate({ year: 2027, month: 3, day: 10 }, 16, 30);
    expect([
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
    ]).toEqual([2027, 2, 10, 16, 30]);
  });
});
