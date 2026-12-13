import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { addDays, eventSpan, isSameDay, type CalendarDay } from '@/features/events/calendar-dates';
import { agendaTime, formatDayCompact } from '@/features/events/event-format';
import { agendaTimeText, responsibleNames } from '@/features/events/event-row';
import { TakeChargeButton } from '@/features/events/take-charge-button';
import type { FamilyEvent } from '@/features/events/types';
import { colors, fontFamily, gradients, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { startsIn } from './dashboard';

export type TodayCardProps = {
  /** What is happening or comes next, today or later. `null` when the calendar is empty. */
  event: FamilyEvent | null;
  /** Whether that event belongs to today. */
  isToday: boolean;
  today: CalendarDay;
  now: Date;
  names: ReadonlyMap<string, string>;
  /** Whether to offer taking charge when the event has nobody responsible. */
  mayTakeCharge: boolean;
  /**
   * For a child or an elder, their own id: the card then says who goes with them,
   * and leaves out whether anybody is in charge.
   */
  companionOf?: string;
  onOpen: (event: FamilyEvent) => void;
  onAdd?: () => void;
};

/**
 * The one loud thing on Home: what is happening or comes next, when, and who is in
 * charge of it, or the way to be. Everything else on the page is quieter than this.
 */
export function TodayCard({
  event,
  isToday,
  today,
  now,
  names,
  mayTakeCharge,
  companionOf,
  onOpen,
  onAdd,
}: TodayCardProps) {
  const { t, i18n } = useTranslation();

  if (event === null) {
    return (
      <View style={styles.card}>
        <Shapes />
        <View style={styles.kind}>
          <View style={styles.kindMark}>
            <Ionicons name="calendar-outline" size={16} color={colors.textOnBrand} />
          </View>
          <AppText variant="label" color="textOnBrandSecondary">
            {t('calendar.today')}
          </AppText>
        </View>
        <AppText variant="title" color="textOnBrand" style={styles.emptyTitle}>
          {t('home.hero.nothing')}
        </AppText>
        {onAdd !== undefined ? (
          <View style={styles.emptyAction}>
            <Button label={t('calendar.addEvent')} variant="inverse" onPress={onAdd} />
          </View>
        ) : null}
      </View>
    );
  }

  const { first } = eventSpan(event);
  const day = isToday ? today : first;
  const timeText = agendaTimeText(agendaTime(event, day, i18n.language), t);
  const dayText = isToday
    ? t('calendar.today')
    : isSameDay(first, addDays(today, 1))
      ? t('home.tomorrow')
      : formatDayCompact(first, i18n.language, today.year);
  const soon = isToday ? startsIn(event, now) : null;
  const responsible =
    companionOf === undefined
      ? responsibleNames(event, names)
      : responsibleNames(
          {
            ...event,
            participants: event.participants.filter(
              (participant) => participant.userId !== companionOf,
            ),
          },
          names,
        );

  return (
    <View style={styles.card}>
      <Shapes />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.cardLabel', {
          title: event.title,
          day: dayText,
          time: timeText,
        })}
        accessibilityHint={t('home.hero.open')}
        onPress={() => onOpen(event)}
        style={({ pressed }) => [styles.open, pressed && styles.openPressed]}
      >
        <View style={styles.top}>
          <View style={styles.kind}>
            <View style={styles.kindMark}>
              <Ionicons name="calendar-outline" size={16} color={colors.textOnBrand} />
            </View>
            <AppText variant="label" color="textOnBrandSecondary">
              {isToday ? t('calendar.today') : t('home.hero.next')}
            </AppText>
          </View>
          {soon !== null ? (
            <View style={styles.soon}>
              <View style={[styles.soonDot, soon.kind === 'now' && styles.soonDotNow]} />
              <AppText variant="caption" color="textOnBrand">
                {soon.kind === 'now'
                  ? t('home.hero.now')
                  : t(soon.kind === 'minutes' ? 'home.hero.inMinutes' : 'home.hero.inHours', {
                      count: soon.count,
                    })}
              </AppText>
            </View>
          ) : null}
        </View>

        <AppText maxFontSizeMultiplier={1.4} numberOfLines={3} style={styles.title}>
          {event.title}
        </AppText>

        <View style={styles.fact}>
          <View style={styles.factMark}>
            <Ionicons name="time-outline" size={16} color={colors.brand} />
          </View>
          <AppText variant="bodyStrong" color="textOnBrand" style={styles.factText}>
            {t('home.dayAndTime', { day: dayText, time: timeText })}
          </AppText>
        </View>
        {event.locationLabel !== null ? (
          <View style={styles.fact}>
            <View style={[styles.factMark, styles.factMarkQuiet]}>
              <Ionicons name="location-outline" size={16} color={colors.textOnBrand} />
            </View>
            <AppText color="textOnBrandSecondary" numberOfLines={1} style={styles.factText}>
              {event.locationLabel}
            </AppText>
          </View>
        ) : null}
      </Pressable>

      {/* Who is in charge, or the way to be, and the way into the event. */}
      <View style={styles.bottom}>
        <View style={styles.charge}>
          {responsible.length > 0 ? (
            <View style={styles.pill}>
              <View style={styles.face}>
                {responsible.length > 1 ? (
                  <Ionicons name="people" size={14} color={colors.brand} />
                ) : (
                  <AppText variant="caption" color="brand" style={styles.faceText}>
                    {(responsible[0] ?? '').trim().charAt(0).toLocaleUpperCase()}
                  </AppText>
                )}
              </View>
              <AppText
                variant="label"
                color="textOnBrand"
                numberOfLines={1}
                style={styles.pillText}
              >
                {companionOf === undefined
                  ? responsible.join(', ')
                  : t('home.hero.with', { names: responsible.join(', ') })}
              </AppText>
            </View>
          ) : companionOf !== undefined ? null : (
            <>
              <View style={styles.pill}>
                <Ionicons name="alert-circle-outline" size={18} color={colors.textOnBrand} />
                <AppText variant="label" color="textOnBrand">
                  {t('events.noResponsible')}
                </AppText>
              </View>
              {mayTakeCharge ? <TakeChargeButton event={event} tone="white" /> : null}
            </>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.hero.open')}
          onPress={() => onOpen(event)}
          style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed]}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.brand} />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Two wide, faint curves crossing the card from the right, so the green has depth
 * and movement without a picture. Never strong enough to compete with the text.
 */
function Shapes() {
  return (
    <View style={styles.shapes} pointerEvents="none" aria-hidden>
      <View style={[styles.shape, styles.shapeFar]} />
      <View style={[styles.shape, styles.shapeNear]} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    gap: spacing.lg,
    padding: 20,
    borderRadius: 32,
    backgroundColor: colors.brand,
    backgroundImage: gradients.brand,
    boxShadow: shadows.raised,
  },
  shapes: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  shape: {
    position: 'absolute',
    borderRadius: radii.full,
  },
  shapeFar: {
    width: 380,
    height: 380,
    top: -210,
    right: -150,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  shapeNear: {
    width: 340,
    height: 340,
    top: 60,
    right: -190,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },

  open: {
    gap: spacing.md,
  },
  openPressed: {
    opacity: 0.78,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  kindMark: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  soon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  soonDot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.textOnBrandSecondary,
  },
  soonDotNow: {
    backgroundColor: '#8FE3A8',
  },

  title: {
    fontFamily: fontFamily.semibold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.3,
    color: colors.textOnBrand,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  factMark: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  factMarkQuiet: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  factText: {
    flex: 1,
  },

  bottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  charge: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  pillText: {
    flexShrink: 1,
  },
  face: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  faceText: {
    fontFamily: fontFamily.semibold,
  },
  arrow: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  arrowPressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },

  emptyTitle: {
    marginTop: spacing.sm,
  },
  emptyAction: {
    alignSelf: 'flex-start',
  },
});
