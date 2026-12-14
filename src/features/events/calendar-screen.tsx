import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, ErrorState } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { custodianOn } from '@/features/custody/custody-model';
import { canSeeCustody } from '@/features/custody/custody-permissions';
import { custodyTone } from '@/features/custody/custody-tones';
import { useCustody } from '@/features/custody/use-custody';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { FamilyTopBar } from '@/features/families/family-top-bar';
import { useFamilyMembers } from '@/features/families/use-families';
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
import { formatDayLong, formatMonthTitle } from './event-format';
import { EventRow } from './event-row';
import { MonthCalendar } from './month-calendar';
import { canEditEvents, canTakeCharge, isCarer } from './permissions';
import { TakeChargeButton } from './take-charge-button';
import { useMonthEvents, useRefreshEventsOnFocus } from './use-events';
import { EventRowsSkeleton } from './event-skeletons';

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

  // A grid of small days is hard to read in large print: an elder starts on the list.
  const [view, setView] = useState<'month' | 'list'>(family.kind === 'elder' ? 'list' : 'month');
  const events = useMonthEvents(family.id, month, weekStartsOn);
  const members = useFamilyMembers(family.id);

  // Where custody is shared, the adults see who has the children each day.
  const custody = useCustody(family.id, canSeeCustody(family));
  const adults = (members.data ?? []).filter((member) => member.kind === 'adult');
  const custodianOf = (day: CalendarDay) => {
    const who = custody.data != null ? custodianOn(custody.data, day) : null;
    const index = adults.findIndex((adult) => adult.userId === who);
    const adult = adults[index];
    return adult !== undefined ? { adult, colour: custodyTone(index) } : undefined;
  };
  const withCustody = custody.data != null && adults.length > 0;

  const byDay = groupEventsByDay(events.data ?? []);
  const names = new Map(members.data?.map((member) => [member.userId, member.displayName]));
  const dayEvents = byDay.get(dayKey(selected)) ?? [];
  const mayEdit = canEditEvents(family);
  const carer = isCarer(family);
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

  // The list: each day of the month that has something, and in the month we are in,
  // from today on.
  const thisMonth = month.year === today.year && month.month === today.month;
  const listDays: CalendarDay[] = [];
  for (let day = monthStart; compareDays(day, monthEnd) <= 0; day = addDays(day, 1)) {
    if (byDay.has(dayKey(day)) && (!thisMonth || compareDays(day, today) >= 0)) {
      listDays.push(day);
    }
  }

  const selectedText = formatDayLong(selected, i18n.language);
  const selectedWith = custodianOf(selected);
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

      <View style={styles.views} accessibilityRole="tablist">
        {(['month', 'list'] as const).map((option) => (
          <Pressable
            key={option}
            accessibilityRole="tab"
            accessibilityLabel={t(option === 'month' ? 'calendar.showMonth' : 'calendar.showList')}
            accessibilityState={{ selected: view === option }}
            onPress={() => setView(option)}
            style={({ pressed }) => [
              styles.viewOption,
              view === option && styles.viewChosen,
              pressed && styles.togglePressed,
            ]}
          >
            <Ionicons
              name={option === 'month' ? 'calendar-outline' : 'list-outline'}
              size={18}
              color={view === option ? colors.textOnBrand : colors.brand}
            />
            <AppText variant="label" color={view === option ? 'textOnBrand' : 'brand'}>
              {t(option === 'month' ? 'calendar.month' : 'calendar.list')}
            </AppText>
          </Pressable>
        ))}
      </View>

      {view === 'month' ? (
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
          tint={withCustody ? (day) => custodianOf(day)?.colour : undefined}
          dayLabel={(day) => {
            const date = formatDayLong(day, i18n.language);
            const count = byDay.get(dayKey(day))?.length ?? 0;
            const said = count > 0 ? t('calendar.dayWithEvents', { date, count }) : date;
            const who = custodianOf(day);
            return who !== undefined
              ? t('calendar.custody.dayLabel', { day: said, name: who.adult.displayName })
              : said;
          }}
          onSelect={select}
        />
      ) : null}

      {/* What each colour under the days means, in words. */}
      {view === 'month' && withCustody ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('calendar.custody.legend')}
          accessibilityHint={t('custody.today.hint')}
          onPress={() => router.push('/custody')}
          style={({ pressed }) => [styles.legend, pressed && styles.togglePressed]}
        >
          <AppText variant="caption" color="textSecondary">
            {t('calendar.custody.legend')}
          </AppText>
          <View style={styles.legendPeople}>
            {adults.map((adult, index) => (
              <View key={adult.userId} style={styles.legendPerson}>
                <View style={[styles.legendMark, { backgroundColor: custodyTone(index) }]} />
                <AppText variant="caption">{adult.displayName}</AppText>
              </View>
            ))}
          </View>
        </Pressable>
      ) : null}

      {view === 'month' ? (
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
              {withCustody ? (
                <AppText variant="caption" color="textSecondary">
                  {selectedWith !== undefined
                    ? t('calendar.custody.with', { name: selectedWith.adult.displayName })
                    : t('calendar.custody.withNobody')}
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
            <EventRowsSkeleton />
          ) : events.isError ? (
            <ErrorState
              error={events.error}
              retrying={events.isFetching}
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
                  plain={!carer}
                  onPress={() =>
                    router.push({ pathname: '/event/[eventId]', params: { eventId: event.id } })
                  }
                  action={
                    canTakeCharge(event, family) ? <TakeChargeButton event={event} /> : undefined
                  }
                />
              ))}
            </View>
          )}
        </View>
      ) : (
        <View style={styles.listView}>
          <View style={styles.monthNav}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('calendar.previousMonth')}
              onPress={() => showMonth(addMonths(month, -1))}
              style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}
            >
              <Ionicons name="chevron-back" size={24} color={colors.brand} />
            </Pressable>
            <AppText variant="heading" accessibilityRole="header" style={styles.monthName}>
              {formatMonthTitle(month, i18n.language)}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('calendar.nextMonth')}
              onPress={() => showMonth(addMonths(month, 1))}
              style={({ pressed }) => [styles.toggle, pressed && styles.togglePressed]}
            >
              <Ionicons name="chevron-forward" size={24} color={colors.brand} />
            </Pressable>
          </View>
          {events.isPending ? (
            <EventRowsSkeleton />
          ) : events.isError ? (
            <ErrorState
              error={events.error}
              retrying={events.isFetching}
              onRetry={() => void events.refetch()}
            />
          ) : listDays.length === 0 ? (
            <View style={styles.empty}>
              <AppText color="textSecondary">
                {t(thisMonth ? 'calendar.nothingLeft' : 'calendar.monthEmpty')}
              </AppText>
            </View>
          ) : (
            listDays.map((day) => (
              <View key={dayKey(day)} style={styles.agenda}>
                <AppText variant="heading" accessibilityRole="header">
                  {isSameDay(day, today) ? t('calendar.today') : formatDayLong(day, i18n.language)}
                </AppText>
                <View style={styles.list}>
                  {(byDay.get(dayKey(day)) ?? []).map((event) => (
                    <EventRow
                      key={event.id}
                      event={event}
                      day={day}
                      names={names}
                      userId={userId}
                      plain={!carer}
                      onPress={() =>
                        router.push({ pathname: '/event/[eventId]', params: { eventId: event.id } })
                      }
                      action={
                        canTakeCharge(event, family) ? (
                          <TakeChargeButton event={event} />
                        ) : undefined
                      }
                    />
                  ))}
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  legend: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  legendPeople: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.lg,
    rowGap: spacing.xs,
  },
  legendPerson: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendMark: {
    width: 14,
    height: 4,
    borderRadius: radii.full,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  /** Month or list: two halves of one control, the chosen one filled. */
  views: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    marginBottom: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  viewOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 44,
    borderRadius: radii.full,
  },
  viewChosen: {
    backgroundColor: colors.brand,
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
  toggle: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  togglePressed: {
    opacity: 0.7,
  },
  listView: {
    gap: spacing.sm,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  monthName: {
    flex: 1,
    textAlign: 'center',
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
