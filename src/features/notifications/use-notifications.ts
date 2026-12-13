import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignedInUser } from '@/features/auth/session-provider';

import type { AppNotification, NotificationPreferences } from './notification-model';
import {
  countUnread,
  getPreferences,
  listNotifications,
  markRead,
  savePreferences,
} from './notifications-repository';

export const notificationsKey = ['notifications'] as const;
const listKey = (userId: string) => [...notificationsKey, 'list', userId] as const;
const unreadKey = (userId: string) => [...notificationsKey, 'unread', userId] as const;
const preferencesKey = (userId: string) => ['notification-preferences', userId] as const;

/** How often the app asks whether there is news, while it is open. */
const askEvery = 60_000;

export function useNotifications() {
  const { userId } = useSignedInUser();
  return useQuery({
    queryKey: listKey(userId),
    queryFn: () => listNotifications(userId),
    refetchInterval: askEvery,
    staleTime: 0,
  });
}

/** How many notifications the person has not read: the number on the bell. */
export function useUnreadCount() {
  const { userId } = useSignedInUser();
  return useQuery({
    queryKey: unreadKey(userId),
    queryFn: () => countUnread(userId),
    refetchInterval: askEvery,
    staleTime: 0,
  });
}

/**
 * Marks notifications as read: the ones given, or all of them. What is on screen
 * changes at once and is put back if the server refuses.
 */
export function useMarkRead() {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => markRead(userId, ids),
    onMutate: async (ids) => {
      await client.cancelQueries({ queryKey: notificationsKey });
      const list = client.getQueryData<AppNotification[]>(listKey(userId));
      const unread = client.getQueryData<number>(unreadKey(userId));
      const readAt = new Date().toISOString();
      const touched = (item: AppNotification) =>
        item.readAt === null && (ids === undefined || ids.includes(item.id));
      if (list !== undefined) {
        client.setQueryData(
          listKey(userId),
          list.map((item) => (touched(item) ? { ...item, readAt } : item)),
        );
      }
      if (unread !== undefined) {
        const fewer = ids === undefined ? unread : (list?.filter(touched).length ?? ids.length);
        client.setQueryData(unreadKey(userId), Math.max(0, unread - fewer));
      }
      return { list, unread };
    },
    onError: (_error, _ids, before) => {
      if (before?.list !== undefined) {
        client.setQueryData(listKey(userId), before.list);
      }
      if (before?.unread !== undefined) {
        client.setQueryData(unreadKey(userId), before.unread);
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: notificationsKey }),
  });
}

export function useNotificationPreferences() {
  const { userId } = useSignedInUser();
  return useQuery({
    queryKey: preferencesKey(userId),
    queryFn: () => getPreferences(userId),
  });
}

/** Saves what the person wants to hear about. The switch moves at once. */
export function useSaveNotificationPreferences() {
  const { userId } = useSignedInUser();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (preferences: NotificationPreferences) => savePreferences(userId, preferences),
    onMutate: async (preferences) => {
      await client.cancelQueries({ queryKey: preferencesKey(userId) });
      const before = client.getQueryData<NotificationPreferences>(preferencesKey(userId));
      client.setQueryData(preferencesKey(userId), preferences);
      return { before };
    },
    onError: (_error, _preferences, context) => {
      if (context?.before !== undefined) {
        client.setQueryData(preferencesKey(userId), context.before);
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: preferencesKey(userId) }),
  });
}
