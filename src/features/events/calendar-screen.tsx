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
import { colors, gradients, radii, shadows, spacing } from '@/theme';

import {
  addDays,
  addMonths,
  compareDays,
  eventSpan,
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

  // How much the month on screen holds, counting an event of several days once.
  const monthStart = { ...month, day: 1 };
  const monthEnd = addDays({ ...addMonths(month, 1), day: 1 }, -1);
  const monthCount = (events.data ?? []).filter((event) => {
    const span = eventSpan(event);
    return compareDays(span.first, monthEnd) <= 0 && compareDays(span.last, monthStart) >= 0;
  }).length;

  const selectedText = formatDayLong(selected, i18n.language);
  const addEvent = () => router.push({ pathname: '/event/new', params: { day: dayKey(selected) } });

  return (
    <Screen scroll>
      <FamilyTopBar />
      <View style={styles.titleRow}>
        <View style={styles.title}>
          <AppText variant="display" accessibilityRole="header">
            {t('tabs.calendar')}
          </AppText>
          {events.data !== undefined ? (
            <AppText color="textSecondary">
              {monthCount > 0
                ? t('calendar.monthCount', { count: monthCount })
                : t('calendar.monthEmpty')}
            </AppText>
          ) : null}
        </View>
        {mayEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('calendar.addEvent')}
            onPress={addEvent}
            style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
          >
            <Ionicons name="add" size={28} color={colors.textOnBrand} />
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
          <Ionicons name="calendar-outline" size={22} color={colors.brand} />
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
            <AppText variant="label" color="brand">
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
    marginBottom: spacing.xl,
  },
  title: {
    flex: 1,
    gap: spacing.xxs,
  },
  add: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.brand,
    backgroundImage: gradients.brand,
    boxShadow: shadows.raised,
  },
  addPressed: {
    backgroundImage: undefined,
    backgroundColor: colors.brandPressed,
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
    gap: spacing.md,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
});
