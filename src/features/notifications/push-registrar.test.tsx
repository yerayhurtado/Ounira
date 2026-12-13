import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { onBeforeSignOut } from '@/features/auth/auth-repository';
import {
  getPushPermission,
  getPushToken,
  keepQuietWhileOpen,
  listenToPushes,
} from '@/lib/notifications/device-push';

import { defaultPreferences } from './notification-model';
import { getPreferences, registerPushToken, unregisterPushToken } from './notifications-repository';
import { PushRegistrar } from './push-registrar';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/features/auth/session-provider', () => ({
  useSignedInUser: () => ({ userId: 'me' }),
}));
jest.mock('@/features/auth/auth-repository', () => ({ onBeforeSignOut: jest.fn() }));
jest.mock('@/lib/notifications/device-push', () => ({
  getPushPermission: jest.fn(),
  requestPushPermission: jest.fn(),
  getPushToken: jest.fn(),
  keepQuietWhileOpen: jest.fn(),
  listenToPushes: jest.fn(),
}));
jest.mock('./notifications-repository', () => ({
  getPreferences: jest.fn(),
  registerPushToken: jest.fn(),
  unregisterPushToken: jest.fn(),
}));

const permission = jest.mocked(getPushPermission);
const token = jest.mocked(getPushToken);
const preferences = jest.mocked(getPreferences);
const register = jest.mocked(registerPushToken);
const unregister = jest.mocked(unregisterPushToken);
const beforeSignOut = jest.mocked(onBeforeSignOut);

function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  permission.mockResolvedValue('granted');
  token.mockResolvedValue('ExponentPushToken[abcdefghijkl]');
  preferences.mockResolvedValue(defaultPreferences);
  register.mockResolvedValue(undefined);
  unregister.mockResolvedValue(undefined);
  beforeSignOut.mockReturnValue(() => undefined);
  jest.mocked(keepQuietWhileOpen).mockResolvedValue(undefined);
  jest.mocked(listenToPushes).mockResolvedValue(() => undefined);
});

describe('PushRegistrar', () => {
  it("tells the server this phone is the person's, and arranges to take that back on sign-out", async () => {
    await render(<PushRegistrar />, { wrapper: Providers });

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith('ExponentPushToken[abcdefghijkl]', 'ios'),
    );
    await waitFor(() => expect(beforeSignOut).toHaveBeenCalledTimes(1));

    await beforeSignOut.mock.calls[0]?.[0]();
    expect(unregister).toHaveBeenCalledWith('ExponentPushToken[abcdefghijkl]');
  });

  it('never registers a phone that was not allowed to show notifications', async () => {
    permission.mockResolvedValue('undetermined');

    await render(<PushRegistrar />, { wrapper: Providers });

    await waitFor(() => expect(preferences).toHaveBeenCalled());
    expect(token).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
  });

  it('has the server forget the phone when the person does not want news on it', async () => {
    preferences.mockResolvedValue({ ...defaultPreferences, push: false });

    await render(<PushRegistrar />, { wrapper: Providers });

    await waitFor(() => expect(unregister).toHaveBeenCalledWith('ExponentPushToken[abcdefghijkl]'));
    expect(register).not.toHaveBeenCalled();
  });
});
