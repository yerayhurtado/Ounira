import { Ionicons } from '@expo/vector-icons';
import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, fontFamily, radii, shadows, spacing } from '@/theme';

import type { CalendarDay } from './calendar-dates';
import { agendaTime, type AgendaTime } from './event-format';
import type { AttendanceStatus, FamilyEvent } from './types';

export type EventRowProps = {
  event: FamilyEvent;
  /** The day whose agenda this card belongs to. */
  day: CalendarDay;
  /** Display names of the family's members, by user id. */
  names: ReadonlyMap<string, string>;
  /** The signed-in person, to show their own answer. */
  userId: string;
  onPress: () => void;
  /** Something to do about this event without opening it, such as taking charge of it. */
  action?: ReactNode;
  /**
   * For a child or an elder: no warning that nobody is in charge, and no answer of
   * their own, since neither is theirs to deal with.
   */
  plain?: boolean;
};

const inChargeSize = 44;

const statusIcon = {
  pending: 'help-circle-outline',
  going: 'checkmark-circle',
  maybe: 'ellipse-outline',
  not_going: 'close-circle-outline',
} as const satisfies Record<AttendanceStatus, string>;

/**
 * One event in a day's agenda, as a card: who is in charge on the left, what it is in
 * the middle, when on the right. Nobody has to open the event to learn whose job it is.
 */
export function EventRow({
  event,
  day,
  names,
  userId,
  onPress,
  action,
  plain = false,
}: EventRowProps) {
  const { t, i18n } = useTranslation();
  const time = agendaTime(event, day, i18n.language);
  const timeText = agendaTimeText(time, t);

  const responsible = responsibleNames(event, names);
  const responsibleText =
    responsible.length > 0
      ? t('events.responsible', { count: responsible.length, names: responsible.join(', ') })
      : t('events.noResponsible');

  const unowned = responsible.length === 0;
  const found = event.participants.find((participant) => participant.userId === userId);
  const mine = plain && found?.isResponsible !== true ? undefined : found;

  return (
    <View style={[styles.card, unowned && !plain && styles.cardOpen]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          unowned && plain
            ? t('events.rowLabelPlain', { title: event.title, time: timeText })
            : t('events.rowLabel', {
                title: event.title,
                time: timeText,
                responsible: responsibleText,
              })
        }
        accessibilityHint={mine !== undefined ? t(`events.myStatus.${mine.status}`) : undefined}
        onPress={onPress}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={styles.main}>
          <InCharge names={responsible} plain={plain} />
          <View style={styles.text}>
            <AppText variant="bodyStrong" numberOfLines={2}>
              {event.title}
            </AppText>
            {unowned && plain ? null : (
              <AppText
                variant="caption"
                color={unowned ? 'warning' : 'textSecondary'}
                numberOfLines={2}
              >
                {responsibleText}
              </AppText>
            )}
            {event.locationLabel !== null ? (
              <View style={styles.place}>
                <Ionicons name="location-outline" size={14} color={colors.brand} />
                <AppText
                  variant="caption"
                  color="textSecondary"
                  numberOfLines={1}
                  style={styles.placeText}
                >
                  {event.locationLabel}
                </AppText>
              </View>
            ) : null}
          </View>
          <View style={styles.when}>
            <View style={[styles.pill, time.kind === 'allDay' && styles.pillAllDay]}>
              <AppText
                maxFontSizeMultiplier={1.3}
                style={[styles.pillText, time.kind === 'allDay' && styles.pillTextAllDay]}
              >
                {time.kind === 'range' ? time.start : timeText}
              </AppText>
            </View>
            {time.kind === 'range' ? (
              <AppText variant="caption" color="textSecondary" style={styles.end}>
                {time.end}
              </AppText>
            ) : null}
          </View>
        </View>
        {/* On its own line, under the text, so it has room on a narrow phone. */}
        {mine !== undefined ? (
          mine.isResponsible ? (
            <View style={[styles.mine, styles.mineChip]}>
              <Ionicons name="checkmark" size={14} color={colors.brand} />
              <AppText variant="caption" color="brand">
                {t('events.youAreInCharge')}
              </AppText>
            </View>
          ) : (
            <View style={[styles.mine, mine.status === 'pending' && styles.mineChip]}>
              <Ionicons
                name={statusIcon[mine.status]}
                size={14}
                color={mine.status === 'pending' ? colors.brand : colors.textSecondary}
              />
              <AppText
                variant="caption"
                color={mine.status === 'pending' ? 'brand' : 'textSecondary'}
              >
                {t(`events.myStatus.${mine.status}`)}
              </AppText>
            </View>
          )
        ) : null}
      </Pressable>
      {/* Outside the part that opens the event: a button of its own, not one inside another. */}
      {action !== undefined ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

/** The names of the people in charge who are still in the family. */
export function responsibleNames(event: FamilyEvent, names: ReadonlyMap<string, string>): string[] {
  return event.participants
    .filter((participant) => participant.isResponsible)
    .map((participant) => names.get(participant.userId))
    .filter((name) => name !== undefined);
}

/** The person in charge as a round initial. The names are spelled out next to it. */
function InCharge({ names, plain }: { names: string[]; plain: boolean }) {
  const first = names[0];
  return (
    <View
      style={[styles.inCharge, first === undefined && !plain && styles.inChargeMissing]}
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      {first === undefined && plain ? (
        <Ionicons name="calendar-outline" size={20} color={colors.brand} />
      ) : first === undefined ? (
        <Ionicons name="alert" size={20} color={colors.warning} />
      ) : names.length > 1 ? (
        <Ionicons name="people" size={20} color={colors.brand} />
      ) : (
        <AppText variant="heading" color="brand">
          {first.trim().charAt(0).toLocaleUpperCase()}
        </AppText>
      )}
    </View>
  );
}

/** An event's time within one day, in words. */
export function agendaTimeText(time: AgendaTime, t: TFunction): string {
  switch (time.kind) {
    case 'allDay':
      return t('events.allDay');
    case 'from':
      return t('events.agenda.from', { time: time.start });
    case 'until':
      return t('events.agenda.until', { time: time.end });
    case 'range':
      return t('events.when.range', { start: time.start, end: time.end });
  }
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: 24,
    // A green edge marks an event someone looks after; amber, one that waits for someone.
    borderLeftWidth: 4,
    borderLeftColor: colors.brand,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  cardOpen: {
    borderLeftColor: colors.warning,
  },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  placeText: {
    flex: 1,
  },
  open: {
    gap: spacing.sm,
    padding: spacing.md,
  },
  action: {
    paddingBottom: spacing.md,
    paddingRight: spacing.md,
    // Lines up with the text above, past the round initial.
    paddingLeft: spacing.md + inChargeSize + spacing.md,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  inCharge: {
    width: inChargeSize,
    height: inChargeSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  inChargeMissing: {
    backgroundColor: colors.warningSurface,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  mine: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    // Lines up with the text above, past the round initial.
    marginLeft: inChargeSize + spacing.md,
  },
  mineChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  when: {
    alignItems: 'center',
    gap: spacing.xxs,
    // Keeps a long wording such as "Until 2:00 PM" from squeezing the title away.
    maxWidth: '38%',
  },
  pill: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  pillAllDay: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  pillText: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 18,
    textAlign: 'center',
    color: colors.textOnBrand,
  },
  pillTextAllDay: {
    color: colors.brand,
  },
  end: {
    textAlign: 'center',
  },
});
