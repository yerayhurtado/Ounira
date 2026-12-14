import { fireEvent, render, screen } from '@testing-library/react-native';

import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import type { Family, FamilyMember } from '@/features/families/types';
import { useFamilyMembers } from '@/features/families/use-families';
import i18n from '@/lib/i18n';

import { mondayOf } from './custody-model';
import { CustodyScreen } from './custody-screen';
import { useCustody, useSaveCustody } from './use-custody';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/features/auth/session-provider', () => ({
  useSignedInUser: () => ({ userId: 'nora' }),
}));
jest.mock('@/features/families/active-family-provider', () => ({
  useRequiredActiveFamily: jest.fn(),
}));
jest.mock('@/features/families/use-families', () => ({ useFamilyMembers: jest.fn() }));
jest.mock('./use-custody', () => ({ useCustody: jest.fn(), useSaveCustody: jest.fn() }));
jest.mock('@/components/ui', () => ({
  ...jest.requireActual('@/components/ui'),
  useFeedback: () => ({ notify: jest.fn(), celebrate: jest.fn() }),
}));

const member = (userId: string, kind: FamilyMember['kind']): FamilyMember => ({
  userId,
  displayName: userId.charAt(0).toUpperCase() + userId.slice(1),
  role: 'member',
  kind,
  joinedAt: '2027-01-01T00:00:00Z',
  avatarPath: null,
});

const family = (overrides: Partial<Family> = {}): Family => ({
  id: 'family',
  name: 'Casa Serra',
  role: 'owner',
  kind: 'adult',
  caresFor: ['children', 'shared_custody'],
  ...overrides,
});

const loaded = <T,>(data: T) => ({ data, isSuccess: true, isError: false, error: null }) as never;
const save = jest.fn();

function given(membership: Family, schedule: Parameters<typeof loaded>[0] = null) {
  jest.mocked(useRequiredActiveFamily).mockReturnValue(membership);
  jest
    .mocked(useFamilyMembers)
    .mockReturnValue(
      loaded([member('nora', 'adult'), member('pol', 'adult'), member('biel', 'child')]),
    );
  jest.mocked(useCustody).mockReturnValue(loaded(schedule));
  jest
    .mocked(useSaveCustody)
    .mockReturnValue({ mutate: save, isPending: false, isError: false, error: null } as never);
}

const today = () => {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
};

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => jest.clearAllMocks());

describe('CustodyScreen', () => {
  it('writes down who has the children on the days touched', async () => {
    given(family());
    await render(<CustodyScreen />);

    // Nora, who is looking, starts chosen: the days touched are hers.
    await fireEvent.press(screen.getByRole('button', { name: 'Monday: not written down' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Pol' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tuesday: not written down' }));
    expect(screen.getByRole('button', { name: 'Monday: with Nora (you)' })).toBeOnTheScreen();
    expect(screen.getByText('Pol: Tue')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(save).toHaveBeenCalledWith(
      {
        weeks: 1,
        days: ['nora', 'pol', null, null, null, null, null],
        startsOn: mondayOf(today()),
      },
      expect.anything(),
    );
  });

  it('repeats the week when the cycle grows to two', async () => {
    given(family());
    await render(<CustodyScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Monday: not written down' }));
    await fireEvent.press(screen.getByRole('radio', { name: '2 weeks' }));

    expect(screen.getByText('Next week')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Monday: with Nora (you)' })).toHaveLength(2);
  });

  it('says who changed it last, and lets an adult who only reads see it', async () => {
    given(family({ role: 'viewer' }), {
      startsOn: mondayOf(today()),
      weeks: 1,
      days: ['nora', 'nora', 'pol', 'pol', 'nora', 'pol', null],
      updatedBy: 'pol',
      updatedAt: '2026-12-14T10:00:00Z',
    });
    await render(<CustodyScreen />);

    expect(screen.getByText(/^Last changed by Pol, on /)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Wednesday: with Pol' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('is not shown to a child, nor in a family that does not share custody', async () => {
    given(family({ kind: 'child' }));
    const child = await render(<CustodyScreen />);
    expect(screen.getByText('Custody is seen by the adults of the family.')).toBeOnTheScreen();
    expect(jest.mocked(useCustody)).toHaveBeenCalledWith('family', false);
    await child.unmount();

    given(family({ caresFor: ['children'] }));
    await render(<CustodyScreen />);
    expect(screen.getByText(/has not said it shares custody/)).toBeOnTheScreen();
  });
});
