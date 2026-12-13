import type { FamilyRole } from '@/features/families/types';

import type { FamilyEvent } from './types';

/**
 * Who is offered the controls to create, edit and delete events.
 *
 * Mirrors the rule enforced by `create_event`, `update_event` and `delete_event` in
 * the database (see docs/SECURITY.md). It decides what is shown, not what is allowed.
 */
export function canEditEvents(role: FamilyRole): boolean {
  return role === 'owner' || role === 'admin' || role === 'member';
}

/**
 * Whether to offer "I'll take it" on an event: it has nobody in charge, and the
 * person's role lets them change events. Mirrors `take_event_charge` in the database.
 */
export function canTakeCharge(event: FamilyEvent, role: FamilyRole | undefined): boolean {
  return (
    role !== undefined &&
    canEditEvents(role) &&
    !event.participants.some((participant) => participant.isResponsible)
  );
}
