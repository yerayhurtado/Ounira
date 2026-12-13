import { isSignedIn } from '@/features/auth/auth-repository';
import {
  defineBackgroundLocationTask,
  stopBackgroundLocation,
} from '@/lib/location/device-location';

import { locationTaskName } from './location-model';
import { publishPosition } from './location-repository';

/**
 * What the app does with a position the system delivers while it is closed: send it,
 * and nothing else. Imported from the app's entry file (`index.js`), before the
 * router, so that it is declared as soon as the app's code loads, including when the
 * system wakes the app with no screen.
 *
 * With nobody signed in there is nobody to share for, and the phone stops reading its
 * location at once.
 *
 * If the server answers that no share took the position (paused, or an adult ended
 * it), the phone stops reading its location. A failure to send is not that answer:
 * with no signal, or before the phone is first unlocked, the next position tries again.
 */
defineBackgroundLocationTask(locationTaskName, async (position) => {
  if ((await isSignedIn().catch(() => null)) === false) {
    await stopBackgroundLocation(locationTaskName);
    return;
  }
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
