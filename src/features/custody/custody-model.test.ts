import {
  custodianOn,
  mondayOf,
  paintDay,
  patternFrom,
  resizePattern,
  toCustodyDraft,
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
