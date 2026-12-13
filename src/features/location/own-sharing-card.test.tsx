import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { FeedbackProvider } from '@/components/ui';
import i18n from '@/lib/i18n';
import {
  requestBackgroundPermission,
  requestLocationPermission,
} from '@/lib/location/device-location';

import type { LocationShare } from './location-model';
import { pauseShare, startShare } from './location-repository';
import { OwnSharingCard, type DevicePermissions } from './own-sharing-card';

// Only the calls under test; the real modules would bring the Supabase client and the device with them.
jest.mock('./location-repository', () => ({
  startShare: jest.fn(),
  pauseShare: jest.fn(),
  listFamilyShares: jest.fn(),
  listOwnShares: jest.fn(),
}));
jest.mock('@/lib/location/device-location', () => ({
  requestLocationPermission: jest.fn(),
  requestBackgroundPermission: jest.fn(),
  openDeviceSettings: jest.fn(),
}));
jest.mock('@/features/auth/session-provider', () => ({
  useSignedInUser: () => ({ userId: 'me' }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const start = jest.mocked(startShare);
const pause = jest.mocked(pauseShare);
const requestWhileOpen = jest.mocked(requestLocationPermission);
const requestAlways = jest.mocked(requestBackgroundPermission);

const now = new Date('2027-03-10T12:00:00.000Z');

const running: LocationShare = {
  familyId: 'f1',
  userId: 'me',
  startedAt: '2027-03-01T10:00:00.000Z',
  pausedAt: null,
  position: null,
};

const granted: DevicePermissions = { whileOpen: 'granted', always: 'granted' };
const notAsked: DevicePermissions = { whileOpen: 'undetermined', always: 'undetermined' };

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  start.mockReset().mockResolvedValue(undefined);
  pause.mockReset().mockResolvedValue(undefined);
  requestWhileOpen.mockReset();
  requestAlways.mockReset().mockResolvedValue('granted');
});

async function show(
  kind: 'child' | 'elder',
  share: LocationShare | undefined,
  permissions: DevicePermissions,
) {
  const onPermissionsChange = jest.fn();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  await render(
    <QueryClientProvider client={client}>
      <FeedbackProvider>
        <OwnSharingCard
          familyId="f1"
          familyName="Casa Vila"
          kind={kind}
          share={share}
          permissions={permissions}
          onPermissionsChange={onPermissionsChange}
          now={now}
        />
      </FeedbackProvider>
    </QueryClientProvider>,
  );
  return onPermissionsChange;
}

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe('OwnSharingCard', () => {
  it('says who will see the location before anything is shared', async () => {
    await show('child', undefined, notAsked);

    expect(
      screen.getByText(
        'The adults in Casa Vila will always see where you are, also when Ounira is closed.',
      ),
    ).toBeOnTheScreen();
    expect(start).not.toHaveBeenCalled();
  });

  it('tells an elder up front that they can pause', async () => {
    await show('elder', undefined, notAsked);

    expect(screen.getByText(/You can pause it whenever you want/)).toBeOnTheScreen();
  });

  it('turns sharing on once the phone allows it, asking for both permissions', async () => {
    requestWhileOpen.mockResolvedValue('granted');
    const onPermissionsChange = await show('child', undefined, notAsked);

    await fireEvent.press(screen.getByRole('button', { name: 'Turn on location' }));
    await settle();

    expect(requestAlways).toHaveBeenCalledTimes(1);
    expect(onPermissionsChange).toHaveBeenCalledWith({ whileOpen: 'granted', always: 'granted' });
    expect(start).toHaveBeenCalledWith('f1');
  });

  it('shares nothing when the permission is refused', async () => {
    requestWhileOpen.mockResolvedValue('denied');
    const onPermissionsChange = await show('child', undefined, notAsked);

    await fireEvent.press(screen.getByRole('button', { name: 'Turn on location' }));
    await settle();

    expect(start).not.toHaveBeenCalled();
    expect(requestAlways).not.toHaveBeenCalled();
    expect(onPermissionsChange).toHaveBeenCalledWith({
      whileOpen: 'denied',
      always: 'undetermined',
    });
  });

  it('gives a child no way to pause, and says who decides', async () => {
    await show('child', running, granted);

    expect(screen.getByText('Your family can see where you are')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeOnTheScreen();
    expect(
      screen.getByText('The adults in your family decide when it is turned off.'),
    ).toBeOnTheScreen();
  });

  it('lets an elder pause', async () => {
    await show('elder', running, granted);

    await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
    await settle();

    expect(pause).toHaveBeenCalledWith('f1');
  });

  it('shows a paused share and the way to share again', async () => {
    requestWhileOpen.mockResolvedValue('granted');
    await show('elder', { ...running, pausedAt: '2027-03-10T11:00:00.000Z' }, granted);

    expect(screen.getByText('Your location is paused')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Share again' }));
    await settle();

    expect(start).toHaveBeenCalledWith('f1');
  });

  it('says so when this phone is not sending the location', async () => {
    await show('child', running, { whileOpen: 'denied', always: 'denied' });

    expect(screen.getByText(/This phone is not sending your location/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Give permission' })).toBeOnTheScreen();
  });

  it('warns when it only works with the app open', async () => {
    await show('child', running, { whileOpen: 'granted', always: 'denied' });

    expect(screen.getByText(/only sent while Ounira is open/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Open settings' })).toBeOnTheScreen();
  });
});
