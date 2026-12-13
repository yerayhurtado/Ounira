import { sortMembers } from './member-order';
import type { FamilyMember, FamilyRole } from './types';

const member = (displayName: string, role: FamilyRole): FamilyMember => ({
  userId: displayName,
  displayName,
  role,
  kind: 'adult',
  avatarPath: null,
  joinedAt: '2026-01-01T00:00:00Z',
});

describe('sortMembers', () => {
  it('orders by role, then by name, without changing the input', () => {
    const input = [
      member('Zoe', 'viewer'),
      member('Marc', 'member'),
      member('Aina', 'member'),
      member('Pau', 'admin'),
      member('Rosa', 'owner'),
    ];
    expect(sortMembers(input).map((m) => m.displayName)).toEqual([
      'Rosa',
      'Pau',
      'Aina',
      'Marc',
      'Zoe',
    ]);
    expect(input[0]?.displayName).toBe('Zoe');
  });
});
