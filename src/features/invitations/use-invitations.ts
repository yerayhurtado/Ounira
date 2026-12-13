import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignedInUser } from '@/features/auth/session-provider';
import type { FamilyRole } from '@/features/families/types';
import { familiesKey, familyMembersKey } from '@/features/families/use-families';

import {
  acceptInvitation,
  createInvitation,
  listPendingInvitations,
  revokeInvitation,
} from './invitations-repository';

const invitationsKey = (familyId: string) => ['invitations', familyId] as const;

export function usePendingInvitations(familyId: string, enabled: boolean) {
  return useQuery({
    queryKey: invitationsKey(familyId),
    queryFn: () => listPendingInvitations(familyId),
    enabled,
  });
}

export function useCreateInvitation(familyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (role: FamilyRole) => createInvitation(familyId, role),
    onSuccess: () => client.invalidateQueries({ queryKey: invitationsKey(familyId) }),
  });
}

export function useRevokeInvitation(familyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: revokeInvitation,
    // Also after a failure: the invitation may have been used or revoked meanwhile.
    onSettled: () => client.invalidateQueries({ queryKey: invitationsKey(familyId) }),
  });
}

export function useAcceptInvitation() {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: acceptInvitation,
    onSuccess: ({ familyId }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: familiesKey(userId) }),
        client.invalidateQueries({ queryKey: familyMembersKey(familyId) }),
      ]),
  });
}
