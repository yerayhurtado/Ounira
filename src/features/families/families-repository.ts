import { AppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

import { sortMembers } from './member-order';
import { isFamilyRole, type Family, type FamilyMember, type FamilyRole } from './types';

/** Unknown role values from the server are treated as the least privileged one. */
function toRole(value: string): FamilyRole {
  return isFamilyRole(value) ? value : 'viewer';
}

export async function listMyFamilies(userId: string): Promise<Family[]> {
  const { data, error } = await supabase
    .from('family_members')
    .select('role, families (id, name)')
    .eq('user_id', userId);
  if (error) {
    throw toDataAppError(error);
  }
  return data
    .map((row) => ({ id: row.families.id, name: row.families.name, role: toRole(row.role) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Creates the family and makes the caller its owner, atomically, on the server. */
export async function createFamily(name: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_family', { p_name: name.trim() });
  if (error) {
    throw toDataAppError(error);
  }
  return data;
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
      role: toRole(row.role),
      joinedAt: row.joined_at,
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
