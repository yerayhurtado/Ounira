import type { FamilyRole, MemberKind } from '@/features/families/types';

import type { AttendanceAnswer, FamilyEvent } from './types';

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

/**
 * Whether a person saying they are not going leaves the event with nobody in charge:
 * they were in charge of it, and alone in that. The database then asks the other adults.
 */
export function givesEventBack(event: FamilyEvent, userId: string): boolean {
  const inCharge = event.participants.filter((participant) => participant.isResponsible);
  return inCharge.length === 1 && inCharge[0]?.userId === userId;
}

/**
 * What an answer does besides being recorded, as the database decides it. Saying no
 * gives back an event the person was alone in charge of. An adult who says they are
 * going, or may, and was not in charge, takes it: an adult who goes looks after it.
 */
export type AnswerEffect = 'givesBack' | 'takesCharge' | null;

export function answerEffect(
  event: FamilyEvent,
  answer: AttendanceAnswer,
  membership: Membership | undefined,
  userId: string,
): AnswerEffect {
  const mine = event.participants.find((participant) => participant.userId === userId);
  if (mine === undefined) {
    return null;
  }
  if (answer === 'not_going') {
    return givesEventBack(event, userId) ? 'givesBack' : null;
  }
  return !mine.isResponsible && isCarer(membership) && canEditEvents(membership)
    ? 'takesCharge'
    : null;
}

/** Whether to offer "I'll take it": the event has nobody in charge, and an adult is looking. */
export function canTakeCharge(event: FamilyEvent, membership: Membership | undefined): boolean {
  return (
    isCarer(membership) &&
    canEditEvents(membership) &&
    !event.participants.some((participant) => participant.isResponsible)
  );
}
