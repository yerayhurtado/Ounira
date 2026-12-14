import type { Family } from '@/features/families/types';

/*
 * These mirror the rules the database enforces (see docs/SECURITY.md). They decide
 * what is shown, not what is allowed.
 */

/** Custody is between the adults of a family that shares it. */
export function canSeeCustody(family: Pick<Family, 'kind' | 'caresFor'>): boolean {
  return family.kind === 'adult' && family.caresFor.includes('shared_custody');
}

/** Any adult whose role writes may change it: it is the arrangement of all of them. */
export function canWriteCustody(family: Pick<Family, 'kind' | 'role' | 'caresFor'>): boolean {
  return canSeeCustody(family) && family.role !== 'viewer';
}
