import type { TFunction } from 'i18next';

import { ageOf, type AppNotification, type NotificationFacts } from './notification-model';

export type NotificationText = {
  title: string;
  /** A second line with a detail: when the event is, or was. */
  detail: string | null;
};

/** When an event is, the way a person would say it: "Thu 17 Dec, 17:30". */
function formatWhen({ startsAt, allDay }: NotificationFacts, language: string): string | null {
  if (startsAt === undefined) {
    return null;
  }
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) {
    return null;
  }
  // An all-day event is a calendar date kept at midnight UTC: it is the same day everywhere.
  return new Intl.DateTimeFormat(language, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(allDay === true ? { timeZone: 'UTC' } : { hour: '2-digit', minute: '2-digit' }),
  }).format(start);
}

/**
 * Says a notification in the reader's language. The database keeps what happened and
 * the facts; the sentence is written here, so it follows the language of the app even
 * for news that arrived before the person changed it.
 */
export function describeNotification(
  t: TFunction,
  { type, facts }: AppNotification,
  language: string,
): NotificationText {
  const actor = facts.actorName ?? t('notifications.someone');
  const name = facts.name ?? t('notifications.someone');
  const title = facts.title ?? t('notifications.anEvent');
  const when = formatWhen(facts, language);

  switch (type) {
    case 'event_added':
      return { title: t('notifications.types.event_added', { actor, title }), detail: when };
    case 'event_assigned':
      return { title: t('notifications.types.event_assigned', { actor, title }), detail: when };
    case 'event_needs_carer':
      return { title: t('notifications.types.event_needs_carer', { title }), detail: when };
    case 'event_changed':
      return {
        title: t('notifications.types.event_changed', { title }),
        detail: when === null ? null : t('notifications.detail.now', { when }),
      };
    case 'event_cancelled':
      return {
        title: t('notifications.types.event_cancelled', { title }),
        detail: when === null ? null : t('notifications.detail.was', { when }),
      };
    case 'event_reminder':
      return { title: t('notifications.types.event_reminder', { title }), detail: when };
    case 'event_response':
      return {
        title: t(`notifications.types.event_response_${facts.status ?? 'going'}`, { actor, title }),
        detail: when,
      };
    case 'event_charge_taken':
      return { title: t('notifications.types.event_charge_taken', { actor, title }), detail: when };
    case 'series_added':
    case 'series_changed':
      return {
        title: t(`notifications.types.${type}`, { actor, title }),
        detail: when === null ? null : t('notifications.detail.next', { when }),
      };
    case 'series_cancelled':
      return { title: t('notifications.types.series_cancelled', { actor, title }), detail: null };
    case 'custody_changed':
      return { title: t('notifications.types.custody_changed', { actor }), detail: null };
    case 'family_deleted':
      return {
        title: t('notifications.types.family_deleted', {
          actor,
          family: facts.familyName ?? t('notifications.aFamily'),
        }),
        detail: t('notifications.detail.familyDeleted'),
      };
    case 'location_started':
    case 'location_paused':
    case 'location_resumed':
    case 'check_in_bad':
    case 'member_joined':
      return { title: t(`notifications.types.${type}`, { name }), detail: null };
    case 'intake_due':
      return {
        title:
          facts.count === 1 && facts.title !== undefined
            ? t('notifications.types.intake_due_one', { title })
            : t('notifications.types.intake_due'),
        detail: when,
      };
    case 'intake_due_child':
      return {
        title:
          facts.count === 1 && facts.title !== undefined
            ? t('notifications.types.intake_due_child_one', { name, title })
            : t('notifications.types.intake_due_child', { name }),
        detail: when,
      };
    case 'intake_skipped':
      return {
        title:
          facts.actorName !== undefined
            ? t('notifications.types.intake_skipped_by', { actor, name })
            : t('notifications.types.intake_skipped', { name }),
        detail: when,
      };
    case 'intake_unconfirmed':
      return { title: t('notifications.types.intake_unconfirmed', { name }), detail: when };
    case 'medication_ran_out':
    case 'medication_restocked':
      return { title: t(`notifications.types.${type}`, { name, title }), detail: null };
    case 'medication_buy': {
      const one = facts.count === 1 && facts.title !== undefined;
      // Named for the adults, who are reminded of a child's; an elder is told of their own.
      if (facts.name !== undefined) {
        return {
          title: one
            ? t('notifications.types.medication_buy_child_one', { name, title })
            : t('notifications.types.medication_buy_child', { name }),
          detail: null,
        };
      }
      return {
        title: one
          ? t('notifications.types.medication_buy_one', { title })
          : t('notifications.types.medication_buy'),
        detail: null,
      };
    }
    case 'check_in_reminder':
      return { title: t('notifications.types.check_in_reminder'), detail: null };
    case 'role_changed':
      return {
        title: t('notifications.types.role_changed', {
          actor,
          role: t(`roles.${facts.role ?? 'member'}.label`),
        }),
        detail: null,
      };
    case 'kind_changed':
      return {
        title: t('notifications.types.kind_changed', {
          actor,
          kind: t(`kinds.${facts.kind ?? 'adult'}.label`),
        }),
        detail: null,
      };
  }
}

/** "5 min ago", for the corner of a notification. */
export function describeAge(t: TFunction, createdAt: string, now: Date): string {
  const { unit, count } = ageOf(createdAt, now);
  return unit === 'now' ? t('notifications.ago.now') : t(`notifications.ago.${unit}`, { count });
}
