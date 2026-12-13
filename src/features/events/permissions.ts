import type { FamilyRole, MemberKind } from '@/features/families/types';

import type { FamilyEvent } from './types';

/** What a person is in a family: what they may change, and whether the family looks after them. */
export type Membership = { role: FamilyRole; kind: MemberKind };

/*
 * These mirror the rules the database enforces (see docs/SECURITY.md). They decide
 * what is shown, not what is allowed.
 */

/**
 * An adult runs the family's days: sees every event, is asked whether they are coming,
 * and is shown what still has nobody in charge. A child or an elder is shown their own
 * events, and is simply in them.
 */
export function isCarer(membership: Membership | undefined): boolean {
  return membership?.kind === 'adult';
}

/** Who is offered "new event": everyone whose role allows changes, except children. */
export function canEditEvents(membership: Membership | undefined): boolean {
  return (
    membership !== undefined &&
    membership.kind !== 'child' &&
    (membership.role === 'owner' || membership.role === 'admin' || membership.role === 'member')
  );
}

/** Who is offered "edit" and "delete" on an event: an elder only on the events they wrote. */
export function canChangeEvent(
  event: FamilyEvent,
  membership: Membership | undefined,
  userId: string,
): boolean {
  return canEditEvents(membership) && (isCarer(membership) || event.createdBy === userId);
}

/** Whether to offer "I'll take it": the event has nobody in charge, and an adult is looking. */
export function canTakeCharge(event: FamilyEvent, membership: Membership | undefined): boolean {
  return (
    isCarer(membership) &&
    canEditEvents(membership) &&
    !event.participants.some((participant) => participant.isResponsible)
  );
}
