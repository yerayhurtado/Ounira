import { dayKey, parseDayKey } from '@/features/events/calendar-dates';
import { AppError } from '@/lib/errors';
import { getDeviceTimezone } from '@/lib/i18n/device';
import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

import { toCycleWeeks, type CustodyDraft, type CustodySchedule } from './custody-model';

/** The custody a family has written down, if any. Only its adults can read it. */
export async function getCustody(familyId: string): Promise<CustodySchedule | null> {
  const { data, error } = await supabase
    .from('custody_schedules')
    .select('starts_on, weeks, days, updated_by, updated_at')
    .eq('family_id', familyId)
    .maybeSingle()
    .overrideTypes<
      {
        starts_on: string;
        weeks: number;
        days: (string | null)[];
        updated_by: string | null;
        updated_at: string;
      } | null,
      { merge: false }
    >();
  if (error) {
    throw toDataAppError(error);
  }
  if (data === null) {
    return null;
  }
  const startsOn = parseDayKey(data.starts_on);
  if (startsOn === null) {
    throw new AppError('unknown');
  }
  return {
    startsOn,
    weeks: toCycleWeeks(data.weeks),
    days: data.days,
    updatedBy: data.updated_by,
    updatedAt: data.updated_at,
  };
}

/** Writes the custody down in place of what was there. The other adults are told. */
export async function saveCustody(familyId: string, draft: CustodyDraft): Promise<void> {
  const { error } = await supabase.rpc('save_custody', {
    p_family_id: familyId,
    p_starts_on: dayKey(draft.startsOn),
    p_weeks: draft.weeks,
    // A day with nobody written down travels as null, which the generated type leaves out.
    p_days: draft.days as string[],
    p_timezone: getDeviceTimezone() ?? 'UTC',
  });
  if (error) {
    throw toDataAppError(error);
  }
}
