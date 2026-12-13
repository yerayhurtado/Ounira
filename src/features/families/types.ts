export const familyRoles = ['owner', 'admin', 'member', 'viewer'] as const;

export type FamilyRole = (typeof familyRoles)[number];

export function isFamilyRole(value: string): value is FamilyRole {
  return familyRoles.some((role) => role === value);
}

/** A family the signed-in person belongs to, with their own role in it. */
export type Family = {
  id: string;
  name: string;
  role: FamilyRole;
};

export type FamilyMember = {
  userId: string;
  displayName: string;
  role: FamilyRole;
  joinedAt: string;
};
