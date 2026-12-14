import { render, screen } from '@testing-library/react-native';

import { FeedbackProvider } from '@/components/ui';
import type { DailyCheckIn } from '@/features/check-in/check-in-model';
import { useFamilyCheckIns } from '@/features/check-in/use-check-in';
import type { FamilyEvent } from '@/features/events/types';
import { useEventsWindow } from '@/features/events/use-events';
import type { LocationShare } from '@/features/location/location-model';
import { useFamilyShares } from '@/features/location/use-location';
import type { Intake, Medication } from '@/features/medication/medication-model';
import { useIntakes, useMedications } from '@/features/medication/use-medication';
import i18n from '@/lib/i18n';

import { MemberCare, eventsOf } from './member-care';
import type { Family, FamilyMember } from './types';

const now = new Date(2027, 2, 10, 10, 0);
const at = (hours: number, minutes = 0) => new Date(2027, 2, 10, hours, minutes).toISOString();

// What each part reads is given here; the real hooks would bring the Supabase client.
jest.mock('@/features/check-in/use-check-in', () => ({ useFamilyCheckIns: jest.fn() }));
jest.mock('@/features/events/use-events', () => ({ useEventsWindow: jest.fn() }));
jest.mock('@/features/location/use-location', () => ({ useFamilyShares: jest.fn() }));
jest.mock('@/features/location/use-now', () => ({
  useNow: () => new Date(2027, 2, 10, 10, 0),
}));
jest.mock('@/features/medication/use-medication', () => {
  const idle = () => ({ mutate: jest.fn(), isPending: false, isError: false, error: null });
  return {
    useMedications: jest.fn(),
    useIntakes: jest.fn(),
    useAnswerIntake: idle,
    useSetMedicationStock: idle,
  };
});
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
// The photo comes from storage; the initial is enough here.
jest.mock('@/features/profile/avatar-photo', () => ({ AvatarPhoto: () => null }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const loaded = <T,>(data: T) => ({ data, isError: false, error: null }) as never;

const family: Family = {
  id: 'family',
  name: 'Casa Vila',
  role: 'owner',
  kind: 'adult',
  caresFor: [],
};

const member = (userId: string, kind: FamilyMember['kind']): FamilyMember => ({
  userId,
  displayName: userId,
  role: 'member',
  kind,
  joinedAt: '2027-01-01T00:00:00.000Z',
  avatarPath: null,
});

const medicine = (id: string, userId: string, extra: Partial<Medication> = {}): Medication => ({
  id,
  familyId: 'family',
  userId,
  name: id,
  dose: '1 pill',
  times: ['09:00', '21:00'],
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  timezone: 'UTC',
  endsOn: null,
  outOfStockAt: null,
  ...extra,
});

const intake = (id: string, userId: string, dueAt: string, status: Intake['status']): Intake => ({
  id,
  familyId: 'family',
  userId,
  dueAt,
  items: [
    { id: 'Omeprazole', name: 'Omeprazole', dose: '1 capsule' },
    { id: 'Sintrom', name: 'Sintrom', dose: '1 pill' },
  ],
  status,
});

const event = (id: string, endsAt: string, userIds: string[]): FamilyEvent => ({
  id,
  familyId: 'family',
  createdBy: null,
  title: id,
  description: null,
  startsAt: endsAt,
  endsAt,
  allDay: false,
  locationLabel: null,
  seriesId: null,
  participants: userIds.map((userId) => ({ userId, status: 'going', isResponsible: false })),
});

type Given = {
  checkIns?: DailyCheckIn[];
  medications?: Medication[];
  intakes?: Intake[];
  shares?: LocationShare[];
  events?: FamilyEvent[];
};

async function show(person: FamilyMember, given: Given = {}, viewer: Family = family) {
  jest.mocked(useFamilyCheckIns).mockReturnValue(loaded(given.checkIns ?? []));
  jest.mocked(useMedications).mockReturnValue(loaded(given.medications ?? []));
  jest.mocked(useIntakes).mockReturnValue(loaded(given.intakes ?? []));
  jest.mocked(useFamilyShares).mockReturnValue(loaded(given.shares ?? []));
  jest.mocked(useEventsWindow).mockReturnValue(loaded(given.events ?? []));
  await render(
    <FeedbackProvider>
      <MemberCare family={viewer} member={person} />
    </FeedbackProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('eventsOf', () => {
  it('keeps the events a person is in that have not ended, soonest first', () => {
    const events = [
      event('later', at(18), ['rosa']),
      event('over', at(9), ['rosa']),
      event('soon', at(12), ['rosa', 'leo']),
      event('other', at(12), ['leo']),
    ];
    expect(eventsOf(events, 'rosa', now).map((item) => item.id)).toEqual(['soon', 'later']);
  });
});

describe('MemberCare', () => {
  it('shows how an elder said they are, and what they took and have left today', async () => {
    await show(member('Rosa', 'elder'), {
      checkIns: [
        {
          familyId: 'family',
          userId: 'Rosa',
          timezone: 'UTC',
          answer: { mood: 'okay', day: '2027-03-10', answeredAt: at(8, 30) },
        },
      ],
      medications: [medicine('Sintrom', 'Rosa'), medicine('Omeprazole', 'Rosa')],
      intakes: [intake('morning', 'Rosa', at(9), 'taken'), intake('night', 'Rosa', at(21), null)],
    });

    expect(screen.getByRole('header', { name: 'How are they today?' })).toBeOnTheScreen();
    expect(screen.getByText(/^So-so · /)).toBeOnTheScreen();
    expect(screen.getByText('Taken')).toBeOnTheScreen();
    expect(screen.getByText('To come')).toBeOnTheScreen();
    expect(screen.getAllByText('Omeprazole, Sintrom')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Edit Sintrom' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add medicine' })).toBeOnTheScreen();
    // An elder answers for themselves: the adult is not asked.
    expect(screen.queryByRole('button', { name: 'It has been taken' })).toBeNull();
  });

  it('says so when an elder has not turned the check-in on, or has no medicines', async () => {
    await show(member('Rosa', 'elder'));

    expect(screen.getByText('Not turned on')).toBeOnTheScreen();
    expect(screen.getByText('No medicines written down.')).toBeOnTheScreen();
    expect(screen.getByText('Has not turned location on on their phone yet.')).toBeOnTheScreen();
    expect(screen.getByText('Nothing in the next 7 days.')).toBeOnTheScreen();
  });

  it("asks the adult about a child's dose that is due, and shows what has run out", async () => {
    await show(member('Leo', 'child'), {
      medications: [medicine('Syrup', 'Leo', { outOfStockAt: at(8) })],
      intakes: [intake('morning', 'Leo', at(9, 45), null)],
    });

    expect(screen.queryByRole('header', { name: 'How are they today?' })).toBeNull();
    expect(screen.getByRole('header', { name: "Leo's medication" })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'To buy' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'There is Syrup again' })).toBeOnTheScreen();
  });

  it('lets an adult who only reads see it without changing anything', async () => {
    await show(
      member('Leo', 'child'),
      {
        medications: [medicine('Syrup', 'Leo')],
        intakes: [intake('morning', 'Leo', at(9, 45), null)],
      },
      { ...family, role: 'viewer' },
    );

    expect(screen.getByText('Due now')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: "Leo's medication" })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add medicine' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit Syrup' })).toBeNull();
  });

  it('shows an adult only the events they are in', async () => {
    await show(member('Pol', 'adult'), { events: [event('Dentist', at(17), ['Pol'])] });

    expect(screen.getByRole('button', { name: 'Dentist' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Medication' })).toBeNull();
    expect(screen.queryByRole('header', { name: 'Location' })).toBeNull();
  });
});
