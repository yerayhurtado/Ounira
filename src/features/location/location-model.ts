/**
 * What the app knows about the location of the people a family looks after, and the
 * small rules about it: whether a share is paused, how fresh a position is. Free of
 * React and of the platform, so it can be tested on its own.
 */

export type SharedPosition = {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  /** When the server received it. */
  recordedAt: string;
};

/** One person sharing where they are with the adults of one family. */
export type LocationShare = {
  familyId: string;
  userId: string;
  startedAt: string;
  /** Set while the person (an elder) has paused it. */
  pausedAt: string | null;
  /** Absent until the person's phone has reported where it is, and while paused. */
  position: SharedPosition | null;
};

export function isPaused(share: LocationShare): boolean {
  return share.pausedAt !== null;
}

/**
 * How to read a position's age. A phone that is not moving sends nothing new, so an
 * hour-old position is normal and usually still true; only a long silence means
 * something may be wrong (phone off, no signal, permission removed).
 */
export type Freshness = 'live' | 'earlier' | 'silent';

const liveWithin = 15 * 60_000;
const silentAfter = 12 * 60 * 60_000;

export function freshness(position: SharedPosition, now: Date): Freshness {
  const age = now.getTime() - new Date(position.recordedAt).getTime();
  return age <= liveWithin ? 'live' : age < silentAfter ? 'earlier' : 'silent';
}

/** How long ago something happened, in the largest unit that fits. */
export type Elapsed =
  | { kind: 'now' }
  | { kind: 'minutes'; count: number }
  | { kind: 'hours'; count: number }
  | { kind: 'days'; count: number };

export function elapsedSince(instant: string, now: Date): Elapsed {
  const minutes = Math.floor((now.getTime() - new Date(instant).getTime()) / 60_000);
  if (minutes < 1) {
    return { kind: 'now' };
  }
  if (minutes < 60) {
    return { kind: 'minutes', count: minutes };
  }
  const hours = Math.floor(minutes / 60);
  return hours < 48
    ? { kind: 'hours', count: hours }
    : { kind: 'days', count: Math.floor(hours / 24) };
}

/**
 * The address that opens a position in the device's own maps app. The coordinates
 * leave Ounira only when the person taps to see the map.
 */
export function mapsUrl(
  platform: string,
  position: Pick<SharedPosition, 'latitude' | 'longitude'>,
  label: string,
): string {
  const at = `${position.latitude},${position.longitude}`;
  const name = encodeURIComponent(label);
  if (platform === 'ios') {
    return `https://maps.apple.com/?ll=${at}&q=${name}`;
  }
  if (platform === 'android') {
    return `geo:${at}?q=${at}(${name})`;
  }
  return `https://www.google.com/maps?q=${at}`;
}

/** The part of the world a map shows: a centre and how much it spans, in degrees. */
export type MapRegion = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

/** About a kilometre across: close enough to recognise the street someone is on. */
const closestSpan = 0.01;

/**
 * The region that shows all the given points with some air around them, or the
 * neighbourhood of a single one. `null` when there is nothing to show.
 */
export function regionAround(
  points: readonly Pick<SharedPosition, 'latitude' | 'longitude'>[],
): MapRegion | null {
  if (points.length === 0) {
    return null;
  }
  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: Math.max((north - south) * 1.6, closestSpan),
    longitudeDelta: Math.max((east - west) * 1.6, closestSpan),
  };
}

/**
 * The name under which the system keeps the background reading of this phone's
 * position. The task that receives the positions and the code that starts and stops
 * it must agree on it.
 */
export const locationTaskName = 'ounira-share-location';
