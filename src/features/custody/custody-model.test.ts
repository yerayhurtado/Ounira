import {
  arrangementOf,
  changeArrangement,
  custodianOn,
  firstArrangement,
  isArrangementAvailable,
  isSamePattern,
  mondayOf,
  paintDay,
  patternFrom,
  patternOf,
  resizePattern,
  toCustodyDraft,
  weekIndexOf,
  type CustodySchedule,
} from './custody-model';

// The fourteenth of December 2026 is a Monday.
const monday = { year: 2026, month: 12, day: 14 };
const day = (offset: number) => {
  const date = new Date(Date.UTC(2026, 11, 14 + offset));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};

const schedule = (days: (string | null)[], startsOn = monday): CustodySchedule => ({
  startsOn,
  weeks: days.length === 7 ? 1 : days.length === 14 ? 2 : 4,
  days,
  updatedBy: 'nora',
  updatedAt: '2026-12-14T10:00:00Z',
});

const oneWeek = ['nora', 'nora', 'pol', 'pol', 'nora', 'pol', null];

describe('custody', () => {
  it('finds the Monday of any week', () => {
    expect(mondayOf(day(0))).toEqual(monday);
    expect(mondayOf(day(3))).toEqual(monday);
    expect(mondayOf(day(6))).toEqual(monday);
    expect(mondayOf(day(7))).toEqual(day(7));
    expect(mondayOf(day(-1))).toEqual(day(-7));
  });

  it('says who has the children on a day, and repeats in both directions', () => {
    const written = schedule(oneWeek);
    expect(custodianOn(written, day(0))).toBe('nora');
    expect(custodianOn(written, day(2))).toBe('pol');
    expect(custodianOn(written, day(6))).toBeNull();
    expect(custodianOn(written, day(9))).toBe('pol');
    expect(custodianOn(written, day(-5))).toBe('pol');
    expect(custodianOn(written, day(-7))).toBe('nora');
  });

  it('alternates whole weeks in a cycle of two', () => {
    const written = schedule([...Array<string>(7).fill('nora'), ...Array<string>(7).fill('pol')]);
    expect(custodianOn(written, day(6))).toBe('nora');
    expect(custodianOn(written, day(7))).toBe('pol');
    expect(custodianOn(written, day(14))).toBe('nora');
  });

  it('starts from one empty week when nothing is written', () => {
    expect(patternFrom(null, day(2), ['nora'])).toEqual({
      weeks: 1,
      days: [null, null, null, null, null, null, null],
    });
  });

  it('shows the pattern from the Monday of this week, wherever the cycle began', () => {
    const twoWeeks = [...Array<string>(7).fill('nora'), ...Array<string>(7).fill('pol')];
    // The cycle began last week, so this week is its second.
    const shown = patternFrom(schedule(twoWeeks, day(-7)), day(3), ['nora', 'pol']);
    expect(shown.days.slice(0, 7)).toEqual(Array(7).fill('pol'));
    expect(shown.days.slice(7)).toEqual(Array(7).fill('nora'));
  });

  it('leaves with nobody the days of an adult who is no longer in the family', () => {
    const shown = patternFrom(schedule(oneWeek), day(0), ['nora']);
    expect(shown.days).toEqual(['nora', 'nora', null, null, 'nora', null, null]);
  });

  it('repeats the pattern when the cycle grows, and keeps its start when it shrinks', () => {
    const grown = resizePattern({ weeks: 1, days: oneWeek }, 2);
    expect(grown.days).toEqual([...oneWeek, ...oneWeek]);
    const changed = paintDay(grown, 7, 'pol');
    expect(changed.days[7]).toBe('pol');
    expect(changed.days[0]).toBe('nora');
    expect(resizePattern(changed, 1)).toEqual({ weeks: 1, days: oneWeek });
  });

  it('is saved from the Monday of the week in course', () => {
    expect(toCustodyDraft({ weeks: 1, days: oneWeek }, day(4))).toEqual({
      weeks: 1,
      days: oneWeek,
      startsOn: monday,
    });
  });
});

describe('the usual ways of sharing custody', () => {
  const adults = ['nora', 'pol'];
  const week = (who: string) => Array<string>(7).fill(who);

  it('gives a week to each, starting with whoever has them now', () => {
    const arrangement = { kind: 'alternateWeeks', now: 'pol', then: 'nora', changeDay: 0 } as const;

    expect(patternOf(arrangement, 2)).toEqual({
      weeks: 2,
      days: [...week('pol'), ...week('nora')],
    });
    expect(arrangementOf(patternOf(arrangement, 2), 2)).toEqual(arrangement);
  });

  it('changes hands on the day of the week chosen', () => {
    // They change on Fridays. On a Wednesday, the week in course began last Friday.
    const arrangement = { kind: 'alternateWeeks', now: 'nora', then: 'pol', changeDay: 4 } as const;
    const { days } = patternOf(arrangement, 2);

    expect(days.slice(0, 4)).toEqual(Array(4).fill('nora'));
    expect(days.slice(4, 11)).toEqual(week('pol'));
    expect(days.slice(11)).toEqual(Array(3).fill('nora'));
    expect(arrangementOf({ weeks: 2, days }, 2)).toEqual(arrangement);
    // Opened on the Saturday, it is the other adult who has them now.
    expect(arrangementOf({ weeks: 2, days }, 5)).toEqual({
      kind: 'alternateWeeks',
      now: 'pol',
      then: 'nora',
      changeDay: 4,
    });
  });

  it('keeps the same days every week', () => {
    const days = ['nora', 'nora', 'pol', 'pol', 'nora', null, null];

    expect(patternOf({ kind: 'fixedDays', days }, 0)).toEqual({ weeks: 1, days });
    expect(arrangementOf({ weeks: 1, days }, 0)).toEqual({ kind: 'fixedDays', days });
    // Four equal weeks are the same days every week.
    expect(arrangementOf(resizePattern({ weeks: 1, days }, 4), 3)).toEqual({
      kind: 'fixedDays',
      days,
    });
  });

  it('keeps the week with one adult and takes the weekends in turns', () => {
    const arrangement = {
      kind: 'weekdaysWeekends',
      weekdays: 'nora',
      thisWeekend: 'pol',
      nextWeekend: 'nora',
    } as const;
    const pattern = patternOf(arrangement, 1);

    expect(pattern.days).toEqual([
      ...Array<string>(5).fill('nora'),
      'pol',
      'pol',
      ...Array<string>(7).fill('nora'),
    ]);
    expect(arrangementOf(pattern, 1)).toEqual(arrangement);
  });

  it('opens anything else day by day', () => {
    const pattern = {
      weeks: 2 as const,
      days: ['nora', 'pol', 'nora', 'pol', 'nora', 'pol', null, ...week('pol')],
    };

    expect(arrangementOf(pattern, 0)).toEqual({ kind: 'custom', pattern });
  });

  it('starts a new family with a week each, beginning with whoever is looking', () => {
    expect(firstArrangement(adults, 'pol')).toEqual({
      kind: 'alternateWeeks',
      now: 'pol',
      then: 'nora',
      changeDay: 0,
    });
    expect(firstArrangement(['nora'], 'nora')).toEqual({ kind: 'fixedDays', days: week('nora') });
    expect(isArrangementAvailable('alternateWeeks', ['nora'])).toBe(false);
    expect(isArrangementAvailable('fixedDays', ['nora'])).toBe(true);
  });

  it('keeps what it can when the family picks another way', () => {
    const weeks = { kind: 'alternateWeeks', now: 'pol', then: 'nora', changeDay: 0 } as const;

    expect(changeArrangement(weeks, 'fixedDays', 2, adults, 'nora')).toEqual({
      kind: 'fixedDays',
      days: week('pol'),
    });
    expect(changeArrangement(weeks, 'weekdaysWeekends', 2, adults, 'nora')).toEqual({
      kind: 'weekdaysWeekends',
      weekdays: 'pol',
      thisWeekend: 'pol',
      nextWeekend: 'nora',
    });
    expect(changeArrangement(weeks, 'custom', 2, adults, 'nora')).toEqual({
      kind: 'custom',
      pattern: patternOf(weeks, 2),
    });
    expect(
      changeArrangement(
        { kind: 'fixedDays', days: Array(7).fill(null) },
        'alternateWeeks',
        2,
        adults,
        'nora',
      ),
    ).toEqual({ kind: 'alternateWeeks', now: 'nora', then: 'pol', changeDay: 0 });
  });

  it('knows which day of the week today is, counted from Monday', () => {
    expect(weekIndexOf(day(0))).toBe(0);
    expect(weekIndexOf(day(4))).toBe(4);
    expect(weekIndexOf(day(6))).toBe(6);
    expect(weekIndexOf(day(7))).toBe(0);
  });

  it('takes two patterns as the same when they give the same days, whatever their cycle', () => {
    expect(
      isSamePattern({ weeks: 1, days: oneWeek }, { weeks: 2, days: [...oneWeek, ...oneWeek] }),
    ).toBe(true);
    expect(
      isSamePattern({ weeks: 1, days: oneWeek }, { weeks: 2, days: [...oneWeek, ...week('pol')] }),
    ).toBe(false);
  });
});
