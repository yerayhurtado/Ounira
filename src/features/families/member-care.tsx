import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, InlineMessage } from '@/components/ui';
import { eldersToday } from '@/features/check-in/check-in-model';
import { MoodFace, moodTones } from '@/features/check-in/mood-face';
import { useFamilyCheckIns } from '@/features/check-in/use-check-in';
import { localDay } from '@/features/events/calendar-dates';
import { eventWhen, formatTime, whenText } from '@/features/events/event-format';
import type { FamilyEvent } from '@/features/events/types';
import { useEventsWindow } from '@/features/events/use-events';
import { freshness, isPaused } from '@/features/location/location-model';
import { updatedText } from '@/features/location/location-text';
import { useFamilyShares } from '@/features/location/use-location';
import { useNow } from '@/features/location/use-now';
import { IntakeCard } from '@/features/medication/intake-card';
import {
  answeredBy,
  awaitsAnswer,
  canWriteMedication,
  intakesToday,
  ownToBuy,
} from '@/features/medication/medication-model';
import { TodayIntakes } from '@/features/medication/medication-parts';
import { MedicineRow } from '@/features/medication/medicine-row';
import { ToBuyCard } from '@/features/medication/to-buy-card';
import { useIntakes, useMedications } from '@/features/medication/use-medication';
import { toAppErrorCode } from '@/lib/errors';
import { colors, minTouchTarget, shadows, spacing, useDisplayScale } from '@/theme';

import type { Family, FamilyMember } from './types';

/** How many days ahead a person's events are shown, and how many of them at most. */
const daysAhead = 7;
const eventsShown = 4;

/** The events a person is in that have not ended, soonest first. */
export function eventsOf(events: readonly FamilyEvent[], userId: string, now: Date): FamilyEvent[] {
  return events
    .filter(
      (event) =>
        new Date(event.endsAt) > now &&
        event.participants.some((participant) => participant.userId === userId),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * What an adult of the family is shown about one person, in one place: how an elder
 * said they are today, the medication of a child or an elder (what was taken today,
 * what is still to come, what they take and what has run out), where they are, and the
 * events they are in. Each part reads what the database lets this adult read; nothing
 * here widens it.
 */
export function MemberCare({ family, member }: { family: Family; member: FamilyMember }) {
  const lookedAfter = member.kind !== 'adult';
  return (
    <>
      {member.kind === 'elder' ? <CheckInToday family={family} member={member} /> : null}
      {lookedAfter ? <MedicationToday family={family} member={member} /> : null}
      {lookedAfter ? <WhereTheyAre family={family} member={member} /> : null}
      <ComingEvents family={family} member={member} />
    </>
  );
}

type PartProps = { family: Family; member: FamilyMember };

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function Failure({ error }: { error: unknown }) {
  const { t } = useTranslation();
  return <InlineMessage tone="error">{t(`errors.${toAppErrorCode(error)}`)}</InlineMessage>;
}

function CheckInToday({ family, member }: PartProps) {
  const { t, i18n } = useTranslation();
  const scale = useDisplayScale();
  const now = useNow(true);
  const checkIns = useFamilyCheckIns(family.id, true);
  const today =
    checkIns.data !== undefined ? eldersToday([member], checkIns.data, now)[0] : undefined;

  return (
    <Card title={t('member.care.checkIn')}>
      {checkIns.isError && checkIns.data === undefined ? (
        <Failure error={checkIns.error} />
      ) : today === undefined ? null : today.state === 'off' || today.state === 'waiting' ? (
        <AppText color="textSecondary">{t(`checkIn.family.${today.state}`)}</AppText>
      ) : (
        <View style={styles.mood} accessible>
          <MoodFace mood={today.state} size={40 * scale} />
          <AppText variant="bodyStrong" color={moodTones[today.state].text} style={styles.fill}>
            {t('checkIn.family.said', {
              mood: t(`checkIn.moods.${today.state}`),
              time: formatTime(new Date(today.answeredAt ?? ''), i18n.language),
            })}
          </AppText>
        </View>
      )}
    </Card>
  );
}

function MedicationToday({ family, member }: PartProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const now = useNow(true);
  const medications = useMedications(family.id);
  const intakes = useIntakes(family.id);
  const mayWrite = canWriteMedication(family);

  const failure =
    medications.isError && medications.data === undefined
      ? medications.error
      : intakes.isError && intakes.data === undefined
        ? intakes.error
        : null;
  if (failure !== null) {
    return (
      <Card title={t('medication.title')}>
        <Failure error={failure} />
      </Card>
    );
  }
  if (medications.data === undefined || intakes.data === undefined) {
    return null;
  }

  const own = medications.data.filter((medication) => medication.userId === member.userId);
  const today = intakesToday(intakes.data, member.userId, now);
  const add = (
    <Button
      variant="secondary"
      icon="add"
      label={t('medication.add')}
      onPress={() =>
        router.push({ pathname: '/medication/new', params: { userId: member.userId } })
      }
    />
  );

  return (
    <>
      {/* A child's medicine is the adults' to give: what is due is asked here too. */}
      {mayWrite && answeredBy(member.kind) === 'adults'
        ? today
            .filter((intake) => awaitsAnswer(intake, now))
            .map((intake) => (
              <IntakeCard
                key={intake.id}
                intake={intake}
                audience="family"
                personName={member.displayName}
                medications={own}
              />
            ))
        : null}
      <ToBuyCard items={ownToBuy(own, now)} audience="family" mayRestock={mayWrite} />
      <Card title={t('medication.title')}>
        {own.length === 0 ? (
          <AppText color="textSecondary">{t('member.care.noMedicines')}</AppText>
        ) : (
          <>
            <View style={styles.block}>
              <AppText variant="label" color="textSecondary">
                {t('medication.today')}
              </AppText>
              {today.length > 0 ? (
                <TodayIntakes intakes={today} now={now} />
              ) : (
                <AppText color="textSecondary">{t('medication.nothingToday')}</AppText>
              )}
            </View>
            <View style={styles.block}>
              <AppText variant="label" color="textSecondary">
                {t('medication.medicines')}
              </AppText>
              {own.map((medication) => (
                <MedicineRow
                  key={medication.id}
                  medication={medication}
                  maySayOut={mayWrite}
                  mayRestock={mayWrite}
                  now={now}
                  onEdit={
                    mayWrite
                      ? () =>
                          router.push({
                            pathname: '/medication/[medicationId]',
                            params: { medicationId: medication.id },
                          })
                      : undefined
                  }
                />
              ))}
            </View>
          </>
        )}
        {mayWrite ? add : null}
      </Card>
    </>
  );
}

function WhereTheyAre({ family, member }: PartProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const now = useNow(true);
  const shares = useFamilyShares(family.id, true);
  const share = shares.data?.find((item) => item.userId === member.userId);
  const position = share?.position ?? null;
  const age = position !== null ? freshness(position, now) : null;

  return (
    <Card title={t('member.care.location')}>
      {shares.isError && shares.data === undefined ? (
        <Failure error={shares.error} />
      ) : shares.data === undefined ? null : position === null ? (
        <AppText color="textSecondary">
          {share === undefined
            ? t('location.member.off')
            : isPaused(share)
              ? t('location.member.paused')
              : t('location.member.waiting')}
        </AppText>
      ) : (
        <>
          <AppText
            variant="bodyStrong"
            color={age === 'live' ? 'brand' : age === 'silent' ? 'warning' : 'text'}
          >
            {updatedText(position.recordedAt, now, t)}
          </AppText>
          {age === 'silent' ? (
            <AppText variant="caption" color="textSecondary">
              {t('location.member.silentHint')}
            </AppText>
          ) : null}
          <Button
            variant="secondary"
            icon="map-outline"
            label={t('location.member.openMap')}
            accessibilityHint={member.displayName}
            onPress={() =>
              router.push({ pathname: '/location-map', params: { person: member.userId } })
            }
          />
        </>
      )}
    </Card>
  );
}

function ComingEvents({ family, member }: PartProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const now = useNow(true);
  const [today] = useState(() => localDay(new Date()));
  const events = useEventsWindow(family.id, today, daysAhead);
  const theirs = events.data !== undefined ? eventsOf(events.data, member.userId, now) : undefined;

  return (
    <Card title={t('member.care.events')}>
      {events.isError && events.data === undefined ? (
        <Failure error={events.error} />
      ) : theirs === undefined ? null : theirs.length === 0 ? (
        <AppText color="textSecondary">{t('member.care.noEvents', { days: daysAhead })}</AppText>
      ) : (
        <View style={styles.events}>
          {theirs.slice(0, eventsShown).map((event) => {
            const when = whenText(eventWhen(event, i18n.language), t);
            return (
              <Pressable
                key={event.id}
                accessibilityRole="button"
                accessibilityLabel={event.title}
                accessibilityHint={when}
                onPress={() =>
                  router.push({ pathname: '/event/[eventId]', params: { eventId: event.id } })
                }
                style={({ pressed }) => [styles.event, pressed && styles.pressed]}
              >
                <Ionicons name="calendar-outline" size={20} color={colors.brand} />
                <View style={styles.fill}>
                  <AppText variant="bodyStrong" numberOfLines={2}>
                    {event.title}
                  </AppText>
                  <AppText variant="label" color="textSecondary">
                    {when}
                  </AppText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
              </Pressable>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  fill: {
    flex: 1,
  },
  block: {
    gap: spacing.sm,
  },
  mood: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  events: {
    gap: spacing.xs,
  },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
});
