export const familyRoles = ['owner', 'admin', 'member', 'viewer'] as const;

export type FamilyRole = (typeof familyRoles)[number];

export function isFamilyRole(value: string): value is FamilyRole {
  return familyRoles.some((role) => role === value);
}

/** Role values from the server that the app does not know are treated as the least privileged. */
export function toFamilyRole(value: string): FamilyRole {
  return isFamilyRole(value) ? value : 'viewer';
}

/**
 * The place a person has in a family when it comes to care: an adult looks after
 * others; a child or an elder is looked after. Separate from the role, which says
 * what the person may change.
 */
export const memberKinds = ['adult', 'child', 'elder'] as const;

export type MemberKind = (typeof memberKinds)[number];

/** A kind the app does not know is shown as an adult. What they can see is the database's call. */
export function toMemberKind(value: string): MemberKind {
  return memberKinds.find((kind) => kind === value) ?? 'adult';
}

/**
 * Who a family says it looks after. It can say several, and none. It assumes nothing
 * about who is in the family: it only turns on what is useful to it, and sharing the
 * custody of the children is what turns custody on.
 */
export const careKinds = ['children', 'elders', 'shared_custody'] as const;

export type CareKind = (typeof careKinds)[number];

/** In the order the app shows them, and without anything it does not know. */
export function toCareKinds(values: readonly string[]): CareKind[] {
  return careKinds.filter((kind) => values.includes(kind));
}

/** A family the signed-in person belongs to, with their own role and kind in it. */
export type Family = {
  id: string;
  name: string;
  role: FamilyRole;
  kind: MemberKind;
  caresFor: CareKind[];
};

/** Whether the adults of the family share the custody of its children. */
export const sharesCustody = (family: Pick<Family, 'caresFor'>): boolean =>
  family.caresFor.includes('shared_custody');

export type FamilyMember = {
  userId: string;
  displayName: string;
  role: FamilyRole;
  kind: MemberKind;
  joinedAt: string;
  /** Where the person's photo is stored, if they have one. */
  avatarPath: string | null;
};
