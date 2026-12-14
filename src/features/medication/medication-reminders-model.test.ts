import type { Medication } from './medication-model';
import { instantIn, maxReminders, upcomingDoses } from './medication-reminders-model';

const medicine = (extra: Partial<Medication> = {}): Medication => ({
  id: 'sintrom',
  familyId: 'family',
  userId: 'rosa',
  name: 'Sintrom',
  dose: '1 pill',
  times: ['09:00', '21:00'],
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  timezone: 'Europe/Madrid',
  endsOn: null,
  outOfStockAt: null,
  ...extra,
});

// Wednesday 10 March 2027, 10:00 in Madrid (UTC+1 in winter).
const now = new Date('2027-03-10T09:00:00.000Z');
const iso = (dates: Date[]) => dates.map((date) => date.toISOString());

describe('instantIn', () => {
  it('reads a time by the clock of the timezone, in winter and in summer', () => {
    const nine = { hours: 9, minutes: 0 };
    expect(instantIn('Europe/Madrid', { year: 2027, month: 3, day: 10 }, nine).toISOString()).toBe(
      '2027-03-10T08:00:00.000Z',
    );
    expect(instantIn('Europe/Madrid', { year: 2027, month: 7, day: 10 }, nine).toISOString()).toBe(
      '2027-07-10T07:00:00.000Z',
    );
    expect(
      instantIn('America/New_York', { year: 2027, month: 1, day: 5 }, nine).toISOString(),
    ).toBe('2027-01-05T14:00:00.000Z');
  });
});

describe('upcomingDoses', () => {
  it('gives the coming moments, soonest first, and nothing that has passed', () => {
    expect(iso(upcomingDoses([medicine()], new Set(), now, 1))).toEqual([
      '2027-03-10T20:00:00.000Z',
      '2027-03-11T08:00:00.000Z',
    ]);
  });

  it('gives one moment for everything due at the same time', () => {
    const doses = upcomingDoses(
      [medicine(), medicine({ id: 'omeprazole', times: ['21:00'] })],
      new Set(),
      now,
      1,
    );
    expect(iso(doses)).toEqual(['2027-03-10T20:00:00.000Z', '2027-03-11T08:00:00.000Z']);
  });

  it('leaves out the days a medicine is not taken, and those after its last day', () => {
    // Not on Thursdays (11 March).
    expect(
      iso(upcomingDoses([medicine({ weekdays: [0, 1, 2, 3, 5, 6] })], new Set(), now, 2)),
    ).toEqual(['2027-03-10T20:00:00.000Z', '2027-03-12T08:00:00.000Z']);
    expect(iso(upcomingDoses([medicine({ endsOn: '2027-03-10' })], new Set(), now, 2))).toEqual([
      '2027-03-10T20:00:00.000Z',
    ]);
  });

  it('leaves out a moment that has already been answered', () => {
    const answered = new Set([new Date('2027-03-10T20:00:00.000Z').getTime()]);
    expect(iso(upcomingDoses([medicine()], answered, now, 1))).toEqual([
      '2027-03-11T08:00:00.000Z',
    ]);
  });

  it('never sets more than a phone can hold', () => {
    const often = medicine({
      times: ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00'],
    });
    const more = medicine({ id: 'other', times: ['01:00', '04:00', '07:00', '10:00', '13:00'] });
    expect(upcomingDoses([often, more], new Set(), now, 7)).toHaveLength(maxReminders);
  });
});
