import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import {
  AppText,
  Button,
  ErrorState,
  InlineMessage,
  LoadingState,
  useFeedback,
} from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import {
  addDays,
  eventSpan,
  isSameDay,
  localDay,
  dayKey,
  type CalendarDay,
} from '@/features/events/calendar-dates';
import {
  agendaTime,
  formatDayCompact,
  formatDayLong,
  formatTime,
} from '@/features/events/event-format';
import { EventRow, agendaTimeText, responsibleNames } from '@/features/events/event-row';
import { canEditEvents } from '@/features/events/permissions';
import { TakeChargeButton } from '@/features/events/take-charge-button';
import { attendanceAnswers, type FamilyEvent } from '@/features/events/types';
import {
  useEventsWindow,
  useNextEvent,
  useRefreshEventsOnFocus,
  useRespondToEvent,
} from '@/features/events/use-events';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { FamilyTopBar } from '@/features/families/family-top-bar';
import { canManageInvitations } from '@/features/families/permissions';
import type { FamilyMember } from '@/features/families/types';
import { useFamilyMembers } from '@/features/families/use-families';
import { useProfile } from '@/features/profile/use-profile';
import { toAppErrorCode } from '@/lib/errors';
import { colors, minTouchTarget, radii, spacing, type ColorToken } from '@/theme';

import { buildDashboard, upcomingDays } from './dashboard';

/**
 * Home is the family's day at a glance: what is on today, what waits for this person,
 * what has nobody in charge, and what is coming. Everything on it is real data from the
 * shared calendar; tasks will join it when they exist.
 */
export function HomeScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const profile = useProfile();
  const family = useRequiredActiveFamily();
  const { userId } = useSignedInUser();
  const members = useFamilyMembers(family.id);

  // Read again each time the tab comes back, so "today" and "next" never go stale.
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  useRefreshEventsOnFocus(family.id);

  const today = localDay(now);
  const events = useEventsWindow(family.id, today, upcomingDays);
  // Only needed when the coming days are empty: then the next event may be further away.
  const board =
    events.data !== undefined ? buildDashboard(events.data, today, now, userId) : undefined;
  const nothingSoon = board !== undefined && board.next === null && board.upcoming.length === 0;
  const later = useNextEvent(family.id, nothingSoon);
  const names = new Map(members.data?.map((member) => [member.userId, member.displayName]));
  const mayEdit = canEditEvents(family.role);

  const openEvent = (event: FamilyEvent) =>
    router.push({ pathname: '/event/[eventId]', params: { eventId: event.id } });
  const addEvent = () => router.push({ pathname: '/event/new', params: { day: dayKey(today) } });

  /** "Today", "Tomorrow" or the date, then the time: where an event sits in the coming days. */
  function whenText(event: FamilyEvent): string {
    const { first } = eventSpan(event);
    const day = isSameDay(first, today)
      ? t('calendar.today')
      : isSameDay(first, addDays(today, 1))
        ? t('home.tomorrow')
        : formatDayCompact(first, i18n.language, today.year);
    return event.allDay
      ? t('home.when.allDay', { day })
      : t('home.when.timed', { day, time: formatTime(new Date(event.startsAt), i18n.language) });
  }

  return (
    <Screen scroll>
      <FamilyTopBar />
      <View style={styles.sections}>
        <View style={styles.greeting}>
          <AppText color="textSecondary">{formatDayLong(today, i18n.language)}</AppText>
          {profile.data !== undefined ? (
            <AppText variant="display" accessibilityRole="header">
              {t('home.greeting', { name: profile.data.displayName })}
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
        ) : board === undefined ? null : (
          <Board
            board={board}
            later={later.data ?? null}
            today={today}
            names={names}
            userId={userId}
            mayEdit={mayEdit}
            whenText={whenText}
            onOpen={openEvent}
            onAdd={addEvent}
            onSeeCalendar={() => router.navigate('/calendar')}
          />
        )}

        {members.data !== undefined ? (
          <FamilyStrip
            members={members.data}
            onOpen={() => router.navigate('/family')}
            onInvite={canManageInvitations(family.role) ? () => router.push('/invite') : undefined}
          />
        ) : null}
      </View>
    </Screen>
  );
}

function Board({
  board,
  later,
  today,
  names,
  userId,
  mayEdit,
  whenText,
  onOpen,
  onAdd,
  onSeeCalendar,
}: {
  board: ReturnType<typeof buildDashboard>;
  /** The next event when it is beyond the coming days. */
  later: FamilyEvent | null;
  today: CalendarDay;
  names: ReadonlyMap<string, string>;
  userId: string;
  mayEdit: boolean;
  whenText: (event: FamilyEvent) => string;
  onOpen: (event: FamilyEvent) => void;
  onAdd: () => void;
  onSeeCalendar: () => void;
}) {
  const { t, i18n } = useTranslation();

  return (
    <>
      <TodayCard
        board={board}
        later={board.upcoming[0]?.events[0] ?? later}
        today={today}
        names={names}
        whenText={whenText}
        onOpen={onOpen}
        onAdd={mayEdit ? onAdd : undefined}
      />

      <View style={styles.stats}>
        <Stat
          label={t('home.stats.toAnswer')}
          count={board.toAnswer.length}
          tone={{ surface: 'surfaceBrandSubtle', text: 'brand' }}
        />
        <Stat
          label={t('home.stats.unassigned')}
          count={board.unassigned.length}
          tone={{ surface: 'warningSurface', text: 'warning' }}
        />
      </View>

      {board.toAnswer.length > 0 ? (
        <Section title={t('home.toAnswerTitle')}>
          {board.toAnswer.map((event) => (
            <AnswerCard
              key={event.id}
              event={event}
              when={whenText(event)}
              onOpen={() => onOpen(event)}
            />
          ))}
        </Section>
      ) : null}

      {board.unassigned.length > 0 ? (
        <Section title={t('home.unassignedTitle')}>
          {board.unassigned.map((event) => (
            <View key={event.id} style={[styles.card, styles.attentionCard]}>
              <Pressable
                accessibilityRole="button"
                onPress={() => onOpen(event)}
                style={({ pressed }) => [styles.attention, pressed && styles.pressed]}
              >
                <View style={styles.attentionMark}>
                  <Ionicons name="alert" size={18} color={colors.warning} />
                </View>
                <View style={styles.attentionText}>
                  <AppText variant="bodyStrong" numberOfLines={2}>
                    {event.title}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {whenText(event)}
                  </AppText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </Pressable>
              {mayEdit ? (
                <View style={styles.attentionAction}>
                  <TakeChargeButton event={event} />
                </View>
              ) : null}
            </View>
          ))}
        </Section>
      ) : null}

      {board.alsoToday.length > 0 ? (
        <Section title={t('home.alsoToday')}>
          {board.alsoToday.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              day={today}
              names={names}
              userId={userId}
              onPress={() => onOpen(event)}
            />
          ))}
        </Section>
      ) : null}

      <Section
        title={t('home.upcoming.title')}
        action={{ label: t('home.upcoming.seeCalendar'), onPress: onSeeCalendar }}
      >
        {board.upcoming.length === 0 ? (
          <View style={styles.quiet}>
            <AppText color="textSecondary" style={styles.quietText}>
              {t('home.upcoming.empty', { count: upcomingDays })}
            </AppText>
          </View>
        ) : (
          board.upcoming.map(({ day, events }) => (
            <View key={dayKey(day)} style={styles.day}>
              <AppText variant="label" color="textSecondary">
                {isSameDay(day, addDays(today, 1))
                  ? t('home.tomorrow')
                  : formatDayLong(day, i18n.language)}
              </AppText>
              {events.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  day={day}
                  names={names}
                  userId={userId}
                  onPress={() => onOpen(event)}
                />
              ))}
            </View>
          ))
        )}
      </Section>
    </>
  );
}

/**
 * The one loud thing on the page: what is happening or comes next. Today's when there
 * is something left today, otherwise the next event whenever it is, so the card never
 * says "nothing" while the calendar has something coming.
 */
function TodayCard({
  board,
  later,
  today,
  names,
  whenText,
  onOpen,
  onAdd,
}: {
  board: ReturnType<typeof buildDashboard>;
  /** The next event after today, shown when today has nothing left. */
  later: FamilyEvent | null;
  today: CalendarDay;
  names: ReadonlyMap<string, string>;
  whenText: (event: FamilyEvent) => string;
  onOpen: (event: FamilyEvent) => void;
  onAdd?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const isToday = board.next !== null;
  const shown = board.next ?? later;

  const header = (
    <View style={styles.todayHeader}>
      <AppText variant="label" color="textOnBrandSecondary" style={styles.todayLabel}>
        {t(isToday || shown === null ? 'calendar.today' : 'home.hero.next')}
      </AppText>
      {isToday ? (
        <View style={styles.todayCount}>
          <AppText variant="caption" color="textOnBrand">
            {t('calendar.eventCount', { count: board.today.length })}
          </AppText>
        </View>
      ) : null}
    </View>
  );

  if (shown === null) {
    return (
      <View style={styles.today}>
        {header}
        <AppText variant="title" color="textOnBrand">
          {t('home.hero.nothing')}
        </AppText>
        {onAdd !== undefined ? (
          <View style={styles.todayAction}>
            <Button label={t('calendar.addEvent')} variant="inverse" onPress={onAdd} />
          </View>
        ) : null}
      </View>
    );
  }

  const responsible = responsibleNames(shown, names);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('home.hero.open')}
      onPress={() => onOpen(shown)}
      style={({ pressed }) => [styles.today, pressed && styles.todayPressed]}
    >
      {header}
      <AppText variant="title" color="textOnBrand" numberOfLines={3}>
        {shown.title}
      </AppText>
      <View style={styles.todayFacts}>
        <View style={styles.todayFactsText}>
          <AppText variant="bodyStrong" color="textOnBrand">
            {isToday ? agendaTimeText(agendaTime(shown, today, i18n.language), t) : whenText(shown)}
          </AppText>
          <AppText variant="caption" color="textOnBrandSecondary" numberOfLines={2}>
            {responsible.length > 0
              ? t('events.responsible', {
                  count: responsible.length,
                  names: responsible.join(', '),
                })
              : t('events.noResponsible')}
          </AppText>
        </View>
        <View style={styles.todayArrow}>
          <Ionicons name="arrow-forward" size={18} color={colors.brand} />
        </View>
      </View>
    </Pressable>
  );
}

/** A count that matters at a glance. Quiet at zero, toned when something waits. */
function Stat({
  label,
  count,
  tone,
}: {
  label: string;
  count: number;
  tone: { surface: ColorToken; text: ColorToken };
}) {
  const { t } = useTranslation();
  const active = count > 0;
  return (
    <View
      accessible
      accessibilityLabel={t('home.stats.label', { label, count })}
      style={[
        styles.stat,
        active && { backgroundColor: colors[tone.surface], borderColor: 'transparent' },
      ]}
    >
      <AppText variant="display" color={active ? tone.text : 'textSecondary'}>
        {count}
      </AppText>
      <AppText variant="label" color={active ? 'text' : 'textSecondary'}>
        {label}
      </AppText>
    </View>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <AppText variant="heading" accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </AppText>
        {action !== undefined ? (
          <Pressable
            accessibilityRole="button"
            onPress={action.onPress}
            hitSlop={spacing.md}
            style={({ pressed }) => [styles.sectionAction, pressed && styles.pressed]}
          >
            <AppText variant="label" color="brand">
              {action.label}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** An event waiting for this person's answer, which can be given right here. */
function AnswerCard({
  event,
  when,
  onOpen,
}: {
  event: FamilyEvent;
  when: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const respond = useRespondToEvent(event.familyId, event.id);
  const feedback = useFeedback();

  return (
    <View style={[styles.card, styles.answerCard]}>
      <Pressable
        accessibilityRole="button"
        onPress={onOpen}
        style={({ pressed }) => [styles.answerHeader, pressed && styles.pressed]}
      >
        <View style={styles.attentionText}>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {event.title}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {when}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>
      <View style={styles.answers}>
        {attendanceAnswers.map((answer) => (
          <Pressable
            key={answer}
            accessibilityRole="button"
            disabled={respond.isPending}
            onPress={() =>
              respond.mutate(answer, {
                onSuccess: () => feedback.notify(t('events.done.answered')),
              })
            }
            style={({ pressed }) => [
              styles.answer,
              answer === 'going' && styles.answerMain,
              pressed && (answer === 'going' ? styles.answerMainPressed : styles.pressed),
              respond.isPending && styles.answerBusy,
            ]}
          >
            <AppText variant="label" color={answer === 'going' ? 'textOnBrand' : 'text'}>
              {t(`events.answer.${answer}`)}
            </AppText>
          </Pressable>
        ))}
      </View>
      {respond.isError ? (
        <InlineMessage tone="error">{t(`errors.${toAppErrorCode(respond.error)}`)}</InlineMessage>
      ) : null}
    </View>
  );
}

const shownFaces = 4;

/** Who is in this family, and the way to bring someone else in. */
function FamilyStrip({
  members,
  onOpen,
  onInvite,
}: {
  members: FamilyMember[];
  onOpen: () => void;
  onInvite?: () => void;
}) {
  const { t } = useTranslation();
  const faces = members.slice(0, shownFaces);

  return (
    <View style={[styles.card, styles.family]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.viewFamily')}
        onPress={onOpen}
        style={({ pressed }) => [styles.familyMain, pressed && styles.pressed]}
      >
        <View style={styles.faces} importantForAccessibility="no-hide-descendants" aria-hidden>
          {faces.map((member, index) => (
            <View key={member.userId} style={[styles.face, index > 0 && styles.faceOverlap]}>
              <AppText variant="label" color="brand">
                {member.displayName.trim().charAt(0).toLocaleUpperCase()}
              </AppText>
            </View>
          ))}
        </View>
        <AppText variant="bodyStrong" style={styles.familyCount}>
          {t('home.memberCount', { count: members.length })}
        </AppText>
      </Pressable>
      {onInvite !== undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('invitations.invite')}
          onPress={onInvite}
          style={({ pressed }) => [styles.invite, pressed && styles.invitePressed]}
        >
          <Ionicons name="person-add-outline" size={16} color={colors.brand} />
          <AppText variant="label" color="brand">
            {t('home.invite')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  greeting: {
    gap: spacing.xxs,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },

  today: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: 28,
    backgroundColor: colors.brand,
  },
  todayPressed: {
    backgroundColor: colors.brandPressed,
  },
  todayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  todayLabel: {
    flex: 1,
  },
  todayCount: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.brandPressed,
  },
  todayFacts: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  todayFactsText: {
    flex: 1,
    gap: spacing.xxs,
  },
  todayArrow: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  todayAction: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },

  stats: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stat: {
    flex: 1,
    gap: spacing.xxs,
    padding: spacing.lg,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },

  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sectionTitle: {
    flex: 1,
  },
  sectionAction: {
    borderRadius: radii.md,
  },
  day: {
    gap: spacing.sm,
  },
  quiet: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: 20,
    backgroundColor: colors.surfaceMuted,
  },
  quietText: {
    textAlign: 'center',
  },

  attention: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  attentionMark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.warningSurface,
  },
  attentionCard: {
    overflow: 'hidden',
  },
  attentionAction: {
    paddingBottom: spacing.md,
    paddingRight: spacing.md,
    // Lines up with the title above, past the round mark.
    paddingLeft: spacing.md + 40 + spacing.md,
  },
  attentionText: {
    flex: 1,
    gap: spacing.xxs,
  },

  answerCard: {
    gap: spacing.md,
    padding: spacing.md,
  },
  answerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.md,
  },
  answers: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  answer: {
    flex: 1,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  answerMain: {
    backgroundColor: colors.brand,
  },
  answerMainPressed: {
    backgroundColor: colors.brandPressed,
  },
  answerBusy: {
    opacity: 0.5,
  },

  family: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  familyMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.lg,
  },
  faces: {
    flexDirection: 'row',
  },
  face: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  faceOverlap: {
    marginLeft: -10,
  },
  familyCount: {
    flex: 1,
  },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  invitePressed: {
    backgroundColor: colors.surfaceMuted,
  },
});
