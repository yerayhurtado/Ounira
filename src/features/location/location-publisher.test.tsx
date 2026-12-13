import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react-native';

import {
  getLocationPermission,
  startBackgroundLocation,
  stopBackgroundLocation,
  watchDevicePosition,
  type DevicePosition,
} from '@/lib/location/device-location';

import type { LocationShare } from './location-model';
import { LocationPublisher } from './location-publisher';
import { listOwnShares, publishPosition } from './location-repository';

jest.mock('./location-repository', () => ({
  listOwnShares: jest.fn(),
  publishPosition: jest.fn(),
}));
jest.mock('@/lib/location/device-location', () => ({
  getLocationPermission: jest.fn(),
  watchDevicePosition: jest.fn(),
  startBackgroundLocation: jest.fn(),
  stopBackgroundLocation: jest.fn(),
  defineBackgroundLocationTask: jest.fn(),
}));
jest.mock('@/features/auth/session-provider', () => ({
  useSignedInUser: () => ({ userId: 'me' }),
}));

const ownShares = jest.mocked(listOwnShares);
const publish = jest.mocked(publishPosition);
const permission = jest.mocked(getLocationPermission);
const watch = jest.mocked(watchDevicePosition);
const startBackground = jest.mocked(startBackgroundLocation);
const stopBackground = jest.mocked(stopBackgroundLocation);

const share = (paused = false): LocationShare => ({
  familyId: 'f1',
  userId: 'me',
  startedAt: '2027-03-01T10:00:00.000Z',
  pausedAt: paused ? '2027-03-10T11:00:00.000Z' : null,
  position: null,
});

const here: DevicePosition = { latitude: 41.3874, longitude: 2.1686, accuracyMeters: 10 };

let stopWatching: jest.Mock;

beforeEach(() => {
  stopWatching = jest.fn();
  ownShares.mockReset();
  publish.mockReset().mockResolvedValue(1);
  permission.mockReset().mockResolvedValue('granted');
  watch.mockReset().mockResolvedValue(stopWatching);
  startBackground.mockReset().mockResolvedValue(false);
  stopBackground.mockReset().mockResolvedValue(undefined);
});

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

async function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const view = await render(
    <QueryClientProvider client={client}>
      <LocationPublisher />
    </QueryClientProvider>,
  );
  await settle();
  await settle();
  return view;
}

describe('LocationPublisher', () => {
  it('never reads the device for someone who does not share, and makes sure nothing is left running', async () => {
    ownShares.mockResolvedValue([]);
    await mount();

    expect(permission).not.toHaveBeenCalled();
    expect(watch).not.toHaveBeenCalled();
    expect(startBackground).not.toHaveBeenCalled();
    expect(stopBackground).toHaveBeenCalled();
  });

  it('stops reading the device while the share is paused', async () => {
    ownShares.mockResolvedValue([share(true)]);
    await mount();

    expect(watch).not.toHaveBeenCalled();
    expect(startBackground).not.toHaveBeenCalled();
    expect(stopBackground).toHaveBeenCalled();
  });

  it('leaves things as they are while it cannot know whether the person shares', async () => {
    ownShares.mockRejectedValue(new Error('offline'));
    await mount();

    expect(stopBackground).not.toHaveBeenCalled();
    expect(startBackground).not.toHaveBeenCalled();
  });

  it('does not read the device without permission, and never asks for it', async () => {
    ownShares.mockResolvedValue([share()]);
    permission.mockResolvedValue('denied');
    await mount();

    expect(startBackground).not.toHaveBeenCalled();
    expect(watch).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it('hands the work to the background when the phone allows it', async () => {
    ownShares.mockResolvedValue([share()]);
    startBackground.mockResolvedValue(true);
    await mount();

    expect(startBackground).toHaveBeenCalledTimes(1);
    expect(watch).not.toHaveBeenCalled();
  });

  it('falls back to sending while the app is open, and stops when it goes away', async () => {
    ownShares.mockResolvedValue([share()]);
    const view = await mount();

    expect(watch).toHaveBeenCalledTimes(1);
    const report = watch.mock.calls[0]?.[0];
    await act(async () => {
      report?.(here);
    });
    await settle();

    expect(publish).toHaveBeenCalledWith(here);

    await view.unmount();

    expect(stopWatching).toHaveBeenCalledTimes(1);
    expect(stopBackground).toHaveBeenCalled();
  });

  it('does not send more often than it should, however often the device reports', async () => {
    ownShares.mockResolvedValue([share()]);
    await mount();

    const report = watch.mock.calls[0]?.[0];
    await act(async () => {
      report?.(here);
      report?.(here);
      report?.(here);
    });
    await settle();

    expect(publish).toHaveBeenCalledTimes(1);
  });
});
