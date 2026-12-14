import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { familyEventsKey } from '@/features/events/use-events';

import type { CustodyDraft } from './custody-model';
import { getCustody, saveCustody } from './custody-repository';

export const custodyKey = (familyId: string) => ['custody', familyId] as const;

export function useCustody(familyId: string, enabled = true) {
  return useQuery({
    queryKey: custodyKey(familyId),
    queryFn: () => getCustody(familyId),
    enabled,
  });
}

/**
 * Saving refreshes it whether it succeeds or fails: a refusal usually means another
 * adult changed it meanwhile. The calendar goes with it, because repeating events
 * left to "whoever has the children" follow the custody.
 */
export function useSaveCustody(familyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (draft: CustodyDraft) => saveCustody(familyId, draft),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: custodyKey(familyId) }),
        client.invalidateQueries({ queryKey: familyEventsKey(familyId) }),
      ]),
  });
}
