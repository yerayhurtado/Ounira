import {
  familyRoles,
  memberKinds,
  type FamilyRole,
  type MemberKind,
} from '@/features/families/types';

/** Everything Ounira tells a person about. The database writes these and nothing else. */
export const notificationTypes = [
  'event_added',
  'event_assigned',
  'event_needs_carer',
  'event_changed',
  'event_cancelled',
  'event_reminder',
  'event_response',
  'event_charge_taken',
  'series_added',
  'series_changed',
  'series_cancelled',
  'location_started',
  'location_paused',
  'location_resumed',
  'check_in_bad',
  'check_in_reminder',
  'intake_due',
  'intake_due_child',
  'intake_skipped',
  'intake_unconfirmed',
  'medication_ran_out',
  'medication_buy',
  'medication_restocked',
  'member_joined',
  'role_changed',
  'kind_changed',
  'custody_changed',
  'family_deleted',
] as const;

export type NotificationType = (typeof notificationTypes)[number];

/** The kinds of news a person can turn on and off. */
export const notificationCategories = [
  'events',
  'responses',
  'location',
  'wellbeing',
  'medication',
  'family',
] as const;

export type NotificationCategory = (typeof notificationCategories)[number];

/**
 * The kinds of news that can reach someone, by what they are in the family. Location
 * news goes to the adults who look after others; answers go to whoever writes events,
 * which a child does not. How the elders are is between them and the adults: an adult
 * hears when one is not well, an elder is reminded to say. Medication reaches the
 * adults and the elder who takes it; a child's is the adults' to give.
 */
export function categoriesFor(kind: MemberKind): NotificationCategory[] {
  switch (kind) {
    case 'adult':
      return [...notificationCategories];
    case 'elder':
      return ['events', 'responses', 'wellbeing', 'medication', 'family'];
    case 'child':
      return ['events', 'family'];
  }
}

export type NotificationPreferences = Record<NotificationCategory, boolean> & {
  /** Whether news also reaches the phone when the app is closed. */
  push: boolean;
};

export const defaultPreferences: NotificationPreferences = {
  events: true,
  responses: true,
  location: true,
  wellbeing: true,
  medication: true,
  family: true,
  push: true,
};

const answers = ['going', 'not_going', 'maybe'] as const;

/** The few facts a notification carries, so that it can be said in the reader's language. */
export type NotificationFacts = {
  eventId?: string;
  title?: string;
  startsAt?: string;
  allDay?: boolean;
  /** Who did it. Absent when their account no longer exists. */
  actorName?: string;
  status?: (typeof answers)[number];
  /** The person the news is about. */
  userId?: string;
  name?: string;
  role?: FamilyRole;
  kind?: MemberKind;
  /** How many medicines are due at once. */
  count?: number;
  /** The name of a family that no longer exists. */
  familyName?: string;
};

export type AppNotification = {
  id: string;
  familyId: string | null;
  type: NotificationType;
  facts: NotificationFacts;
  readAt: string | null;
  createdAt: string;
};

export function isNotificationType(value: string): value is NotificationType {
  return (notificationTypes as readonly string[]).includes(value);
}

export function categoryOf(type: NotificationType): NotificationCategory {
  switch (type) {
    case 'event_added':
    case 'event_assigned':
    case 'event_needs_carer':
    case 'event_changed':
    case 'event_cancelled':
    case 'event_reminder':
    case 'series_added':
    case 'series_changed':
    case 'series_cancelled':
      return 'events';
    case 'event_response':
    case 'event_charge_taken':
      return 'responses';
    case 'location_started':
    case 'location_paused':
    case 'location_resumed':
      return 'location';
    case 'check_in_bad':
    case 'check_in_reminder':
      return 'wellbeing';
    case 'intake_due':
    case 'intake_due_child':
    case 'intake_skipped':
    case 'intake_unconfirmed':
    case 'medication_ran_out':
    case 'medication_buy':
    case 'medication_restocked':
      return 'medication';
    case 'member_joined':
    case 'role_changed':
    case 'kind_changed':
    case 'custody_changed':
    case 'family_deleted':
      return 'family';
  }
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const oneOf = <T extends string>(allowed: readonly T[], value: unknown): T | undefined =>
  allowed.find((item) => item === value);

/** Reads the facts out of what the database stored, trusting nothing about its shape. */
export function readFacts(raw: unknown): NotificationFacts {
  if (typeof raw !== 'object' || raw === null) {
    return {};
  }
  const data = raw as Record<string, unknown>;
  return {
    eventId: text(data.event_id),
    title: text(data.title),
    startsAt: text(data.starts_at),
    allDay: typeof data.all_day === 'boolean' ? data.all_day : undefined,
    actorName: text(data.actor_name),
    status: oneOf(answers, data.status),
    userId: text(data.user_id),
    name: text(data.name),
    role: oneOf(familyRoles, data.role),
    kind: oneOf(memberKinds, data.kind),
    count: typeof data.count === 'number' ? data.count : undefined,
    familyName: text(data.family_name),
  };
}

/** Where tapping a notification takes the person. Null when there is nowhere to go. */
export type Destination =
  | { screen: 'event'; eventId: string }
  | { screen: 'location' }
  | { screen: 'home' }
  | { screen: 'medication' }
  | { screen: 'member'; userId: string }
  | { screen: 'family' }
  | { screen: 'custody' }
  | null;

export function destinationOf({ type, facts }: AppNotification): Destination {
  switch (type) {
    case 'event_added':
    // The event is where the person answers, or takes it.
    case 'event_assigned':
    case 'event_needs_carer':
    case 'event_changed':
    case 'event_reminder':
    case 'event_response':
    case 'event_charge_taken':
    // A repeating event leads to the next time it happens.
    case 'series_added':
    case 'series_changed':
      return facts.eventId !== undefined ? { screen: 'event', eventId: facts.eventId } : null;
    // The event is gone: the notification is all there is to read.
    case 'event_cancelled':
    case 'series_cancelled':
      return null;
    case 'location_started':
    case 'location_paused':
    case 'location_resumed':
      return { screen: 'location' };
    // Home is where an adult reads how each elder is, and where an elder says it.
    case 'check_in_bad':
    case 'check_in_reminder':
      return { screen: 'home' };
    // An elder answers on Home, where the card waits. The adults go to the medicines.
    case 'intake_due':
      return { screen: 'home' };
    case 'intake_due_child':
    case 'intake_skipped':
    case 'intake_unconfirmed':
    case 'medication_ran_out':
    case 'medication_restocked':
      return { screen: 'medication' };
    // An elder is reminded of their own, and says on Home that they have it again.
    // The adults, reminded of a child's, go to the medicines.
    case 'medication_buy':
      return facts.userId !== undefined ? { screen: 'medication' } : { screen: 'home' };
    case 'member_joined':
      return facts.userId !== undefined ? { screen: 'member', userId: facts.userId } : null;
    case 'role_changed':
    case 'kind_changed':
      return { screen: 'family' };
    case 'custody_changed':
      return { screen: 'custody' };
    // The family is gone: the notification is all there is to read.
    case 'family_deleted':
      return null;
  }
}

export type Age = { unit: 'now' | 'minutes' | 'hours' | 'days'; count: number };

/** How long ago something happened, in the largest unit that fits. */
export function ageOf(createdAt: string, now: Date): Age {
  const minutes = Math.floor((now.getTime() - new Date(createdAt).getTime()) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 1) {
    return { unit: 'now', count: 0 };
  }
  if (minutes < 60) {
    return { unit: 'minutes', count: minutes };
  }
  if (minutes < 60 * 24) {
    return { unit: 'hours', count: Math.floor(minutes / 60) };
  }
  return { unit: 'days', count: Math.floor(minutes / (60 * 24)) };
}
