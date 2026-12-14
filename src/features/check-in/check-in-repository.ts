import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

import { isMood, type DailyCheckIn, type Mood } from './check-in-model';

type CheckInRow = {
  family_id: string;
  user_id: string;
  timezone: string;
  mood: string | null;
  day: string | null;
  answered_at: string | null;
};

function toCheckIn(row: CheckInRow): DailyCheckIn {
  return {
    familyId: row.family_id,
    userId: row.user_id,
    timezone: row.timezone,
    answer:
      isMood(row.mood) && row.day !== null && row.answered_at !== null
        ? { mood: row.mood, day: row.day, answeredAt: row.answered_at }
        : null,
  };
}

/**
 * How the elders of a family are today, as far as the caller may know: all of them for
 * an adult of the family, only their own for an elder. The database decides.
 */
export async function listFamilyCheckIns(familyId: string): Promise<DailyCheckIn[]> {
  const { data, error } = await supabase
    .from('daily_check_ins')
    .select('family_id, user_id, timezone, mood, day, answered_at')
    .eq('family_id', familyId);
  if (error) {
    throw toDataAppError(error);
  }
  return data.map(toCheckIn);
}

/** Starts telling the adults of a family how the caller is. Elders only. */
export async function startCheckIn(familyId: string, timezone: string): Promise<void> {
  const { error } = await supabase.rpc('start_daily_check_in', {
    p_family_id: familyId,
    p_timezone: timezone,
  });
  if (error) {
    throw toDataAppError(error);
  }
}

/** Stops it for a family. What the caller last said is erased. */
export async function stopCheckIn(familyId: string): Promise<void> {
  const { error } = await supabase.rpc('stop_daily_check_in', { p_family_id: familyId });
  if (error) {
    throw toDataAppError(error);
  }
}

/** Says how the caller is today, to every family they turned this on for. */
export async function answerCheckIn(mood: Mood, timezone: string): Promise<void> {
  const { error } = await supabase.rpc('answer_daily_check_in', {
    p_mood: mood,
    p_timezone: timezone,
  });
  if (error) {
    throw toDataAppError(error);
  }
}
