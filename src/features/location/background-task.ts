import {
  defineBackgroundLocationTask,
  stopBackgroundLocation,
} from '@/lib/location/device-location';

import { publishPosition } from './location-repository';

export const locationTaskName = 'ounira-share-location';

/**
 * What the app does with a position the system delivers while it is closed: send it,
 * and nothing else. Imported once from the root layout so that it is declared as soon
 * as the app's code loads, including when the system wakes the app with no screen.
 *
 * If the server answers that no share took the position (paused, or an adult ended
 * it), the phone stops reading its location. A failure to send is not that answer:
 * with no signal, or before the phone is first unlocked, the next position tries again.
 */
defineBackgroundLocationTask(locationTaskName, async (position) => {
  let taken: number;
  try {
    taken = await publishPosition(position);
  } catch {
    return;
  }
  if (taken === 0) {
    await stopBackgroundLocation(locationTaskName);
  }
});
