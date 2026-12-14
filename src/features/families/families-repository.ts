import { AppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

import { sortMembers } from './member-order';
import {
  toFamilyRole,
  toMemberKind,
  type Family,
  toCareKinds,
  type CareKind,
  type FamilyMember,
  type FamilyRole,
  type MemberKind,
} from './types';

export async function listMyFamilies(userId: string): Promise<Family[]> {
  const { data, error } = await supabase
    .from('family_members')
    .select('role, kind, families (id, name, cares_for)')
    .eq('user_id', userId);
  if (error) {
    throw toDataAppError(error);
  }
  return data
    .map((row) => ({
      id: row.families.id,
      name: row.families.name,
      role: toFamilyRole(row.role),
      kind: toMemberKind(row.kind),
      caresFor: toCareKinds(row.families.cares_for),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Creates the family and makes the caller its owner, atomically, on the server. */
export async function createFamily(family: {
  name: string;
  caresFor: readonly CareKind[];
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_family', {
    p_name: family.name.trim(),
    p_cares_for: [...family.caresFor],
  });
  if (error) {
    throw toDataAppError(error);
  }
  return data;
}

/** Says again who the family looks after. Whoever may rename the family may. */
export async function setFamilyCare(
  familyId: string,
  caresFor: readonly CareKind[],
): Promise<void> {
  const { data, error } = await supabase
    .from('families')
    .update({ cares_for: toCareKinds(caresFor) })
    .eq('id', familyId)
    .select('id');
  if (error) {
    throw toDataAppError(error);
  }
  // Row Level Security filters out a forbidden update instead of raising an error.
  if (data.length === 0) {
    throw new AppError('not_authorized');
  }
}

export async function renameFamily(familyId: string, name: string): Promise<void> {
  const { data, error } = await supabase
    .from('families')
    .update({ name: name.trim() })
    .eq('id', familyId)
    .select('id');
  if (error) {
    throw toDataAppError(error);
  }
  // Row Level Security filters out a forbidden update instead of raising an error.
  if (data.length === 0) {
    throw new AppError('not_authorized');
  }
}

export async function getFamilyMembers(familyId: string): Promise<FamilyMember[]> {
  const { data, error } = await supabase.rpc('get_family_members', { p_family_id: familyId });
  if (error) {
    throw toDataAppError(error);
  }
  return sortMembers(
    data.map((row) => ({
      userId: row.user_id,
      displayName: row.display_name,
      role: toFamilyRole(row.role),
      kind: toMemberKind(row.kind),
      joinedAt: row.joined_at,
      avatarPath: row.avatar_path,
    })),
  );
}

export async function updateMemberRole(
  familyId: string,
  userId: string,
  role: FamilyRole,
): Promise<void> {
  const { error } = await supabase.rpc('update_member_role', {
    p_family_id: familyId,
    p_user_id: userId,
    p_role: role,
  });
  if (error) {
    throw toDataAppError(error);
  }
}

/** Says whether the family looks after this person, and as a child or as an elder. */
export async function setMemberKind(
  familyId: string,
  userId: string,
  kind: MemberKind,
): Promise<void> {
  const { error } = await supabase.rpc('set_member_kind', {
    p_family_id: familyId,
    p_user_id: userId,
    p_kind: kind,
  });
  if (error) {
    throw toDataAppError(error);
  }
}

export async function removeFamilyMember(familyId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_family_member', {
    p_family_id: familyId,
    p_user_id: userId,
  });
  if (error) {
    throw toDataAppError(error);
  }
}

export async function leaveFamily(familyId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_family', { p_family_id: familyId });
  if (error) {
    throw toDataAppError(error);
  }
}

/**
 * Deletes the family and everything it holds, for everyone in it. Only its owner may,
 * and only by writing its name: the database checks both.
 */
export async function deleteFamily(familyId: string, name: string): Promise<void> {
  const { error } = await supabase.rpc('delete_family', { p_family_id: familyId, p_name: name });
  if (error) {
    throw toDataAppError(error);
  }
}
