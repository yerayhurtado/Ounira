import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignedInUser } from '@/features/auth/session-provider';

import {
  createFamily,
  deleteFamily,
  getFamilyMembers,
  leaveFamily,
  listMyFamilies,
  removeFamilyMember,
  renameFamily,
  setFamilyCare,
  setMemberKind,
  updateMemberRole,
} from './families-repository';
import type { CareKind, FamilyRole, MemberKind } from './types';

export const familiesKey = (userId: string) => ['families', userId] as const;
export const familyMembersKey = (familyId: string) => ['family-members', familyId] as const;

export function useFamilies() {
  const { userId } = useSignedInUser();
  return useQuery({ queryKey: familiesKey(userId), queryFn: () => listMyFamilies(userId) });
}

export function useFamilyMembers(familyId: string, enabled = true) {
  return useQuery({
    queryKey: familyMembersKey(familyId),
    queryFn: () => getFamilyMembers(familyId),
    enabled,
  });
}

export function useCreateFamily() {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: createFamily,
    onSuccess: () => client.invalidateQueries({ queryKey: familiesKey(userId) }),
  });
}

/**
 * Each mutation names its family explicitly. Nothing reads "the active family" at
 * the moment of writing, so switching family mid-request cannot redirect a change.
 */
export function useRenameFamily(familyId: string) {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => renameFamily(familyId, name),
    onSuccess: () => client.invalidateQueries({ queryKey: familiesKey(userId) }),
  });
}

export function useSetFamilyCare(familyId: string) {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (caresFor: readonly CareKind[]) => setFamilyCare(familyId, caresFor),
    onSettled: () => client.invalidateQueries({ queryKey: familiesKey(userId) }),
  });
}

/**
 * Role changes and removals refresh the roster and the caller's own families whether
 * they succeed or fail: a refusal usually means someone else changed a role meanwhile,
 * and the screen should show the current truth.
 */
function useRefreshFamily(familyId: string) {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: familyMembersKey(familyId) }),
      client.invalidateQueries({ queryKey: familiesKey(userId) }),
    ]);
}

export function useUpdateMemberRole(familyId: string) {
  const refresh = useRefreshFamily(familyId);
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: FamilyRole }) =>
      updateMemberRole(familyId, userId, role),
    onSettled: refresh,
  });
}

export function useSetMemberKind(familyId: string) {
  const refresh = useRefreshFamily(familyId);
  return useMutation({
    mutationFn: ({ userId, kind }: { userId: string; kind: MemberKind }) =>
      setMemberKind(familyId, userId, kind),
    onSettled: refresh,
  });
}

export function useRemoveFamilyMember(familyId: string) {
  const refresh = useRefreshFamily(familyId);
  return useMutation({
    mutationFn: (userId: string) => removeFamilyMember(familyId, userId),
    onSettled: refresh,
  });
}

export function useLeaveFamily(familyId: string) {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => leaveFamily(familyId),
    onSuccess: () => {
      client.removeQueries({ queryKey: familyMembersKey(familyId) });
      return client.invalidateQueries({ queryKey: familiesKey(userId) });
    },
  });
}

/**
 * The family is gone for good, so everything the app kept of it is dropped: nothing of
 * it must be shown again, not even for a moment while the list of families is read.
 */
export function useDeleteFamily(familyId: string) {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteFamily(familyId, name),
    onSuccess: () => {
      client.removeQueries({
        predicate: (query) => query.queryKey.includes(familyId),
      });
      return client.invalidateQueries({ queryKey: familiesKey(userId) });
    },
  });
}
