import {
  elapsedSince,
  freshness,
  isPaused,
  mapsUrl,
  regionAround,
  type LocationShare,
} from './location-model';

const now = new Date('2027-03-10T12:00:00.000Z');
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();

const share = (overrides: Partial<LocationShare> = {}): LocationShare => ({
  familyId: 'f1',
  userId: 'rosa',
  startedAt: minutesAgo(600),
  pausedAt: null,
  position: null,
  ...overrides,
});

const position = (minutes: number) => ({
  latitude: 41.3874,
  longitude: 2.1686,
  accuracyMeters: 12,
  recordedAt: minutesAgo(minutes),
});

describe('shared locations', () => {
  it('knows a paused share from a running one', () => {
    expect(isPaused(share())).toBe(false);
    expect(isPaused(share({ pausedAt: minutesAgo(5) }))).toBe(true);
  });

  it('reads an hour-old position as normal and a long silence as a warning', () => {
    expect(freshness(position(3), now)).toBe('live');
    expect(freshness(position(90), now)).toBe('earlier');
    expect(freshness(position(13 * 60), now)).toBe('silent');
  });

  it('says how long ago in the largest unit that fits', () => {
    expect(elapsedSince(minutesAgo(0), now)).toEqual({ kind: 'now' });
    expect(elapsedSince(minutesAgo(7), now)).toEqual({ kind: 'minutes', count: 7 });
    expect(elapsedSince(minutesAgo(135), now)).toEqual({ kind: 'hours', count: 2 });
    expect(elapsedSince(minutesAgo(3 * 24 * 60 + 5), now)).toEqual({ kind: 'days', count: 3 });
  });

  it('has no region to show when nobody has a position', () => {
    expect(regionAround([])).toBeNull();
  });

  it('shows the neighbourhood of a single person', () => {
    expect(regionAround([{ latitude: 41.3874, longitude: 2.1686 }])).toEqual({
      latitude: 41.3874,
      longitude: 2.1686,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
  });

  it('fits everyone in, with air around them', () => {
    const region = regionAround([
      { latitude: 41.0, longitude: 2.0 },
      { latitude: 42.0, longitude: 2.5 },
    ]);

    expect(region?.latitude).toBeCloseTo(41.5);
    expect(region?.longitude).toBeCloseTo(2.25);
    expect(region?.latitudeDelta).toBeCloseTo(1.6);
    expect(region?.longitudeDelta).toBeCloseTo(0.8);
  });

  it('opens a position in the maps app of each platform', () => {
    const at = { latitude: 41.3874, longitude: 2.1686 };

    expect(mapsUrl('ios', at, 'Ana Vila')).toBe(
      'https://maps.apple.com/?ll=41.3874,2.1686&q=Ana%20Vila',
    );
    expect(mapsUrl('android', at, 'Ana Vila')).toBe(
      'geo:41.3874,2.1686?q=41.3874,2.1686(Ana%20Vila)',
    );
    expect(mapsUrl('web', at, 'Ana Vila')).toBe('https://www.google.com/maps?q=41.3874,2.1686');
  });
});
