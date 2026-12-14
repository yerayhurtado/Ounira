import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Linking, Platform } from 'react-native';

/**
 * The phone's notifications, behind the few calls the app needs. Screens and hooks use
 * this, never the platform package, so everything that touches the phone's
 * notifications is in one file and can be replaced in tests.
 *
 * Notifications that arrive with the app closed need a build of Ounira itself: they do
 * not exist on the web or in Expo Go, where the package is not even loaded and every
 * call below answers "unavailable" instead of failing.
 */

/** `blocked` means the system will not ask again: only the phone's settings can change it. */
export type PushPermission = 'granted' | 'undetermined' | 'denied' | 'blocked' | 'unavailable';

/** The one channel Android files Ounira's notifications under. The server names it too. */
const channelId = 'default';

const available =
  Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type Notifications = typeof import('expo-notifications');

async function load(): Promise<Notifications | null> {
  if (!available) {
    return null;
  }
  try {
    return await import('expo-notifications');
  } catch {
    return null;
  }
}

function toPermission(response: { granted: boolean; canAskAgain: boolean; status: string }) {
  if (response.granted) {
    return 'granted' as const;
  }
  if (response.status === 'undetermined') {
    return 'undetermined' as const;
  }
  return response.canAskAgain ? ('denied' as const) : ('blocked' as const);
}

/** What the person has already decided about notifications on this phone, without asking. */
export async function getPushPermission(): Promise<PushPermission> {
  const notifications = await load();
  if (notifications === null) {
    return 'unavailable';
  }
  try {
    return toPermission(await notifications.getPermissionsAsync());
  } catch {
    return 'unavailable';
  }
}

/** Asks to show notifications. Shows the system dialog if it still can. */
export async function requestPushPermission(): Promise<PushPermission> {
  const notifications = await load();
  if (notifications === null) {
    return 'unavailable';
  }
  try {
    return toPermission(await notifications.requestPermissionsAsync());
  } catch {
    return 'unavailable';
  }
}

/**
 * The address at which the notification service reaches this installation of the app,
 * or null when there is none: no permission, no build that can receive them, or a
 * project that has not been set up for them yet.
 */
export async function getPushToken(channelName: string): Promise<string | null> {
  const notifications = await load();
  if (notifications === null) {
    return null;
  }
  try {
    if (!(await notifications.getPermissionsAsync()).granted) {
      return null;
    }
    if (Platform.OS === 'android') {
      await notifications.setNotificationChannelAsync(channelId, {
        name: channelName,
        importance: notifications.AndroidImportance.DEFAULT,
      });
    }
    const projectId: unknown =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (typeof projectId !== 'string') {
      return null;
    }
    return (await notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

/**
 * While the person is looking at the app, news shows on the bell, not as a banner over
 * what they are doing. It is still kept in the phone's list of notifications.
 */
export async function keepQuietWhileOpen(): Promise<void> {
  const notifications = await load();
  notifications?.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: false,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
  });
}

/**
 * Tells the app when a notification arrives while it is open, and when the person taps
 * one, including the one that opened the app. Returns the way to stop listening.
 */
export async function listenToPushes(handlers: {
  onArrived: () => void;
  /** With the kind of a reminder the phone set itself, when that is what was tapped. */
  onOpened: (kind: string | null) => void;
}): Promise<() => void> {
  const notifications = await load();
  if (notifications === null) {
    return () => undefined;
  }
  try {
    const arrived = notifications.addNotificationReceivedListener(handlers.onArrived);
    const kindOf = (response: { notification: { request: { content: { data?: unknown } } } }) => {
      const data = response.notification.request.content.data;
      const kind =
        typeof data === 'object' && data !== null ? (data as { kind?: unknown }).kind : null;
      return typeof kind === 'string' ? kind : null;
    };
    const opened = notifications.addNotificationResponseReceivedListener((response) =>
      handlers.onOpened(kindOf(response)),
    );
    const last = await notifications.getLastNotificationResponseAsync();
    if (last !== null) {
      await notifications.clearLastNotificationResponseAsync();
      handlers.onOpened(kindOf(last));
    }
    return () => {
      arrived.remove();
      opened.remove();
    };
  } catch {
    return () => undefined;
  }
}

export type LocalReminder = { at: Date; title: string; body: string };

/**
 * Sets the reminders of one kind on the phone's own clock, in place of whatever was set
 * for that kind before: they then ring with no connection and with the app closed.
 * What is already set for the same moment is left alone. Answers the moments the phone
 * now has set, which is none when it will not show notifications.
 */
export async function replaceLocalReminders(
  kind: string,
  reminders: readonly LocalReminder[],
  channelName: string,
): Promise<Date[]> {
  const notifications = await load();
  if (notifications === null) {
    return [];
  }
  try {
    const allowed = (await notifications.getPermissionsAsync()).granted;
    const wanted = new Map(
      (allowed ? reminders : []).map((reminder) => [
        `${kind}:${reminder.at.toISOString()}`,
        reminder,
      ]),
    );
    const set = (await notifications.getAllScheduledNotificationsAsync())
      .map((request) => request.identifier)
      .filter((identifier) => identifier.startsWith(`${kind}:`));

    await Promise.all(
      set
        .filter((identifier) => !wanted.has(identifier))
        .map((identifier) => notifications.cancelScheduledNotificationAsync(identifier)),
    );
    if (wanted.size > 0 && Platform.OS === 'android') {
      await notifications.setNotificationChannelAsync(channelId, {
        name: channelName,
        importance: notifications.AndroidImportance.DEFAULT,
      });
    }
    for (const [identifier, reminder] of wanted) {
      if (!set.includes(identifier)) {
        await notifications.scheduleNotificationAsync({
          identifier,
          content: { title: reminder.title, body: reminder.body, sound: 'default', data: { kind } },
          trigger: {
            type: notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.at,
            channelId,
          },
        });
      }
    }
    return [...wanted.values()].map((reminder) => reminder.at);
  } catch {
    return [];
  }
}

/** Where a blocked permission can be changed. */
export function openNotificationSettings(): Promise<void> {
  return Linking.openSettings();
}
