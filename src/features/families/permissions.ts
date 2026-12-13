import type { FamilyRole } from './types';

/**
 * What each role may do, for deciding which controls to show.
 *
 * These mirror the rules enforced by the database functions in
 * `supabase/migrations/*_families.sql` and are documented in docs/SECURITY.md.
 * They are a convenience, not a safeguard: hiding a button protects nothing, and
 * the database refuses the action regardless of what the app shows.
 */
type Target = { role: FamilyRole; isSelf: boolean };

export function canRenameFamily(role: FamilyRole): boolean {
  return role === 'owner' || role === 'admin';
}

export function canManageInvitations(role: FamilyRole): boolean {
  return role === 'owner' || role === 'admin';
}

/** Roles the actor may hand out in an invitation, most common first. */
export function invitableRoles(role: FamilyRole): FamilyRole[] {
  if (role === 'owner') {
    return ['member', 'viewer', 'admin'];
  }
  return role === 'admin' ? ['member', 'viewer'] : [];
}

/** Whoever may invite at a role may also withdraw an invitation at that role. */
export function canRevokeInvitation(actorRole: FamilyRole, invitedRole: FamilyRole): boolean {
  return invitableRoles(actorRole).includes(invitedRole);
}

/** Roles the actor may give to the target, including the one the target already has. */
export function assignableRoles(actorRole: FamilyRole, target: Target): FamilyRole[] {
  if (target.isSelf || target.role === 'owner') {
    return [];
  }
  if (actorRole === 'owner') {
    return ['admin', 'member', 'viewer'];
  }
  if (actorRole === 'admin' && (target.role === 'member' || target.role === 'viewer')) {
    return ['member', 'viewer'];
  }
  return [];
}

export function canRemoveMember(actorRole: FamilyRole, target: Target): boolean {
  if (target.isSelf || target.role === 'owner') {
    return false;
  }
  return (
    actorRole === 'owner' ||
    (actorRole === 'admin' && (target.role === 'member' || target.role === 'viewer'))
  );
}

/** The owner stays until ownership transfer exists. */
export function canLeaveFamily(role: FamilyRole): boolean {
  return role !== 'owner';
}
