import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { onBeforeSignOut } from '@/features/auth/auth-repository';
import { getPushToken, keepQuietWhileOpen, listenToPushes } from '@/lib/notifications/device-push';

import { registerPushToken, unregisterPushToken } from './notifications-repository';
import { notificationsKey, useNotificationPreferences } from './use-notifications';
import { usePushPermission } from './use-push';

/**
 * Keeps this phone known to the server as the signed-in person's, for as long as they
 * want their news on it, and only then.
 *
 * It renders nothing and lives as long as the signed-in area does. It never asks for
 * the permission: the person does that, from the notifications screens. When they
 * turn "on this phone" off, or sign out, the server forgets the phone.
 */
export function PushRegistrar() {
  const { t } = useTranslation();
  const router = useRouter();
  const client = useQueryClient();
  const { permission } = usePushPermission();
  const wanted = useNotificationPreferences().data?.push;
  const channelName = t('notifications.title');

  useEffect(() => {
    if (permission !== 'granted' || wanted === undefined || Platform.OS === 'web') {
      return;
    }
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    let active = true;
    let forget: (() => void) | undefined;

    void (async () => {
      const token = await getPushToken(channelName);
      if (token === null || !active) {
        return;
      }
      if (!wanted) {
        await unregisterPushToken(token).catch(() => undefined);
        return;
      }
      try {
        await registerPushToken(token, platform);
      } catch {
        // No connection now: the next time the app opens it tries again.
        return;
      }
      const stop = onBeforeSignOut(() => unregisterPushToken(token));
      if (active) {
        forget = stop;
      } else {
        stop();
      }
    })();

    return () => {
      active = false;
      forget?.();
    };
  }, [permission, wanted, channelName]);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let active = true;
    void keepQuietWhileOpen();
    void listenToPushes({
      // The bell shows it at once, without waiting for the next time it asks.
      onArrived: () => void client.invalidateQueries({ queryKey: notificationsKey }),
      onOpened: (kind) => {
        void client.invalidateQueries({ queryKey: notificationsKey });
        // A medication reminder the phone set itself leads to Home, where the question
        // waits; everything else to the list of news.
        if (kind === 'medication') {
          router.navigate('/');
        } else {
          router.push('/notifications');
        }
      },
    }).then((unsubscribe) => {
      if (active) {
        stop = unsubscribe;
      } else {
        unsubscribe();
      }
    });
    return () => {
      active = false;
      stop?.();
    };
  }, [client, router]);

  return null;
}
