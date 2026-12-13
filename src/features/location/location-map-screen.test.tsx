import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import i18n from '@/lib/i18n';

import { LocationMapScreen } from './location-map-screen';

const mockFamily = { id: 'f1', name: 'Casa Vila', role: 'owner', kind: 'adult' };
const recordedAt = new Date(Date.now() - 2 * 60_000).toISOString();
const member = (userId: string, displayName: string, kind: string) => ({
  userId,
  displayName,
  kind,
  role: kind === 'adult' ? 'owner' : 'member',
  joinedAt: recordedAt,
  avatarUrl: null,
});
const share = (userId: string, latitude: number | null) => ({
  familyId: 'f1',
  userId,
  startedAt: recordedAt,
  pausedAt: null,
  position: latitude === null ? null : { latitude, longitude: 2.17, accuracyMeters: 9, recordedAt },
});

// The photo's address comes from the storage service, which a test never reaches.
jest.mock('@/features/profile/avatar-repository', () => ({
  avatarUrlLifetimeSeconds: 3600,
  getAvatarUrl: jest.fn(),
}));

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  useFocusEffect: () => undefined,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/components/layout/screen', () => ({
  Screen: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/features/families/active-family-provider', () => ({
  useRequiredActiveFamily: () => mockFamily,
}));
jest.mock('@/features/families/use-families', () => ({
  useFamilyMembers: () => ({
    data: [
      member('marta', 'Marta', 'adult'),
      member('leo', 'Leo', 'child'),
      member('rosa', 'Rosa', 'elder'),
      member('pau', 'Pau', 'child'),
    ],
  }),
}));
jest.mock('./use-location', () => ({
  useFamilyShares: () => ({
    data: [share('leo', 41.4), share('rosa', 41.38), share('pau', null)],
  }),
}));
// The map itself is native; here it only says who it was asked to draw.
jest.mock('./family-map', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    FamilyMap: ({ people, selectedId }: { people: { id: string }[]; selectedId?: string }) => (
      <Text testID="map">{`${people.map((person) => person.id).join(',')}|${selectedId}`}</Text>
    ),
  };
});

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  mockFamily.kind = 'adult';
});

describe('LocationMapScreen', () => {
  it('draws the children and elders who have a position, and opens on the one asked for', async () => {
    await render(<LocationMapScreen personId="rosa" />);

    expect(screen.getByTestId('map')).toHaveTextContent('leo,rosa|rosa');
    expect(screen.getByRole('header', { name: 'Rosa' })).toBeOnTheScreen();
    expect(screen.getByText('Older person')).toBeOnTheScreen();
  });

  it('switches to another person from the row of names', async () => {
    await render(<LocationMapScreen personId="rosa" />);

    await fireEvent.press(screen.getByRole('radio', { name: 'Leo' }));

    expect(screen.getByTestId('map')).toHaveTextContent('leo,rosa|leo');
    expect(screen.getByRole('header', { name: 'Leo' })).toBeOnTheScreen();
  });

  it("hands the selected position to the phone's maps app for directions", async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<LocationMapScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Get directions' }));

    expect(open).toHaveBeenCalledWith(expect.stringContaining('41.4,2.17'));
  });

  it('draws nobody for someone who is not an adult of the family', async () => {
    mockFamily.kind = 'child';
    await render(<LocationMapScreen />);

    expect(screen.queryByTestId('map')).toBeNull();
    expect(screen.getByText('There is no location to show on the map yet.')).toBeOnTheScreen();
  });
});
