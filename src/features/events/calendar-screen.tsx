import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, ErrorState, LoadingState } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { FamilyTopBar } from '@/features/families/family-top-bar';
import { useFamilyMembers } from '@/features/families/use-families';
import { toAppErrorCode } from '@/lib/errors';
import { getFirstWeekday } from '@/lib/i18n/device';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import {
  addMonths,
  dayKey,
  groupEventsByDay,
  isSameDay,
  localDay,
  type CalendarDay,
  type CalendarMonth,
} from './calendar-dates';
import { formatDayLong, formatMonthTitle } from './event-format';
import { EventRow } from './event-row';
import { MonthGrid } from './month-grid';
import { MonthHeader } from './month-header';
import { canEditEvents } from './permissions';
import { familyEventsKey, useMonthEvents } from './use-events';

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

  const client = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      // The app can stay open past midnight: coming back to the tab picks up the new day.
      setToday((current) => {
        const now = localDay(new Date());
        return isSameDay(now, current) ? current : now;
      });
      // The calendar is shared and the tab stays alive in the background, so returning
      // to it asks again for anything that has gone stale. A load already under way is kept.
      void client.refetchQueries(
        { queryKey: familyEventsKey(family.id), stale: true, type: 'active' },
        { cancelRefetch: false },
      );
    }, [client, family.id]),
  );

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

  const addEvent = () => router.push({ pathname: '/event/new', params: { day: dayKey(selected) } });

  return (
    <Screen scroll>
      <FamilyTopBar />
      <MonthHeader
        title={formatMonthTitle(month, i18n.language)}
        previousLabel={t('calendar.previousMonth')}
        nextLabel={t('calendar.nextMonth')}
        onPrevious={() => showMonth(addMonths(month, -1))}
        onNext={() => showMonth(addMonths(month, 1))}
        todayLabel={awayFromToday ? t('calendar.today') : undefined}
        onToday={() => {
          setMonth(monthOf(today));
          setSelected(today);
        }}
      />
      <MonthGrid
        month={month}
        weekStartsOn={weekStartsOn}
        language={i18n.language}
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
          <AppText variant="heading" style={styles.agendaTitle}>
            {formatDayLong(selected, i18n.language)}
          </AppText>
          {/* An empty day offers the same action as a button below, in words. */}
          {mayEdit && dayEvents.length > 0 ? (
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
            {mayEdit ? (
              <Button label={t('calendar.addEvent')} variant="secondary" onPress={addEvent} />
            ) : null}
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
              />
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  agenda: {
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
    gap: spacing.md,
  },
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTouchTarget,
    marginRight: -spacing.sm,
  },
  agendaTitle: {
    flex: 1,
  },
  add: {
    width: 44,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  addPressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  list: {
    gap: spacing.sm,
  },
  empty: {
    alignItems: 'flex-start',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
});
