import { isSignedIn } from '@/features/auth/auth-repository';
import {
  defineBackgroundLocationTask,
  stopBackgroundLocation,
  type DevicePosition,
} from '@/lib/location/device-location';

import { locationTaskName } from './location-model';
import { publishPosition } from './location-repository';

jest.mock('@/features/auth/auth-repository', () => ({ isSignedIn: jest.fn() }));
jest.mock('./location-repository', () => ({ publishPosition: jest.fn() }));
jest.mock('@/lib/location/device-location', () => ({
  defineBackgroundLocationTask: jest.fn(),
  stopBackgroundLocation: jest.fn(),
}));

const signedIn = jest.mocked(isSignedIn);
const publish = jest.mocked(publishPosition);
const stop = jest.mocked(stopBackgroundLocation);

const here: DevicePosition = { latitude: 41.39, longitude: 2.17, accuracyMeters: 12 };

/** What the app declared it does with a position delivered in the background. */
let deliver: (position: DevicePosition) => Promise<void>;

beforeAll(() => {
  // Loading the file is what declares the task, as it happens when the app starts.
  jest.requireActual('./background-task');
  const declared = jest.mocked(defineBackgroundLocationTask).mock.calls[0];
  if (declared === undefined) {
    throw new Error('the background task was not declared when its file loaded');
  }
  expect(declared[0]).toBe(locationTaskName);
  deliver = declared[1];
});

beforeEach(() => {
  signedIn.mockReset().mockResolvedValue(true);
  publish.mockReset().mockResolvedValue(1);
  stop.mockReset().mockResolvedValue(undefined);
});

describe('the background location task', () => {
  it('sends the position and goes on while a share takes it', async () => {
    await deliver(here);

    expect(publish).toHaveBeenCalledWith(here);
    expect(stop).not.toHaveBeenCalled();
  });

  it('stops reading the location when no share takes the position', async () => {
    publish.mockResolvedValue(0);

    await deliver(here);

    expect(stop).toHaveBeenCalledWith(locationTaskName);
  });

  it('stops at once, and sends nothing, when nobody is signed in', async () => {
    signedIn.mockResolvedValue(false);

    await deliver(here);

    expect(publish).not.toHaveBeenCalled();
    expect(stop).toHaveBeenCalledWith(locationTaskName);
  });

  it('goes on when it cannot tell whether someone is signed in', async () => {
    signedIn.mockResolvedValue(null);

    await deliver(here);

    expect(publish).toHaveBeenCalledWith(here);
    expect(stop).not.toHaveBeenCalled();
  });

  it('keeps going when a position cannot be sent: the next one tries again', async () => {
    publish.mockRejectedValue(new Error('no connection'));

    await expect(deliver(here)).resolves.toBeUndefined();

    expect(stop).not.toHaveBeenCalled();
  });
});
