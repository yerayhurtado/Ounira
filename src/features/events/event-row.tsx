import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, radii, spacing } from '@/theme';

import type { CalendarDay } from './calendar-dates';
import { agendaTime, type AgendaTime } from './event-format';
import type { AttendanceStatus, FamilyEvent } from './types';

export type EventRowProps = {
  event: FamilyEvent;
  /** The day whose agenda this line belongs to. */
  day: CalendarDay;
  /** Display names of the family's members, by user id. */
  names: ReadonlyMap<string, string>;
  /** The signed-in person, to show their own answer. */
  userId: string;
  onPress: () => void;
};

const statusIcon = {
  pending: 'help-circle-outline',
  going: 'checkmark-circle',
  maybe: 'ellipse-outline',
  not_going: 'close-circle-outline',
} as const satisfies Record<AttendanceStatus, string>;

/**
 * One event in a day's agenda. When it is and who is responsible are both on the
 * line, so nobody has to open the event to learn whose job it is.
 */
export function EventRow({ event, day, names, userId, onPress }: EventRowProps) {
  const { t, i18n } = useTranslation();
  const time = agendaTime(event, day, i18n.language);
  const timeText = timeLabel(time, t);

  const responsible = event.participants
    .filter((participant) => participant.isResponsible)
    .map((participant) => names.get(participant.userId))
    .filter((name) => name !== undefined);
  const responsibleText =
    responsible.length > 0
      ? t('events.responsible', { count: responsible.length, names: responsible.join(', ') })
      : t('events.noResponsible');

  const mine = event.participants.find((participant) => participant.userId === userId);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('events.rowLabel', {
        title: event.title,
        time: timeText,
        responsible: responsibleText,
      })}
      accessibilityHint={mine !== undefined ? t(`events.myStatus.${mine.status}`) : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.time}>
        {time.kind === 'range' ? (
          <>
            <AppText variant="bodyStrong">{time.start}</AppText>
            <AppText variant="caption" color="textSecondary">
              {time.end}
            </AppText>
          </>
        ) : (
          <AppText variant="label">{timeText}</AppText>
        )}
      </View>
      <View style={styles.bar} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {event.title}
        </AppText>
        <AppText
          variant="caption"
          color={responsible.length > 0 ? 'textSecondary' : 'warning'}
          numberOfLines={2}
        >
          {responsibleText}
        </AppText>
        {event.locationLabel !== null ? (
          <AppText variant="caption" color="textSecondary" numberOfLines={1}>
            {event.locationLabel}
          </AppText>
        ) : null}
        {mine !== undefined ? (
          <View style={[styles.mine, mine.status === 'pending' && styles.minePending]}>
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
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

function timeLabel(time: AgendaTime, t: ReturnType<typeof useTranslation>['t']): string {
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  time: {
    width: 68,
    gap: spacing.xxs,
  },
  bar: {
    alignSelf: 'stretch',
    width: 3,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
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
    marginTop: spacing.xs,
  },
  minePending: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
