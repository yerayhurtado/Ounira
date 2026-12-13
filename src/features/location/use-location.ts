import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignedInUser } from '@/features/auth/session-provider';

import { listFamilyShares, listOwnShares, pauseShare, startShare } from './location-repository';

export const locationKey = ['location'] as const;
export const familySharesKey = (familyId: string) => [...locationKey, 'family', familyId] as const;
export const ownSharesKey = (userId: string) => [...locationKey, 'own', userId] as const;

/** How often a screen that is being looked at asks for the latest positions. */
const pollEvery = 30_000;

/**
 * The shares of the family the person may see, asked again every half minute while
 * `watching`: a position is only worth showing if it is current.
 */
export function useFamilyShares(familyId: string, watching: boolean) {
  return useQuery({
    queryKey: familySharesKey(familyId),
    queryFn: () => listFamilyShares(familyId),
    refetchInterval: watching ? pollEvery : false,
    staleTime: 0,
  });
}

/** The signed-in person's own shares: what decides whether this device reports where it is. */
export function useOwnShares() {
  const { userId } = useSignedInUser();
  return useQuery({
    queryKey: ownSharesKey(userId),
    queryFn: () => listOwnShares(userId),
    // Often enough to notice that an adult changed the person's kind, which ends the share.
    refetchInterval: 60_000,
  });
}

export function useStartShare(familyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => startShare(familyId),
    onSettled: () => client.invalidateQueries({ queryKey: locationKey }),
  });
}

export function usePauseShare(familyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => pauseShare(familyId),
    onSettled: () => client.invalidateQueries({ queryKey: locationKey }),
  });
}
