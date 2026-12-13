import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import type { CalendarDay } from '@/features/events/calendar-dates';
import { agendaTime } from '@/features/events/event-format';
import { agendaTimeText, responsibleNames } from '@/features/events/event-row';
import type { FamilyEvent } from '@/features/events/types';
import { colors, fontFamily, radii, shadows, spacing } from '@/theme';

import { DateTile } from './date-tile';

export type AgendaCardProps = {
  /** The day these events belong to. */
  day: CalendarDay;
  today: CalendarDay;
  /** The day in words, such as "Tomorrow". Left out where the section already says it. */
  dayText?: string;
  /** Whether to draw the day as a tile on the left. */
  showDate?: boolean;
  events: FamilyEvent[];
  names: ReadonlyMap<string, string>;
  onOpen: (event: FamilyEvent) => void;
  /** For a child or an elder: says who is in charge, and nothing when nobody is. */
  plain?: boolean;
};

/**
 * One day as one card: the date on the left, and everything on that day as short
 * lines, each with its hours and who is in charge. Lighter than a card per event,
 * so a week reads in one look.
 */
export function AgendaCard({
  day,
  today,
  dayText,
  showDate = true,
  events,
  names,
  onOpen,
  plain = false,
}: AgendaCardProps) {
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.card}>
      {showDate ? (
        <View style={styles.date}>
          <DateTile day={day} today={today} />
        </View>
      ) : null}
      <View style={styles.lines}>
        {dayText !== undefined ? (
          <AppText variant="caption" color="textSecondary" style={styles.dayText}>
            {dayText}
          </AppText>
        ) : null}
        {events.map((event, index) => {
          const timeText = agendaTimeText(agendaTime(event, day, i18n.language), t);
          const responsible = responsibleNames(event, names);
          const responsibleText =
            responsible.length > 0 ? responsible.join(', ') : t('events.noResponsible');

          return (
            <Pressable
              key={event.id}
              accessibilityRole="button"
              accessibilityLabel={
                responsible.length === 0 && plain
                  ? t('events.rowLabelPlain', { title: event.title, time: timeText })
                  : t('events.rowLabel', {
                      title: event.title,
                      time: timeText,
                      responsible:
                        responsible.length > 0
                          ? t('events.responsible', {
                              count: responsible.length,
                              names: responsibleText,
                            })
                          : responsibleText,
                    })
              }
              onPress={() => onOpen(event)}
              style={({ pressed }) => [
                styles.line,
                index > 0 && styles.lineDivided,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.lineText}>
                <AppText variant="bodyStrong" numberOfLines={2}>
                  {event.title}
                </AppText>
                <View style={styles.facts}>
                  <View style={styles.time}>
                    <AppText maxFontSizeMultiplier={1.3} style={styles.timeText}>
                      {timeText}
                    </AppText>
                  </View>
                  {responsible.length === 0 && plain ? null : (
                    <AppText
                      variant="caption"
                      color={responsible.length > 0 ? 'textSecondary' : 'warning'}
                      numberOfLines={1}
                      style={styles.who}
                    >
                      {responsibleText}
                    </AppText>
                  )}
                </View>
              </View>
              <View
                style={[styles.face, responsible.length === 0 && styles.faceMissing]}
                importantForAccessibility="no-hide-descendants"
                aria-hidden
              >
                {responsible.length === 0 ? (
                  <Ionicons name="alert" size={16} color={colors.warning} />
                ) : responsible.length > 1 ? (
                  <Ionicons name="people" size={16} color={colors.brand} />
                ) : (
                  <AppText variant="label" color="brand">
                    {(responsible[0] ?? '').trim().charAt(0).toLocaleUpperCase()}
                  </AppText>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  date: {
    paddingTop: spacing.sm,
  },
  lines: {
    flex: 1,
  },
  dayText: {
    marginTop: spacing.sm,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  lineDivided: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    borderRadius: 0,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  lineText: {
    flex: 1,
    gap: spacing.xs,
  },
  facts: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: spacing.sm,
    rowGap: spacing.xxs,
  },
  time: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  timeText: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
    color: colors.brand,
  },
  who: {
    flexShrink: 1,
  },
  face: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  faceMissing: {
    backgroundColor: colors.warningSurface,
  },
});
