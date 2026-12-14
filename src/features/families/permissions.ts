import type { FamilyRole, MemberKind } from './types';

/**
 * What each role may do, for deciding which controls to show.
 *
 * These mirror the rules enforced by the database functions in
 * `supabase/migrations/*_families.sql` and are documented in docs/SECURITY.md.
 * They are a convenience, not a safeguard: hiding a button protects nothing, and
 * the database refuses the action regardless of what the app shows.
 */
type Target = { role: FamilyRole; isSelf: boolean; kind?: MemberKind };

export function canRenameFamily(role: FamilyRole): boolean {
  return role === 'owner' || role === 'admin';
}

/** The owner alone ends a family: it takes everything it holds with it, for everyone. */
export function canDeleteFamily(role: FamilyRole): boolean {
  return role === 'owner';
}

/** Whether what was typed is the family's name, as the database will compare it. */
export function confirmsFamilyName(typed: string, name: string): boolean {
  return typed.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase();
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

/**
 * Roles the actor may give to the target, including the one the target already has.
 * Someone the family looks after (a child or an elder) cannot be made an admin.
 */
export function assignableRoles(actorRole: FamilyRole, target: Target): FamilyRole[] {
  if (target.isSelf || target.role === 'owner') {
    return [];
  }
  if (actorRole === 'owner') {
    return target.kind === undefined || target.kind === 'adult'
      ? ['admin', 'member', 'viewer']
      : ['member', 'viewer'];
  }
  if (actorRole === 'admin' && (target.role === 'member' || target.role === 'viewer')) {
    return ['member', 'viewer'];
  }
  return [];
}

/**
 * Kinds the actor may give to the target, including the one the target already has.
 * The reach is the same as over roles, and whoever administers the family is always
 * an adult, so only members and viewers can be marked as looked after.
 */
export function assignableKinds(actorRole: FamilyRole, target: Target): MemberKind[] {
  if (target.isSelf || (target.role !== 'member' && target.role !== 'viewer')) {
    return [];
  }
  return actorRole === 'owner' || actorRole === 'admin' ? ['adult', 'child', 'elder'] : [];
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
export function canLeaveFamily(role: FamilyRole, kind: MemberKind = 'adult'): boolean {
  // A child leaving would end the sharing of their location: an adult takes them out.
  return role !== 'owner' && kind !== 'child';
}
