import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

import {
  defaultPreferences,
  isNotificationType,
  readFacts,
  type AppNotification,
  type NotificationPreferences,
} from './notification-model';

/** The most a person is shown. Older ones are still there, and go after 90 days. */
const listLimit = 60;

/** The person's notifications, newest first. Row Level Security returns only their own. */
export async function listNotifications(userId: string): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, family_id, type, data, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(listLimit);
  if (error) {
    throw toDataAppError(error);
  }
  // A kind of news this version of the app does not know how to say is left out.
  return data.flatMap((row) =>
    isNotificationType(row.type)
      ? [
          {
            id: row.id,
            familyId: row.family_id,
            type: row.type,
            facts: readFacts(row.data),
            readAt: row.read_at,
            createdAt: row.created_at,
          },
        ]
      : [],
  );
}

export async function countUnread(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null);
  if (error) {
    throw toDataAppError(error);
  }
  return count ?? 0;
}

/** Marks as read the notifications given, or all of the person's when none is given. */
export async function markRead(userId: string, ids?: string[]): Promise<void> {
  let request = supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);
  if (ids !== undefined) {
    request = request.in('id', ids);
  }
  const { error } = await request;
  if (error) {
    throw toDataAppError(error);
  }
}

/** What the person wants to hear about. Someone who never chose hears about everything. */
export async function getPreferences(userId: string): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('events, responses, location, wellbeing, medication, family, push')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    throw toDataAppError(error);
  }
  return data ?? defaultPreferences;
}

export async function savePreferences(
  userId: string,
  preferences: NotificationPreferences,
): Promise<void> {
  const { error } = await supabase
    .from('notification_preferences')
    .upsert({ user_id: userId, ...preferences }, { onConflict: 'user_id' });
  if (error) {
    throw toDataAppError(error);
  }
}

/** Says that this phone is the person's, so that their news reaches it. */
export async function registerPushToken(token: string, platform: 'ios' | 'android'): Promise<void> {
  const { error } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: platform,
  });
  if (error) {
    throw toDataAppError(error);
  }
}

/** Says that this phone is no longer the person's. Called before signing out. */
export async function unregisterPushToken(token: string): Promise<void> {
  const { error } = await supabase.rpc('unregister_push_token', { p_token: token });
  if (error) {
    throw toDataAppError(error);
  }
}
