import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

import type { LocationShare } from './location-model';

const shareColumns =
  'family_id, user_id, started_at, paused_at, latitude, longitude, accuracy_meters, recorded_at';

type ShareRow = {
  family_id: string;
  user_id: string;
  started_at: string;
  paused_at: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy_meters: number | null;
  recorded_at: string | null;
};

function toShare(row: ShareRow): LocationShare {
  return {
    familyId: row.family_id,
    userId: row.user_id,
    startedAt: row.started_at,
    pausedAt: row.paused_at,
    position:
      row.latitude !== null && row.longitude !== null && row.recorded_at !== null
        ? {
            latitude: row.latitude,
            longitude: row.longitude,
            accuracyMeters: row.accuracy_meters,
            recordedAt: row.recorded_at,
          }
        : null,
  };
}

/**
 * The shares of a family that the caller may see: all of them for an adult of the
 * family, only their own for someone the family looks after. The database decides.
 */
export async function listFamilyShares(familyId: string): Promise<LocationShare[]> {
  const { data, error } = await supabase
    .from('location_shares')
    .select(shareColumns)
    .eq('family_id', familyId)
    .overrideTypes<ShareRow[], { merge: false }>();
  if (error) {
    throw toDataAppError(error);
  }
  return data.map(toShare);
}

/** The caller's own shares, across all their families. */
export async function listOwnShares(userId: string): Promise<LocationShare[]> {
  const { data, error } = await supabase
    .from('location_shares')
    .select(shareColumns)
    .eq('user_id', userId)
    .overrideTypes<ShareRow[], { merge: false }>();
  if (error) {
    throw toDataAppError(error);
  }
  return data.map(toShare);
}

/** Starts sharing the caller's location with the adults of a family, or resumes it after a pause. */
export async function startShare(familyId: string): Promise<void> {
  const { error } = await supabase.rpc('start_location_share', { p_family_id: familyId });
  if (error) {
    throw toDataAppError(error);
  }
}

/** Pauses the caller's sharing with a family. The position kept for it is erased. Elders only. */
export async function pauseShare(familyId: string): Promise<void> {
  const { error } = await supabase.rpc('pause_location_share', { p_family_id: familyId });
  if (error) {
    throw toDataAppError(error);
  }
}

/**
 * Sends where the device is now to every share of the caller that is running.
 * Answers how many took it: zero means there is nothing to feed.
 */
export async function publishPosition(position: {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
}): Promise<number> {
  const { data, error } = await supabase.rpc('publish_location', {
    p_latitude: position.latitude,
    p_longitude: position.longitude,
    // The generated types do not mark the argument as optional, though the function accepts null.
    p_accuracy_meters: position.accuracyMeters as number,
  });
  if (error) {
    throw toDataAppError(error);
  }
  return data;
}
