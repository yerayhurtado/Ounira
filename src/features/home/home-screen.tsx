import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, ErrorState, InlineMessage } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { eldersToday } from '@/features/check-in/check-in-model';
import { FamilyCheckIns } from '@/features/check-in/family-check-ins';
import { OwnCheckInCard } from '@/features/check-in/own-check-in-card';
import { useFamilyCheckIns } from '@/features/check-in/use-check-in';
import {
  addDays,
  eventSpan,
  isSameDay,
  localDay,
  dayKey,
  type CalendarDay,
} from '@/features/events/calendar-dates';
import { agendaTime, formatDayLong } from '@/features/events/event-format';
import { agendaTimeText } from '@/features/events/event-row';
import { canEditEvents } from '@/features/events/permissions';
import { TakeChargeButton } from '@/features/events/take-charge-button';
import { attendanceAnswers, type FamilyEvent } from '@/features/events/types';
import { useAnswerFeedback } from '@/features/events/use-answer-feedback';
import {
  useEventsWindow,
  useNextEvent,
  useRefreshEventsOnFocus,
  useRespondToEvent,
} from '@/features/events/use-events';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { CustodyToday } from '@/features/custody/custody-today';
import { FamilyMedication } from '@/features/medication/family-medication';
import { IntakeCard } from '@/features/medication/intake-card';
import {
  answeredBy,
  awaitsAnswer,
  canWriteMedication,
  familyToBuy,
  medicationBoard,
} from '@/features/medication/medication-model';
import { OwnMedicationHome } from '@/features/medication/own-medication-home';
import { ToBuyCard } from '@/features/medication/to-buy-card';
import { useIntakes, useMedications } from '@/features/medication/use-medication';
import { FamilyTopBar } from '@/features/families/family-top-bar';
import { canManageInvitations } from '@/features/families/permissions';
import type { FamilyMember } from '@/features/families/types';
import { useFamilyMembers } from '@/features/families/use-families';
import { useProfile } from '@/features/profile/use-profile';
import { toAppErrorCode } from '@/lib/errors';
import { useEntrance } from '@/lib/motion/entrance';
import {
  colors,
  gradients,
  minTouchTarget,
  radii,
  shadows,
  spacing,
  type ColorToken,
  type GradientToken,
} from '@/theme';

import { AgendaCard } from './agenda-card';
import { buildDashboard, upcomingDays } from './dashboard';
import { DateTile, dateTileWidth } from './date-tile';
import { TodayCard } from './today-card';
import { HomeSkeleton } from './home-skeleton';
import { AvatarPhoto } from '@/features/profile/avatar-photo';

/**
 * Home is the family's day at a glance: what is on today, what waits for this person,
 * what has nobody in charge, and what is coming. An elder is also asked how they are
 * today, and the adults see what each elder said. Everything on it is real data.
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

  // An adult runs the family's days; a child or an elder is shown their own.
  const carer = family.kind === 'adult';
  const today = localDay(now);
  const events = useEventsWindow(family.id, today, upcomingDays);
  // Only needed when the coming days are empty: then the next event may be further away.
  const board =
    events.data !== undefined ? buildDashboard(events.data, today, now, userId, !carer) : undefined;
  const nothingSoon = board !== undefined && board.next === null && board.upcoming.length === 0;
  const later = useNextEvent(family.id, nothingSoon && carer);
  const names = new Map(members.data?.map((member) => [member.userId, member.displayName]));
  const mayEdit = canEditEvents(family);

  // How the elders are today is between them and the adults: a child is not part of it.
  const checkIns = useFamilyCheckIns(family.id, family.kind !== 'child');
  const elders =
    carer && members.data !== undefined && checkIns.data !== undefined
      ? eldersToday(members.data, checkIns.data, now)
      : [];
  const checkInError =
    checkIns.isError && checkIns.data === undefined ? (
      <InlineMessage tone="error">{t(`errors.${toAppErrorCode(checkIns.error)}`)}</InlineMessage>
    ) : null;
  const hasElders = members.data?.some((member) => member.kind === 'elder') ?? false;
  const wellbeing =
    carer && hasElders && (elders.length > 0 || checkInError !== null) ? (
      <Section title={t('checkIn.family.title')}>
        {checkInError ?? (
          <FamilyCheckIns
            elders={elders}
            onOpen={(memberId) =>
              router.push({ pathname: '/member/[userId]', params: { userId: memberId } })
            }
          />
        )}
      </Section>
    ) : null;

  // The medicines the family keeps for its children and elders. An adult sees how
  // today goes for each, and is asked about a child's dose when its time comes.
  const medications = useMedications(family.id);
  const intakes = useIntakes(family.id);
  const openMedication = () => router.push('/medication');
  const people =
    carer &&
    members.data !== undefined &&
    medications.data !== undefined &&
    intakes.data !== undefined
      ? medicationBoard(members.data, medications.data, intakes.data, now)
      : [];
  const medication =
    people.length > 0 ? (
      <Section
        title={t('medication.family.title')}
        action={{ label: t('medication.family.seeAll'), onPress: openMedication }}
      >
        {canWriteMedication(family)
          ? people
              .filter((person) => answeredBy(person.member.kind) === 'adults')
              .flatMap((person) =>
                person.today
                  .filter((intake) => awaitsAnswer(intake, now))
                  .map((intake) => (
                    <IntakeCard
                      key={intake.id}
                      intake={intake}
                      audience="family"
                      personName={person.member.displayName}
                      medications={person.medications}
                    />
                  )),
              )
          : null}
        <ToBuyCard
          items={familyToBuy(people, now)}
          audience="family"
          mayRestock={canWriteMedication(family)}
        />
        <FamilyMedication
          people={people}
          onOpen={(memberId) =>
            router.push({ pathname: '/member/[userId]', params: { userId: memberId } })
          }
        />
      </Section>
    ) : null;

  const openEvent = (event: FamilyEvent) =>
    router.push({ pathname: '/event/[eventId]', params: { eventId: event.id } });
  const addEvent = () => router.push({ pathname: '/event/new', params: { day: dayKey(today) } });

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

        <CustodyToday family={family} />

        {/* A dose that is due comes before everything else on the page. */}
        {!carer && medications.data !== undefined && intakes.data !== undefined ? (
          <OwnMedicationHome
            userId={userId}
            kind={family.kind}
            medications={medications.data}
            intakes={intakes.data}
            now={now}
            onOpen={openMedication}
          />
        ) : null}

        {family.kind === 'elder'
          ? (checkInError ??
            (checkIns.data !== undefined ? (
              <OwnCheckInCard
                familyId={family.id}
                familyName={family.name}
                checkIn={checkIns.data.find((checkIn) => checkIn.userId === userId)}
                now={now}
              />
            ) : null))
          : null}

        {events.isPending ? (
          <HomeSkeleton />
        ) : events.isError ? (
          <ErrorState
            error={events.error}
            retrying={events.isFetching}
            onRetry={() => void events.refetch()}
          />
        ) : board === undefined ? null : (
          <Board
            board={board}
            later={later.data ?? null}
            today={today}
            now={now}
            names={names}
            mayEdit={mayEdit}
            carer={carer}
            userId={userId}
            wellbeing={
              <>
                {wellbeing}
                {medication}
              </>
            }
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
  now,
  names,
  mayEdit,
  carer,
  userId,
  wellbeing,
  onOpen,
  onAdd,
  onSeeCalendar,
}: {
  board: ReturnType<typeof buildDashboard>;
  /** The next event when it is beyond the coming days. */
  later: FamilyEvent | null;
  today: CalendarDay;
  now: Date;
  names: ReadonlyMap<string, string>;
  mayEdit: boolean;
  /** An adult: shown what the whole family has pending, not only their own day. */
  carer: boolean;
  userId: string;
  /** For an adult: how the elders said they are today, and the family's medication. */
  wellbeing: ReactNode;
  onOpen: (event: FamilyEvent) => void;
  onAdd: () => void;
  onSeeCalendar: () => void;
}) {
  const { t, i18n } = useTranslation();
  // One arrival for the whole page: the day first, then what waits, then the rest.
  const entrance = useEntrance(3, true);
  const tomorrow = addDays(today, 1);
  const dayText = (day: CalendarDay) =>
    isSameDay(day, today)
      ? t('calendar.today')
      : isSameDay(day, tomorrow)
        ? t('home.tomorrow')
        : formatDayLong(day, i18n.language);

  return (
    <>
      <Animated.View style={entrance.rise(0, 16)}>
        <TodayCard
          event={board.next ?? board.upcoming[0]?.events[0] ?? later}
          isToday={board.next !== null}
          today={today}
          now={now}
          names={names}
          mayTakeCharge={mayEdit && carer}
          companionOf={carer ? undefined : userId}
          onOpen={onOpen}
          onAdd={mayEdit ? onAdd : undefined}
        />
      </Animated.View>

      {carer ? (
        <Animated.View style={[styles.stats, entrance.rise(1, 16)]}>
          <Stat
            label={t('home.stats.toAnswer')}
            count={board.toAnswer.length}
            icon="chatbubble-ellipses-outline"
            tone={{ gradient: 'sage', text: 'brand' }}
          />
          <Stat
            label={t('home.stats.unassigned')}
            count={board.unassigned.length}
            icon="hand-left-outline"
            tone={{ gradient: 'warm', text: 'warning' }}
          />
        </Animated.View>
      ) : null}

      <Animated.View style={[styles.sections, entrance.rise(2, 16)]}>
        {wellbeing}

        {board.toAnswer.length > 0 ? (
          <Section title={t('home.toAnswerTitle')}>
            {board.toAnswer.map((event) => (
              <AnswerCard
                key={event.id}
                event={event}
                today={today}
                dayText={dayText(eventSpan(event).first)}
                onOpen={() => onOpen(event)}
              />
            ))}
          </Section>
        ) : null}

        {board.unassigned.length > 0 ? (
          <Section title={t('home.unassignedTitle')}>
            {board.unassigned.map((event) => (
              <View key={event.id} style={styles.answerCard}>
                <EventHeader
                  event={event}
                  today={today}
                  dayText={dayText(eventSpan(event).first)}
                  onOpen={() => onOpen(event)}
                />
                {mayEdit ? (
                  <View style={styles.underText}>
                    <TakeChargeButton event={event} />
                  </View>
                ) : null}
              </View>
            ))}
          </Section>
        ) : null}

        {board.alsoToday.length > 0 ? (
          <Section title={t('home.alsoToday')}>
            <AgendaCard
              day={today}
              today={today}
              showDate={false}
              events={board.alsoToday}
              names={names}
              plain={!carer}
              onOpen={onOpen}
            />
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
              <AgendaCard
                key={dayKey(day)}
                day={day}
                today={today}
                dayText={dayText(day)}
                events={events}
                names={names}
                plain={!carer}
                onOpen={onOpen}
              />
            ))
          )}
        </Section>
      </Animated.View>
    </>
  );
}

/**
 * A count that matters at a glance. Toned while something waits; at zero it steps
 * back and shows a check, so "nothing to do" reads as good news and not as a gap.
 */
function Stat({
  label,
  count,
  icon,
  tone,
}: {
  label: string;
  count: number;
  icon: ComponentProps<typeof Ionicons>['name'];
  tone: { gradient: GradientToken; text: ColorToken };
}) {
  const { t } = useTranslation();
  const active = count > 0;
  return (
    <View
      accessible
      accessibilityLabel={t('home.stats.label', { label, count })}
      style={[styles.stat, active && { backgroundImage: gradients[tone.gradient] }]}
    >
      <View style={styles.statTop}>
        <View style={[styles.statIcon, !active && styles.statIconQuiet]}>
          <Ionicons
            name={active ? icon : 'checkmark'}
            size={18}
            color={active ? colors[tone.text] : colors.textSecondary}
          />
        </View>
        <AppText variant="display" color={active ? tone.text : 'textSecondary'}>
          {count}
        </AppText>
      </View>
      <AppText variant="label" color={active ? 'text' : 'textSecondary'}>
        {label}
      </AppText>
    </View>
  );
}

/**
 * The top of a card about one event: its date as a tile, its name and its hours.
 * Pressing it opens the event; whatever can be done about it sits underneath.
 */
function EventHeader({
  event,
  today,
  dayText,
  onOpen,
}: {
  event: FamilyEvent;
  today: CalendarDay;
  dayText: string;
  onOpen: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { first } = eventSpan(event);
  const time = agendaTimeText(agendaTime(event, first, i18n.language), t);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('home.cardLabel', { title: event.title, day: dayText, time })}
      onPress={onOpen}
      style={({ pressed }) => [styles.header, pressed && styles.headerPressed]}
    >
      <DateTile day={first} today={today} />
      <View style={styles.headerText}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {event.title}
        </AppText>
        <View style={styles.headerFact}>
          <Ionicons name="time-outline" size={14} color={colors.brand} />
          <AppText variant="caption" color="textSecondary">
            {time}
          </AppText>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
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
        <View style={styles.sectionMark} />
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
            <Ionicons name="arrow-forward" size={16} color={colors.brand} />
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
  today,
  dayText,
  onOpen,
}: {
  event: FamilyEvent;
  today: CalendarDay;
  dayText: string;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const respond = useRespondToEvent(event.familyId, event.id);
  const confirmAnswer = useAnswerFeedback(event);

  return (
    <View style={styles.answerCard}>
      <EventHeader event={event} today={today} dayText={dayText} onOpen={onOpen} />
      <View style={styles.answers}>
        {attendanceAnswers.map((answer) => (
          <Pressable
            key={answer}
            accessibilityRole="button"
            disabled={respond.isPending}
            onPress={() => respond.mutate(answer, { onSuccess: () => confirmAnswer(answer) })}
            style={({ pressed }) => [
              styles.answer,
              answer === 'going' && styles.answerMain,
              pressed && (answer === 'going' ? styles.answerMainPressed : styles.answerPressed),
              respond.isPending && styles.answerBusy,
            ]}
          >
            {answer === 'going' ? (
              <Ionicons name="checkmark" size={16} color={colors.textOnBrand} />
            ) : null}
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
    <View style={styles.family}>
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
              <AvatarPhoto path={member.avatarPath} />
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

  stats: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stat: {
    flex: 1,
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  statIconQuiet: {
    backgroundColor: colors.surfaceMuted,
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
  sectionMark: {
    width: 4,
    height: 20,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radii.md,
  },
  quiet: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surfaceMuted,
  },
  quietText: {
    textAlign: 'center',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.lg,
  },
  headerPressed: {
    opacity: 0.6,
  },
  headerText: {
    flex: 1,
    gap: spacing.xxs,
  },
  headerFact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  /** Starts where the text of the header starts, past the date tile. */
  underText: {
    paddingLeft: dateTileWidth + spacing.md,
  },

  answerCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  answers: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  answer: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  answerPressed: {
    backgroundColor: colors.border,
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
    padding: spacing.md,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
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
    overflow: 'hidden',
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
