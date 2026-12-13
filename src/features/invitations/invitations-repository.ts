import { toFamilyRole, type FamilyRole } from '@/features/families/types';
import { AppError } from '@/lib/errors';
import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

export type PendingInvitation = {
  id: string;
  role: FamilyRole;
  expiresAt: string;
};

/** The only time the code is available. It is never stored and cannot be fetched again. */
export type CreatedInvitation = {
  code: string;
  expiresAt: string;
};

export type JoinResult = {
  familyId: string;
  /** The person already belonged to that family; the invitation was left unused. */
  alreadyMember: boolean;
};

/** Invitations that can still be used. Only owners and admins receive any rows. */
export async function listPendingInvitations(familyId: string): Promise<PendingInvitation[]> {
  const { data, error } = await supabase
    .from('invitations')
    .select('id, role, expires_at')
    .eq('family_id', familyId)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: true });
  if (error) {
    throw toDataAppError(error);
  }
  return data.map((row) => ({
    id: row.id,
    role: toFamilyRole(row.role),
    expiresAt: row.expires_at,
  }));
}

export async function createInvitation(
  familyId: string,
  role: FamilyRole,
): Promise<CreatedInvitation> {
  const { data, error } = await supabase.rpc('create_invitation', {
    p_family_id: familyId,
    p_role: role,
  });
  if (error) {
    throw toDataAppError(error);
  }
  const created = data[0];
  if (created === undefined) {
    throw new AppError('unknown');
  }
  return { code: created.code, expiresAt: created.expires_at };
}

export async function revokeInvitation(invitationId: string): Promise<void> {
  const { error } = await supabase.rpc('revoke_invitation', { p_invitation_id: invitationId });
  if (error) {
    throw toDataAppError(error);
  }
}

/**
 * Uses a code to join a family. The server answers a wrong, expired, used or revoked
 * code identically, so there is a single "not valid" outcome to explain.
 */
export async function acceptInvitation(code: string): Promise<JoinResult> {
  const { data, error } = await supabase.rpc('accept_invitation', { p_code: code });
  if (error) {
    throw toDataAppError(error);
  }
  const result = data[0];
  if (result?.status === 'rate_limited') {
    throw new AppError('rate_limited');
  }
  if (result === undefined || result.family_id === null) {
    throw new AppError('invitation_invalid');
  }
  if (result.status !== 'joined' && result.status !== 'already_member') {
    throw new AppError('invitation_invalid');
  }
  return { familyId: result.family_id, alreadyMember: result.status === 'already_member' };
}
