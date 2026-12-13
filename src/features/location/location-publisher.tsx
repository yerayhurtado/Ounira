import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import {
  getLocationPermission,
  startBackgroundLocation,
  stopBackgroundLocation,
  watchDevicePosition,
  type DevicePosition,
} from '@/lib/location/device-location';
import { colors } from '@/theme';

import { locationTaskName } from './background-task';
import { isPaused } from './location-model';
import { publishPosition } from './location-repository';
import { locationKey, useOwnShares } from './use-location';

/** The least time between two positions sent from the foreground, however often the device reports. */
const sendAtMostEvery = 15_000;

/**
 * Keeps this phone reporting where it is while the person shares, and only then.
 *
 * It renders nothing and lives as long as the signed-in area does. When the person
 * has a running share it hands the work to the background task, which goes on with
 * the app closed; where that is not possible (no "always" permission, the web, Expo
 * Go) it reads the position itself while the app is open. It never asks for a
 * permission: the person does that when they turn sharing on.
 *
 * When the server says there is nothing to share (never started, paused, or an adult
 * ended it), it stops the background task. While that is not known yet (still
 * loading, or no connection), it leaves things as they are.
 */
export function LocationPublisher() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const shares = useOwnShares();
  const known = shares.data !== undefined;
  const sharing = (shares.data ?? []).some((share) => !isPaused(share));

  useEffect(() => {
    if (!known) {
      return;
    }
    if (!sharing) {
      void stopBackgroundLocation(locationTaskName);
      return;
    }
    let active = true;
    let stopWatching: (() => void) | undefined;
    let lastSent = 0;

    async function send(position: DevicePosition) {
      const now = Date.now();
      if (!active || now - lastSent < sendAtMostEvery) {
        return;
      }
      lastSent = now;
      try {
        await publishPosition(position);
      } catch {
        // A position that could not be sent is simply dropped: the next one replaces it.
        return;
      }
      // Covers both outcomes: the new position shows up, or the share turns out to have ended.
      void client.invalidateQueries({ queryKey: locationKey });
    }

    void (async () => {
      if ((await getLocationPermission()) !== 'granted' || !active) {
        return;
      }
      const inBackground = await startBackgroundLocation(locationTaskName, {
        title: t('location.notice.title'),
        body: t('location.notice.body'),
        color: colors.brand,
      });
      if (inBackground || !active) {
        return;
      }
      const unsubscribe = await watchDevicePosition(
        (position) => void send(position),
        () => undefined,
      );
      if (active) {
        stopWatching = unsubscribe;
      } else {
        unsubscribe();
      }
    })();

    return () => {
      active = false;
      stopWatching?.();
    };
  }, [known, sharing, client, t]);

  // Signing out takes this component away: the phone then stops reading its location.
  useEffect(() => () => void stopBackgroundLocation(locationTaskName), []);

  return null;
}
