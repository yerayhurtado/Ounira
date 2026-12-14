import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import {
  AppText,
  BottomSheet,
  Button,
  ConfirmDialog,
  ErrorState,
  InlineMessage,
  SheetOption,
  useFeedback,
} from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { useActiveFamily } from '@/features/families/active-family-provider';
import { useFamilyMembers } from '@/features/families/use-families';
import { toAppErrorCode } from '@/lib/errors';
import { getFirstWeekday } from '@/lib/i18n/device';
import { colors, gradients, radii, shadows, spacing, type ColorToken } from '@/theme';

import { eventWhen, whenText } from './event-format';
import { repeatText } from './event-repeat-model';
import { canChangeEvent, canTakeCharge, isCarer } from './permissions';
import { TakeChargeButton } from './take-charge-button';
import {
  attendanceAnswers,
  type AttendanceStatus,
  type EventParticipant,
  type FamilyEvent,
} from './types';
import { useAnswerFeedback } from './use-answer-feedback';
import {
  useDeleteEvent,
  useDeleteEventSeries,
  useEvent,
  useEventSeries,
  useRespondToEvent,
} from './use-events';
import { EventDetailSkeleton, PeopleSkeleton } from './event-skeletons';
import { AvatarPhoto } from '@/features/profile/avatar-photo';

type IconName = ComponentProps<typeof Ionicons>['name'];

const statusLook: Record<AttendanceStatus, { icon: IconName; color: ColorToken }> = {
  going: { icon: 'checkmark-circle', color: 'success' },
  maybe: { icon: 'help-circle', color: 'warning' },
  not_going: { icon: 'close-circle', color: 'error' },
  pending: { icon: 'ellipse-outline', color: 'textSecondary' },
};

export function EventDetailScreen({ eventId }: { eventId: string }) {
  const event = useEvent(eventId);

  return (
    <Screen scroll hasHeader>
      {event.isPending ? (
        <EventDetailSkeleton />
      ) : event.isError ? (
        <ErrorState
          error={event.error}
          retrying={event.isFetching}
          onRetry={() => void event.refetch()}
        />
      ) : (
        <EventDetail event={event.data} />
      )}
    </Screen>
  );
}

function EventDetail({ event }: { event: FamilyEvent }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { userId } = useSignedInUser();
  const { families } = useActiveFamily();
  const members = useFamilyMembers(event.familyId);
  const respond = useRespondToEvent(event.familyId, event.id);
  const remove = useDeleteEvent(event.familyId, event.id);
  const feedback = useFeedback();
  const confirmAnswer = useAnswerFeedback(event);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // One time of a repeating event: changing or removing asks whether this one or all.
  const series = useEventSeries(event.seriesId);
  const removeSeries = useDeleteEventSeries(event.familyId, event.seriesId ?? '');
  const [asking, setAsking] = useState<'edit' | 'delete' | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);

  // The role that counts is the one held in the event's own family, which may not be
  // the family currently on screen.
  const membership = families.find((family) => family.id === event.familyId);
  const mayEdit = canChangeEvent(event, membership, userId);
  const carer = isCarer(membership);
  const nobodyInCharge = !event.participants.some((participant) => participant.isResponsible);

  const names = new Map(members.data?.map((member) => [member.userId, member.displayName]));
  const photos = new Map(members.data?.map((member) => [member.userId, member.avatarPath]));
  const people = event.participants
    .filter((participant) => names.has(participant.userId))
    .sort(
      (a, b) =>
        Number(b.isResponsible) - Number(a.isResponsible) ||
        (names.get(a.userId) ?? '').localeCompare(names.get(b.userId) ?? ''),
    );
  const mine = event.participants.find((participant) => participant.userId === userId);
  // The whole of a repeating event is offered to whoever may change it: an adult any
  // of the family's, an elder the ones they wrote.
  const wholeSeries =
    mayEdit && series.data != null && (carer || series.data.createdBy === userId)
      ? series.data
      : null;
  const afterRemoving = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/calendar');
    }
  };

  return (
    <View style={styles.sections}>
      <View style={styles.summary}>
        <AppText variant="display">{event.title}</AppText>
        <Fact icon="time-outline">{whenText(eventWhen(event, i18n.language), t)}</Fact>
        {event.seriesId !== null ? (
          <Fact icon="repeat-outline">
            {series.data != null
              ? repeatText(
                  { every: series.data.everyWeeks, weekdays: series.data.weekdays },
                  i18n.language,
                  getFirstWeekday(),
                  t,
                )
              : t('events.repeat.repeats')}
          </Fact>
        ) : null}
        {event.locationLabel !== null ? (
          <Fact icon="location-outline">{event.locationLabel}</Fact>
        ) : null}
        {event.description !== null ? (
          <AppText color="textSecondary" style={styles.description}>
            {event.description}
          </AppText>
        ) : null}
      </View>

      {/* The gap that matters most, with its fix next to it. */}
      {nobodyInCharge && carer ? (
        <View style={styles.unowned}>
          <View style={styles.unownedMark}>
            <Ionicons name="alert" size={18} color={colors.warning} />
          </View>
          <View style={styles.unownedText}>
            <AppText variant="bodyStrong">{t('events.takeCharge.title')}</AppText>
            {canTakeCharge(event, membership) ? (
              <>
                <AppText variant="caption" color="textSecondary">
                  {t('events.takeCharge.body')}
                </AppText>
                <View style={styles.unownedAction}>
                  <TakeChargeButton event={event} tone="white" />
                </View>
              </>
            ) : null}
          </View>
        </View>
      ) : null}

      {mine !== undefined && carer ? (
        <View style={styles.section}>
          <AppText variant="heading">{t('events.answer.title')}</AppText>
          <View style={styles.answers}>
            {attendanceAnswers.map((answer) => (
              <View key={answer} style={styles.answer}>
                <Button
                  label={t(`events.answer.${answer}`)}
                  variant={mine.status === answer ? 'primary' : 'secondary'}
                  selected={mine.status === answer}
                  loading={respond.isPending && respond.variables === answer}
                  disabled={respond.isPending}
                  onPress={() =>
                    respond.mutate(answer, {
                      // Answering is what the person came for. Back to where they
                      // were, which may be the list of news with the next one waiting,
                      // or to Home when the event was opened from outside the app. The
                      // confirmation plays over that screen.
                      onSuccess: () => {
                        if (router.canGoBack()) {
                          router.back();
                        } else {
                          router.replace('/');
                        }
                        confirmAnswer(answer);
                      },
                    })
                  }
                />
              </View>
            ))}
          </View>
          {respond.isError ? (
            <InlineMessage tone="error">
              {t(`errors.${toAppErrorCode(respond.error)}`)}
            </InlineMessage>
          ) : null}
        </View>
      ) : null}

      <View style={styles.section}>
        <AppText variant="heading">{t('events.people')}</AppText>
        {members.isPending ? (
          <PeopleSkeleton />
        ) : people.length === 0 ? (
          <AppText color="textSecondary">{t('events.noPeople')}</AppText>
        ) : (
          <View style={styles.people}>
            {people.map((participant, index) => (
              <Person
                key={participant.userId}
                participant={participant}
                name={names.get(participant.userId) ?? ''}
                avatarPath={photos.get(participant.userId) ?? null}
                isSelf={participant.userId === userId}
                first={index === 0}
              />
            ))}
          </View>
        )}
      </View>

      {mayEdit ? (
        <View style={styles.actions}>
          <Button
            label={t('events.edit')}
            variant="secondary"
            onPress={() => {
              if (wholeSeries !== null) {
                setAsking('edit');
              } else {
                router.push({ pathname: '/event/[eventId]/edit', params: { eventId: event.id } });
              }
            }}
          />
          <Button
            label={t('events.delete.action')}
            variant="destructiveQuiet"
            onPress={() => {
              remove.reset();
              removeSeries.reset();
              if (wholeSeries !== null) {
                setAsking('delete');
              } else {
                setConfirmingDelete(true);
              }
            }}
          />
        </View>
      ) : null}

      <ConfirmDialog
        visible={confirmingDelete}
        title={t('events.delete.title')}
        message={t('events.delete.message')}
        confirmLabel={t('events.delete.confirm')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={remove.isPending}
        error={remove.isError ? t(`errors.${toAppErrorCode(remove.error)}`) : undefined}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: () => {
              setConfirmingDelete(false);
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace('/calendar');
              }
              feedback.notify(t('events.done.deleted'));
            },
          })
        }
        onCancel={() => setConfirmingDelete(false)}
      />

      <BottomSheet
        visible={asking !== null}
        title={t(asking === 'delete' ? 'events.repeat.deleteWhich' : 'events.repeat.editWhich')}
        closeLabel={t('common.close')}
        onClose={() => setAsking(null)}
      >
        <SheetOption
          icon="today-outline"
          label={t('events.repeat.onlyThis')}
          hint={t(
            asking === 'delete' ? 'events.repeat.onlyThisDeleteHint' : 'events.repeat.onlyThisHint',
          )}
          onPress={() => {
            const wanted = asking;
            setAsking(null);
            if (wanted === 'delete') {
              setConfirmingDelete(true);
            } else {
              router.push({ pathname: '/event/[eventId]/edit', params: { eventId: event.id } });
            }
          }}
        />
        <SheetOption
          icon="repeat-outline"
          label={t('events.repeat.all')}
          hint={t(asking === 'delete' ? 'events.repeat.allDeleteHint' : 'events.repeat.allHint')}
          onPress={() => {
            const wanted = asking;
            setAsking(null);
            if (wanted === 'delete') {
              setDeletingAll(true);
            } else if (wholeSeries !== null) {
              router.push({
                pathname: '/event/series/[seriesId]',
                params: { seriesId: wholeSeries.id },
              });
            }
          }}
        />
      </BottomSheet>

      <ConfirmDialog
        visible={deletingAll}
        title={t('events.repeat.deleteAllTitle')}
        message={t('events.repeat.deleteAllMessage')}
        confirmLabel={t('events.delete.confirm')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={removeSeries.isPending}
        error={removeSeries.isError ? t(`errors.${toAppErrorCode(removeSeries.error)}`) : undefined}
        onConfirm={() =>
          removeSeries.mutate(undefined, {
            onSuccess: () => {
              setDeletingAll(false);
              afterRemoving();
              feedback.notify(t('events.done.seriesDeleted'));
            },
          })
        }
        onCancel={() => setDeletingAll(false)}
      />
    </View>
  );
}

function Fact({ icon, children }: { icon: IconName; children: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={20} color={colors.brand} style={styles.factIcon} />
      <AppText style={styles.factText}>{children}</AppText>
    </View>
  );
}

function Person({
  participant,
  name,
  avatarPath,
  isSelf,
  first,
}: {
  participant: EventParticipant;
  name: string;
  avatarPath: string | null;
  isSelf: boolean;
  first: boolean;
}) {
  const { t } = useTranslation();
  const shownName = isSelf ? t('family.memberYou', { name }) : name;
  const status = t(`events.status.${participant.status}`);
  const look = statusLook[participant.status];

  return (
    <View
      accessible
      accessibilityLabel={t(
        participant.isResponsible
          ? 'events.participantResponsibleLabel'
          : 'events.participantLabel',
        { name: shownName, status },
      )}
      style={[styles.person, !first && styles.personDivider]}
    >
      <View style={styles.initial}>
        <AppText variant="bodyStrong" color="brand">
          {name.trim().charAt(0).toLocaleUpperCase()}
        </AppText>
        <AvatarPhoto path={avatarPath} />
      </View>
      <View style={styles.personText}>
        <AppText variant="bodyStrong">{shownName}</AppText>
        {participant.isResponsible ? (
          <View style={styles.tag}>
            <AppText variant="caption" color="brand">
              {t('events.responsibleTag')}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.status}>
        <Ionicons name={look.icon} size={18} color={colors[look.color]} />
        <AppText variant="caption" color="textSecondary">
          {status}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  unowned: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 24,
    backgroundColor: colors.warningSurface,
    backgroundImage: gradients.warm,
  },
  unownedMark: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  unownedText: {
    flex: 1,
    gap: spacing.xxs,
    // Centres a lone title against the round mark.
    minHeight: 36,
    justifyContent: 'center',
  },
  unownedAction: {
    marginTop: spacing.sm,
  },
  sections: {
    gap: spacing.xxl,
  },
  summary: {
    gap: spacing.md,
  },
  description: {
    marginTop: spacing.xs,
  },
  fact: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  factIcon: {
    // Sits on the first line of the text beside it.
    marginTop: 2,
  },
  factText: {
    flex: 1,
  },
  section: {
    gap: spacing.md,
  },
  answers: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  answer: {
    flex: 1,
  },
  people: {
    borderRadius: 24,
    boxShadow: shadows.card,
    backgroundColor: colors.surface,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  personDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  initial: {
    overflow: 'hidden',
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceBrandSubtle,
  },
  personText: {
    flex: 1,
    alignItems: 'flex-start',
    gap: spacing.xxs,
  },
  tag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  actions: {
    gap: spacing.sm,
  },
});
