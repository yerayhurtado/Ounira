import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { AvatarPhoto } from './avatar-photo';
import { getAvatarUrl } from './avatar-repository';

jest.mock('./avatar-repository', () => ({
  avatarUrlLifetimeSeconds: 3600,
  getAvatarUrl: jest.fn(),
}));

const mockGetAvatarUrl = jest.mocked(getAvatarUrl);

function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** The photos drawn right now. They are hidden from screen readers: the name is next to them. */
const photos = () => screen.queryAllByTestId('avatar-photo', { includeHiddenElements: true });

beforeEach(() => mockGetAvatarUrl.mockReset());

describe('AvatarPhoto', () => {
  it('draws nothing, and asks for nothing, for someone without a photo', async () => {
    // No query client here on purpose: without a photo it must not need one.
    await render(<AvatarPhoto path={null} />);

    expect(photos()).toHaveLength(0);
    expect(mockGetAvatarUrl).not.toHaveBeenCalled();
  });

  it('shows the stored photo through a temporary address', async () => {
    mockGetAvatarUrl.mockResolvedValue('https://storage.example/signed/ana.jpg');
    await render(<AvatarPhoto path="ana/photo-0001.jpg" />, { wrapper: Providers });

    await waitFor(() => expect(photos()).toHaveLength(1));
    expect(mockGetAvatarUrl).toHaveBeenCalledWith('ana/photo-0001.jpg');
    expect(photos()[0]?.props.source).toEqual({ uri: 'https://storage.example/signed/ana.jpg' });
  });

  it('shows a photo just chosen at once, before it is stored', async () => {
    await render(<AvatarPhoto path={null} localUri="file:///tmp/new.jpg" />);

    expect(photos()[0]?.props.source).toEqual({ uri: 'file:///tmp/new.jpg' });
  });

  it('steps aside for the initial when the photo cannot be loaded', async () => {
    await render(<AvatarPhoto path={null} localUri="file:///tmp/broken.jpg" />);

    const photo = photos()[0];
    expect(photo).toBeDefined();
    if (photo !== undefined) {
      await fireEvent(photo, 'error');
    }

    expect(photos()).toHaveLength(0);
  });
});
