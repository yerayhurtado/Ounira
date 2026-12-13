import type { PostgrestError } from '@supabase/supabase-js';

import { describeProblem } from '@/lib/errors';

import { toDataAppError } from './data-errors';

const failure = (code: string, message: string) =>
  ({ code, message, details: '', hint: '', name: 'PostgrestError' }) as PostgrestError;

describe('toDataAppError', () => {
  it.each([
    ['', 'TypeError: Network request failed', 'network'],
    ['P0001', 'owner_cannot_leave', 'owner_cannot_leave'],
    ['42501', 'permission denied for table events', 'not_authorized'],
    ['PGRST202', 'Could not find the function public.get_family_members', 'out_of_date'],
    ['42703', 'column family_members.kind does not exist', 'out_of_date'],
    ['PGRST205', "Could not find the table 'public.location_shares'", 'out_of_date'],
    ['PGRST002', 'Could not query the database for the schema cache', 'service_unavailable'],
    ['57014', 'canceling statement due to statement timeout', 'service_unavailable'],
    ['53300', 'too many connections', 'service_unavailable'],
    ['23505', 'duplicate key value violates unique constraint', 'unknown'],
  ])('reads %s (%s) as %s', (code, message, expected) => {
    expect(toDataAppError(failure(code, message)).code).toBe(expected);
  });

  it("keeps the failure's code to quote, and its message for development", () => {
    const problem = describeProblem(
      toDataAppError(failure('42703', 'column family_members.kind does not exist')),
    );

    expect(problem).toEqual({
      code: 'out_of_date',
      reference: '42703',
      detail: 'column family_members.kind does not exist',
    });
  });

  it('has no code to quote for a rule of ours or a lost connection', () => {
    expect(describeProblem(toDataAppError(failure('', 'Failed to fetch'))).reference).toBeNull();
    expect(describeProblem(toDataAppError(failure('P0001', 'not_authorized'))).detail).toBeNull();
  });
});
