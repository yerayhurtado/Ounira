import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

/**
 * The device's location service, behind the few calls the app needs. Screens and
 * hooks use this, never the platform packages, so the behavior can be replaced in
 * tests and everything that touches the device's position is in one file.
 *
 * Two ways of reading the position live here: while the app is open, and in the
 * background. The background one needs its own permission ("always") and a build of
 * the app that includes it: it does not exist on the web or in Expo Go, and every
 * call below answers "not available" there instead of failing.
 */

/** `blocked` means the system will not ask again: only the device settings can change it. */
export type LocationPermission = 'granted' | 'undetermined' | 'denied' | 'blocked';

export type DevicePosition = {
  latitude: number;
  longitude: number;
  /** Radius of uncertainty, when the device knows it. */
  accuracyMeters: number | null;
};

function toPermission(response: Location.LocationPermissionResponse): LocationPermission {
  if (response.granted) {
    return 'granted';
  }
  if (response.status === Location.PermissionStatus.UNDETERMINED) {
    return 'undetermined';
  }
  return response.canAskAgain ? 'denied' : 'blocked';
}

const toPosition = ({ coords }: Location.LocationObject): DevicePosition => ({
  latitude: coords.latitude,
  longitude: coords.longitude,
  accuracyMeters: coords.accuracy ?? null,
});

/** What the person has already decided about location while the app is open, without asking. */
export async function getLocationPermission(): Promise<LocationPermission> {
  return toPermission(await Location.getForegroundPermissionsAsync());
}

/** Asks for location while the app is in use. Shows the system dialog if it still can. */
export async function requestLocationPermission(): Promise<LocationPermission> {
  return toPermission(await Location.requestForegroundPermissionsAsync());
}

/** What the person has already decided about location with the app closed, without asking. */
export async function getBackgroundPermission(): Promise<LocationPermission> {
  if (Platform.OS === 'web') {
    return 'denied';
  }
  try {
    return toPermission(await Location.getBackgroundPermissionsAsync());
  } catch {
    return 'denied';
  }
}

/**
 * Asks for location with the app closed ("always"). Only meaningful once location
 * while in use has been granted. Depending on the system, this opens a dialog or the
 * app's page in the settings.
 */
export async function requestBackgroundPermission(): Promise<LocationPermission> {
  if (Platform.OS === 'web') {
    return 'denied';
  }
  try {
    const always = toPermission(await Location.requestBackgroundPermissionsAsync());
    if (always === 'granted') {
      await allowBackgroundNotice();
    }
    return always;
  } catch {
    return 'denied';
  }
}

/**
 * From Android 13 an app must be allowed to show notifications, and the notice that
 * says "this phone is sharing its location" is one. It is asked for together with
 * the location, so that the person can see the notice for as long as they are located.
 * Refusing it does not stop the sharing: Android then lists it among the active apps.
 */
async function allowBackgroundNotice(): Promise<void> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) {
    return;
  }
  try {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  } catch {
    // The location permission is what decides; the notice is asked for on top of it.
  }
}

/**
 * Reports the position now and again as it changes, while the app is in the
 * foreground. Returns the way to stop. Positions are handed to the caller and kept
 * nowhere here.
 */
export async function watchDevicePosition(
  onPosition: (position: DevicePosition) => void,
  onError: () => void,
): Promise<() => void> {
  const subscription = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.Balanced, timeInterval: 30_000, distanceInterval: 25 },
    (location) => onPosition(toPosition(location)),
    onError,
  );
  return () => subscription.remove();
}

/**
 * Declares what happens with each position the system delivers in the background.
 * Must be called once, when the app's code loads, not from a component: the system
 * can wake the app with no screen at all just to run this.
 */
export function defineBackgroundLocationTask(
  name: string,
  onPosition: (position: DevicePosition) => Promise<void>,
): void {
  if (Platform.OS === 'web') {
    return;
  }
  TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(
    name,
    async ({ data, error }) => {
      const locations = data?.locations ?? [];
      const latest = locations[locations.length - 1];
      if (error !== null || latest === undefined) {
        return;
      }
      await onPosition(toPosition(latest));
    },
  );
}

export type BackgroundNotice = {
  /** Shown by Android for as long as the position is being read in the background. */
  title: string;
  body: string;
  color: string;
};

/**
 * Starts delivering positions to the background task, if it is not doing so already.
 * Answers whether it is running: `false` when the "always" permission is missing or
 * this build cannot do it, in which case the caller falls back to the foreground.
 *
 * The system shows that it is happening: a persistent notification on Android, the
 * location indicator on iOS. Nobody is located without their phone saying so.
 */
export async function startBackgroundLocation(
  name: string,
  notice: BackgroundNotice,
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    if (
      !(await TaskManager.isAvailableAsync()) ||
      !(await Location.isBackgroundLocationAvailableAsync()) ||
      !(await Location.getBackgroundPermissionsAsync()).granted
    ) {
      return false;
    }
    if (!(await Location.hasStartedLocationUpdatesAsync(name))) {
      await Location.startLocationUpdatesAsync(name, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 60_000,
        distanceInterval: 50,
        deferredUpdatesInterval: 60_000,
        activityType: Location.ActivityType.Other,
        // A person who sits still for hours must still be found when they move again.
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: notice.title,
          notificationBody: notice.body,
          notificationColor: notice.color,
        },
      });
    }
    return true;
  } catch {
    return false;
  }
}

/** Stops the background delivery, if it was running. Never fails. */
export async function stopBackgroundLocation(name: string): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    if (await Location.hasStartedLocationUpdatesAsync(name)) {
      await Location.stopLocationUpdatesAsync(name);
    }
  } catch {
    // Nothing was running, or this build has no background location.
  }
}

/** Where a blocked permission can be changed. */
export function openDeviceSettings(): Promise<void> {
  return Linking.openSettings();
}
