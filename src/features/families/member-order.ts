import { familyRoles, type FamilyMember } from './types';

/** Roster order: by responsibility first (owner, admins, members, viewers), then by name. */
export function sortMembers(members: FamilyMember[]): FamilyMember[] {
  return [...members].sort(
    (a, b) =>
      familyRoles.indexOf(a.role) - familyRoles.indexOf(b.role) ||
      a.displayName.localeCompare(b.displayName),
  );
}
