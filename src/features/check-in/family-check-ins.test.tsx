import { fireEvent, render, screen } from '@testing-library/react-native';

import type { FamilyMember } from '@/features/families/types';
import i18n from '@/lib/i18n';

import type { ElderToday } from './check-in-model';
import { FamilyCheckIns } from './family-check-ins';

// The photo would bring the Supabase client with it.
jest.mock('@/features/profile/avatar-photo', () => ({ AvatarPhoto: () => null }));

const elder = (userId: string, displayName: string): FamilyMember => ({
  userId,
  displayName,
  role: 'member',
  kind: 'elder',
  joinedAt: '2027-01-01T00:00:00.000Z',
  avatarPath: null,
});

const elders: ElderToday[] = [
  { member: elder('rosa', 'Rosa'), state: 'bad', answeredAt: '2027-03-10T09:05:00' },
  { member: elder('pau', 'Pau'), state: 'waiting', answeredAt: null },
  { member: elder('mar', 'Mar'), state: 'off', answeredAt: null },
];

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('FamilyCheckIns', () => {
  it('says how each elder is in words, with when they said it', async () => {
    await render(<FamilyCheckIns elders={elders} onOpen={jest.fn()} />);

    expect(screen.getByRole('button', { name: /^Rosa: Not well · 9:05/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Pau: No answer yet today' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Mar: Not turned on' })).toBeOnTheScreen();
  });

  it('opens the person', async () => {
    const onOpen = jest.fn();
    await render(<FamilyCheckIns elders={elders} onOpen={onOpen} />);

    await fireEvent.press(screen.getByRole('button', { name: /^Rosa/ }));
    expect(onOpen).toHaveBeenCalledWith('rosa');
  });
});
