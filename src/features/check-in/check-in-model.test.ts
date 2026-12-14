import type { FamilyMember } from '@/features/families/types';

import { dayIn, eldersToday, isMood, todaysAnswer, type DailyCheckIn } from './check-in-model';

const member = (userId: string, kind: FamilyMember['kind']): FamilyMember => ({
  userId,
  displayName: userId,
  role: 'member',
  kind,
  joinedAt: '2027-01-01T00:00:00.000Z',
  avatarPath: null,
});

const checkIn = (userId: string, answer: DailyCheckIn['answer'] = null): DailyCheckIn => ({
  familyId: 'family',
  userId,
  timezone: 'Europe/Madrid',
  answer,
});

// Ten in the morning in Madrid.
const now = new Date('2027-03-10T09:00:00.000Z');

describe('dayIn', () => {
  it('is the date on the clock of that timezone', () => {
    const lateEvening = new Date('2027-03-10T23:30:00.000Z');
    expect(dayIn('Europe/Madrid', lateEvening)).toBe('2027-03-11');
    expect(dayIn('America/New_York', lateEvening)).toBe('2027-03-10');
  });

  it('is unknown for a timezone the platform does not know', () => {
    expect(dayIn('Not/AZone', now)).toBeNull();
  });
});

describe('todaysAnswer', () => {
  it('is what the person said on their own day', () => {
    const said = checkIn('rosa', {
      mood: 'okay',
      day: '2027-03-10',
      answeredAt: '2027-03-10T07:15:00.000Z',
    });
    expect(todaysAnswer(said, now)).toEqual({
      mood: 'okay',
      answeredAt: '2027-03-10T07:15:00.000Z',
    });
  });

  it('is nothing before the person answers', () => {
    expect(todaysAnswer(checkIn('rosa'), now)).toBeNull();
  });

  it("does not read yesterday's answer as today's", () => {
    const yesterday = checkIn('rosa', {
      mood: 'bad',
      day: '2027-03-09',
      answeredAt: '2027-03-09T20:00:00.000Z',
    });
    expect(todaysAnswer(yesterday, now)).toBeNull();
  });

  it('follows the clock of the person, not of whoever is looking', () => {
    // Just after midnight in Madrid: still the 10th in New York, already the 11th there.
    const afterMidnight = new Date('2027-03-10T23:30:00.000Z');
    const said = checkIn('rosa', {
      mood: 'good',
      day: '2027-03-10',
      answeredAt: '2027-03-10T08:00:00.000Z',
    });
    expect(todaysAnswer(said, afterMidnight)).toBeNull();
    expect(todaysAnswer({ ...said, timezone: 'America/New_York' }, afterMidnight)).not.toBeNull();
  });

  it('counts a day from the answer where the clock is unknown', () => {
    const said = checkIn('rosa', {
      mood: 'good',
      day: '2027-03-10',
      answeredAt: '2027-03-10T07:00:00.000Z',
    });
    const unknown = { ...said, timezone: 'Not/AZone' };
    expect(todaysAnswer(unknown, now)).not.toBeNull();
    expect(todaysAnswer(unknown, new Date('2027-03-11T08:00:00.000Z'))).toBeNull();
  });
});

describe('eldersToday', () => {
  const members = [
    member('ana', 'adult'),
    member('rosa', 'elder'),
    member('leo', 'child'),
    member('pau', 'elder'),
    member('mar', 'elder'),
  ];

  it('lists only the elders, each with how they are', () => {
    const rows = eldersToday(
      members,
      [
        checkIn('rosa', {
          mood: 'good',
          day: '2027-03-10',
          answeredAt: '2027-03-10T07:15:00.000Z',
        }),
        checkIn('pau'),
      ],
      now,
    );
    expect(rows.map((row) => [row.member.userId, row.state])).toEqual([
      ['rosa', 'good'],
      ['pau', 'waiting'],
      ['mar', 'off'],
    ]);
    expect(rows[0]?.answeredAt).toBe('2027-03-10T07:15:00.000Z');
  });

  it('puts whoever is not well first', () => {
    const rows = eldersToday(
      members,
      [checkIn('mar', { mood: 'bad', day: '2027-03-10', answeredAt: '2027-03-10T08:00:00.000Z' })],
      now,
    );
    expect(rows.map((row) => row.member.userId)).toEqual(['mar', 'rosa', 'pau']);
  });

  it("shows someone whose answer is yesterday's as not having answered", () => {
    const rows = eldersToday(
      [member('rosa', 'elder')],
      [checkIn('rosa', { mood: 'bad', day: '2027-03-09', answeredAt: '2027-03-09T08:00:00.000Z' })],
      now,
    );
    expect(rows[0]?.state).toBe('waiting');
  });
});

describe('isMood', () => {
  it('accepts the three answers and nothing else', () => {
    expect(['good', 'okay', 'bad'].every(isMood)).toBe(true);
    expect(isMood('terrible')).toBe(false);
    expect(isMood(null)).toBe(false);
  });
});
