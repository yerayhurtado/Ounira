import type { FamilyRole } from '@/features/families/types';

/**
 * Who is offered the controls to create, edit and delete events.
 *
 * Mirrors the rule enforced by `create_event`, `update_event` and `delete_event` in
 * the database (see docs/SECURITY.md). It decides what is shown, not what is allowed.
 */
export function canEditEvents(role: FamilyRole): boolean {
  return role === 'owner' || role === 'admin' || role === 'member';
}
