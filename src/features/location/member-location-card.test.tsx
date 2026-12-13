import { fireEvent, render, screen } from '@testing-library/react-native';

import i18n from '@/lib/i18n';

import type { LocationShare } from './location-model';
import { MemberLocationCard } from './member-location-card';

// The photo's address comes from the storage service, which a test never reaches.
jest.mock('@/features/profile/avatar-repository', () => ({
  avatarUrlLifetimeSeconds: 3600,
  getAvatarUrl: jest.fn(),
}));

const now = new Date('2027-03-10T12:00:00.000Z');
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

const share = (recordedMinutesAgo: number | null, paused = false): LocationShare => ({
  familyId: 'f1',
  userId: 'rosa',
  startedAt: minutesAgo(600),
  pausedAt: paused ? minutesAgo(5) : null,
  position:
    recordedMinutesAgo === null
      ? null
      : {
          latitude: 41.3874,
          longitude: 2.1686,
          accuracyMeters: 12.4,
          recordedAt: minutesAgo(recordedMinutesAgo),
        },
});

beforeAll(() => i18n.changeLanguage('en'));

describe('MemberLocationCard', () => {
  it('says that the person has not turned it on, and offers no map', async () => {
    await render(
      <MemberLocationCard
        name="Rosa"
        kind="elder"
        share={undefined}
        now={now}
        onOpenMap={jest.fn()}
      />,
    );

    expect(screen.getByText('Older person')).toBeOnTheScreen();
    expect(screen.getByText('Has not turned location on on their phone yet.')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('says when a position is current and opens it on the map', async () => {
    const onOpenMap = jest.fn();
    await render(
      <MemberLocationCard
        name="Leo"
        kind="child"
        share={share(0)}
        now={now}
        onOpenMap={onOpenMap}
      />,
    );

    expect(screen.getByText('Child')).toBeOnTheScreen();
    expect(screen.getByText('Updated just now')).toBeOnTheScreen();
    expect(screen.getByText('Accurate to about 12 m.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'See Leo on the map' }));

    expect(onOpenMap).toHaveBeenCalledTimes(1);
  });

  it('shows an hour-old position without alarm', async () => {
    await render(
      <MemberLocationCard
        name="Rosa"
        kind="elder"
        share={share(90)}
        now={now}
        onOpenMap={jest.fn()}
      />,
    );

    expect(screen.getByText('Updated 1 h ago')).toBeOnTheScreen();
    expect(screen.queryByText(/has not sent a location for a long time/)).not.toBeOnTheScreen();
  });

  it('warns after a long silence', async () => {
    await render(
      <MemberLocationCard
        name="Rosa"
        kind="elder"
        share={share(14 * 60)}
        now={now}
        onOpenMap={jest.fn()}
      />,
    );

    expect(screen.getByText('Updated 14 h ago')).toBeOnTheScreen();
    expect(screen.getByText(/has not sent a location for a long time/)).toBeOnTheScreen();
  });

  it('says that an elder paused, with nothing to open', async () => {
    await render(
      <MemberLocationCard
        name="Rosa"
        kind="elder"
        share={share(null, true)}
        now={now}
        onOpenMap={jest.fn()}
      />,
    );

    expect(screen.getByText('Has paused their location.')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });
});
