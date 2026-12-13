import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, ErrorState, LoadingState } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { FamilyTopBar } from '@/features/families/family-top-bar';
import { useFamilyMembers } from '@/features/families/use-families';
import { toAppErrorCode } from '@/lib/errors';
import { getFirstWeekday } from '@/lib/i18n/device';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import {
  dayKey,
  groupEventsByDay,
  isSameDay,
  localDay,
  type CalendarDay,
  type CalendarMonth,
} from './calendar-dates';
import { takeCalendarDay } from './calendar-focus';
import { formatDayLong } from './event-format';
import { EventRow } from './event-row';
import { MonthCalendar } from './month-calendar';
import { canEditEvents, canTakeCharge } from './permissions';
import { TakeChargeButton } from './take-charge-button';
import { useMonthEvents, useRefreshEventsOnFocus } from './use-events';

const monthOf = (day: CalendarDay): CalendarMonth => ({ year: day.year, month: day.month });

/**
 * The family's shared calendar: a month to move around in, and under it everything
 * that happens on the chosen day.
 */
export function CalendarScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const family = useRequiredActiveFamily();
  const { userId } = useSignedInUser();
  const weekStartsOn = getFirstWeekday();

  const [today, setToday] = useState(() => localDay(new Date()));
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(() => monthOf(today));

  // The app can stay open past midnight: coming back to the tab picks up the new day.
  useFocusEffect(
    useCallback(() => {
      setToday((current) => {
        const now = localDay(new Date());
        return isSameDay(now, current) ? current : now;
      });
      // An event was just created: go to its day, so it is on screen.
      const requested = takeCalendarDay();
      if (requested !== null) {
        setSelected(requested);
        setMonth(monthOf(requested));
      }
    }, []),
  );
  useRefreshEventsOnFocus(family.id);

  const events = useMonthEvents(family.id, month, weekStartsOn);
  const members = useFamilyMembers(family.id);

  const byDay = groupEventsByDay(events.data ?? []);
  const names = new Map(members.data?.map((member) => [member.userId, member.displayName]));
  const dayEvents = byDay.get(dayKey(selected)) ?? [];
  const mayEdit = canEditEvents(family.role);
  const awayFromToday =
    !isSameDay(selected, today) || month.year !== today.year || month.month !== today.month;

  function showMonth(next: CalendarMonth) {
    setMonth(next);
    // The chosen day follows the month, so the agenda never shows a day that is off screen.
    setSelected(
      next.year === today.year && next.month === today.month ? today : { ...next, day: 1 },
    );
  }

  function select(day: CalendarDay) {
    setSelected(day);
    if (day.month !== month.month || day.year !== month.year) {
      setMonth(monthOf(day));
    }
  }

  const selectedText = formatDayLong(selected, i18n.language);
  const addEvent = () => router.push({ pathname: '/event/new', params: { day: dayKey(selected) } });

  return (
    <Screen scroll>
      <FamilyTopBar />
      <View style={styles.titleRow}>
        <AppText variant="display" accessibilityRole="header" style={styles.title}>
          {t('tabs.calendar')}
        </AppText>
        {mayEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('calendar.addEvent')}
            onPress={addEvent}
            style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
          >
            <Ionicons name="add" size={24} color={colors.brand} />
          </Pressable>
        ) : null}
      </View>

      <MonthCalendar
        month={month}
        onMonthChange={showMonth}
        onToday={
          awayFromToday
            ? () => {
                setMonth(monthOf(today));
                setSelected(today);
              }
            : undefined
        }
        weekStartsOn={weekStartsOn}
        selected={selected}
        today={today}
        marked={new Set(byDay.keys())}
        dayLabel={(day) => {
          const date = formatDayLong(day, i18n.language);
          const count = byDay.get(dayKey(day))?.length ?? 0;
          return count > 0 ? t('calendar.dayWithEvents', { date, count }) : date;
        }}
        onSelect={select}
      />

      <View style={styles.agenda}>
        <View style={styles.agendaHeader}>
          <View style={styles.agendaTitle}>
            <AppText variant="heading" accessibilityRole="header">
              {isSameDay(selected, today) ? t('calendar.today') : selectedText}
            </AppText>
            {isSameDay(selected, today) ? (
              <AppText variant="caption" color="textSecondary">
                {selectedText}
              </AppText>
            ) : null}
          </View>
          {dayEvents.length > 0 ? (
            <AppText variant="label" color="textSecondary">
              {t('calendar.eventCount', { count: dayEvents.length })}
            </AppText>
          ) : null}
        </View>

        {events.isPending ? (
          <LoadingState label={t('common.loading')} />
        ) : events.isError ? (
          <ErrorState
            message={t(`errors.${toAppErrorCode(events.error)}`)}
            retryLabel={t('common.retry')}
            onRetry={() => void events.refetch()}
          />
        ) : dayEvents.length === 0 ? (
          <View style={styles.empty}>
            <AppText color="textSecondary">{t('calendar.empty')}</AppText>
          </View>
        ) : (
          <View style={styles.list}>
            {dayEvents.map((event) => (
              <EventRow
                key={event.id}
                event={event}
                day={selected}
                names={names}
                userId={userId}
                onPress={() =>
                  router.push({ pathname: '/event/[eventId]', params: { eventId: event.id } })
                }
                action={
                  canTakeCharge(event, family.role) ? <TakeChargeButton event={event} /> : undefined
                }
              />
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  title: {
    flex: 1,
  },
  add: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  addPressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  agenda: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  agendaTitle: {
    flex: 1,
    gap: spacing.xxs,
  },
  list: {
    gap: spacing.sm,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: 20,
    backgroundColor: colors.surfaceMuted,
  },
});
