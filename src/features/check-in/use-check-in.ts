import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getDeviceTimezone } from '@/lib/i18n/device';

import type { Mood } from './check-in-model';
import {
  answerCheckIn,
  listFamilyCheckIns,
  startCheckIn,
  stopCheckIn,
} from './check-in-repository';

export const checkInKey = ['check-in'] as const;
export const familyCheckInsKey = (familyId: string) => [...checkInKey, 'family', familyId] as const;

/** The clock this phone lives by, which is the person's. */
const timezone = () => getDeviceTimezone() ?? 'UTC';

/**
 * How the elders of the family are today, as far as this person may know. Asked again
 * every minute while it is on screen: an adult should not have to pull to find out.
 */
export function useFamilyCheckIns(familyId: string, enabled: boolean) {
  return useQuery({
    queryKey: familyCheckInsKey(familyId),
    queryFn: () => listFamilyCheckIns(familyId),
    enabled,
    refetchInterval: 60_000,
    staleTime: 0,
  });
}

export function useStartCheckIn(familyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => startCheckIn(familyId, timezone()),
    onSettled: () => client.invalidateQueries({ queryKey: checkInKey }),
  });
}

export function useStopCheckIn(familyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => stopCheckIn(familyId),
    onSettled: () => client.invalidateQueries({ queryKey: checkInKey }),
  });
}

export function useAnswerCheckIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (mood: Mood) => answerCheckIn(mood, timezone()),
    onSettled: () => client.invalidateQueries({ queryKey: checkInKey }),
  });
}
