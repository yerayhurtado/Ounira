/**
 * How the elders of a family say they are today, and the small rules about it: which
 * answer still counts as today's, and what an adult is shown about each elder. Free of
 * React and of the platform, so it can be tested on its own.
 */
import type { FamilyMember } from '@/features/families/types';

export const moods = ['good', 'okay', 'bad'] as const;

export type Mood = (typeof moods)[number];

export function isMood(value: unknown): value is Mood {
  return moods.some((mood) => mood === value);
}

/** One elder telling the adults of one family how they are. */
export type DailyCheckIn = {
  familyId: string;
  userId: string;
  /** The clock the person lives by: it decides when their day ends. */
  timezone: string;
  /** Absent until the person answers, and again once their day is over. */
  answer: { mood: Mood; day: string; answeredAt: string } | null;
};

const dayMs = 24 * 60 * 60_000;

/** The calendar date it is in a timezone, as `2027-03-10`. Null where the platform cannot tell. */
export function dayIn(timezone: string, now: Date): string | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) => parts.find((item) => item.type === type)?.value;
    const [year, month, day] = [part('year'), part('month'), part('day')];
    return year !== undefined && month !== undefined && day !== undefined
      ? `${year}-${month}-${day}`
      : null;
  } catch {
    return null;
  }
}

/**
 * What the person said today, or null. The database erases an answer when the
 * person's day ends, a few minutes late at most; this is the same rule, applied to
 * what is on screen, so yesterday's answer is never read as today's.
 */
export function todaysAnswer(
  checkIn: DailyCheckIn,
  now: Date,
): { mood: Mood; answeredAt: string } | null {
  if (checkIn.answer === null) {
    return null;
  }
  const { mood, day, answeredAt } = checkIn.answer;
  const today = dayIn(checkIn.timezone, now);
  const current =
    today !== null ? day === today : now.getTime() - new Date(answeredAt).getTime() < dayMs;
  return current ? { mood, answeredAt } : null;
}

/** What an adult is shown about one elder of the family. */
export type ElderToday = {
  member: FamilyMember;
  /** `off`: the person has not turned this on. `waiting`: on, and nothing said today. */
  state: Mood | 'waiting' | 'off';
  answeredAt: string | null;
};

/** The elders of the family and how each is today. Whoever is not well comes first. */
export function eldersToday(
  members: readonly FamilyMember[],
  checkIns: readonly DailyCheckIn[],
  now: Date,
): ElderToday[] {
  const rows = members
    .filter((member) => member.kind === 'elder')
    .map((member): ElderToday => {
      const checkIn = checkIns.find((item) => item.userId === member.userId);
      if (checkIn === undefined) {
        return { member, state: 'off', answeredAt: null };
      }
      const answer = todaysAnswer(checkIn, now);
      return answer === null
        ? { member, state: 'waiting', answeredAt: null }
        : { member, state: answer.mood, answeredAt: answer.answeredAt };
    });
  return [
    ...rows.filter((row) => row.state === 'bad'),
    ...rows.filter((row) => row.state !== 'bad'),
  ];
}
