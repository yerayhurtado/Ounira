import { fireEvent, render, screen } from '@testing-library/react-native';

import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import type { Family, FamilyMember } from '@/features/families/types';
import { useFamilyMembers } from '@/features/families/use-families';
import i18n from '@/lib/i18n';

import { mondayOf, weekIndexOf } from './custody-model';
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
  it('starts a family that has written nothing with a week each, one tap from saved', async () => {
    given(family());
    await render(<CustodyScreen />);

    expect(screen.getByRole('radio', { name: 'A week each' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Nora (you)' })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(save).toHaveBeenCalledWith(
      {
        weeks: 2,
        days: [...Array<string>(7).fill('nora'), ...Array<string>(7).fill('pol')],
        startsOn: mondayOf(today()),
      },
      expect.anything(),
    );
  });

  it('gives this week to the other adult when they are who has the children now', async () => {
    given(family());
    await render(<CustodyScreen />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Pol' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(save.mock.calls[0]?.[0].days[weekIndexOf(today())]).toBe('pol');
    expect(save.mock.calls[0]?.[0].days[(weekIndexOf(today()) + 7) % 14]).toBe('nora');
  });

  it('asks who has each day when the days are the same every week', async () => {
    given(family());
    await render(<CustodyScreen />);

    await fireEvent.press(screen.getByRole('radio', { name: 'The same days every week' }));
    // It starts from what was on screen: every day with Nora.
    await fireEvent.press(screen.getByRole('radio', { name: 'Wednesday: with Pol' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Thursday: with Pol' }));
    // Touching whoever has the day leaves it with nobody.
    await fireEvent.press(screen.getByRole('radio', { name: 'Sunday: with Nora (you)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(save).toHaveBeenCalledWith(
      {
        weeks: 1,
        days: ['nora', 'nora', 'pol', 'pol', 'nora', 'nora', null],
        startsOn: mondayOf(today()),
      },
      expect.anything(),
    );
  });

  it('keeps the week with one adult and takes the weekends in turns', async () => {
    given(family());
    await render(<CustodyScreen />);

    await fireEvent.press(
      screen.getByRole('radio', { name: 'Weekdays with one, weekends in turns' }),
    );
    // Three questions, each with the two adults: the second is this weekend.
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Pol' })[1] as never);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(save.mock.calls[0]?.[0]).toMatchObject({
      weeks: 2,
      days: [...Array<string>(5).fill('nora'), 'pol', 'pol', ...Array<string>(7).fill('nora')],
    });
  });

  it('still lets the days be marked one by one, in a longer cycle', async () => {
    given(family());
    await render(<CustodyScreen />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Another arrangement' }));
    await fireEvent.press(screen.getByRole('radio', { name: '4 weeks' }));
    expect(screen.getByText('In three weeks')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Nobody' }));
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Monday: with Nora (you)' })[0] as never,
    );

    expect(screen.getByRole('button', { name: 'Monday: not written down' })).toBeOnTheScreen();
  });

  it('opens as the way of sharing that was written', async () => {
    given(family(), {
      startsOn: mondayOf(today()),
      weeks: 1,
      days: ['nora', 'nora', 'pol', 'pol', 'nora', 'pol', null],
      updatedBy: 'pol',
      updatedAt: '2026-12-14T10:00:00Z',
    });
    await render(<CustodyScreen />);

    expect(screen.getByRole('radio', { name: 'The same days every week' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Wednesday: with Pol' })).toBeChecked();
    // Nothing has changed yet, so there is nothing to save.
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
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
