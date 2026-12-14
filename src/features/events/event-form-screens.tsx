import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/screen';
import { ErrorState, InlineMessage, useFeedback } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import {
  useActiveFamily,
  useRequiredActiveFamily,
} from '@/features/families/active-family-provider';
import type { FamilyMember } from '@/features/families/types';
import { useFamilyMembers } from '@/features/families/use-families';

import { eventSpan, localDay, parseDayKey } from './calendar-dates';
import { requestCalendarDay } from './calendar-focus';
import { EventForm } from './event-form';
import { eventWhen, whenText } from './event-format';
import { formFromEvent, newEventForm } from './event-form-model';
import { canChangeEvent, canEditEvents } from './permissions';
import type { FamilyEvent } from './types';
import { useCreateEvent, useEvent, useUpdateEvent } from './use-events';
import { EventFormSkeleton } from './event-skeletons';

/** Creating an event in the active family, on the given day when one was chosen. */
/** Closes a screen that was opened over another, or goes to the calendar when it was opened by link. */
function leave(router: ReturnType<typeof useRouter>) {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/calendar');
  }
}

export function NewEventScreen({ day }: { day?: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const family = useRequiredActiveFamily();
  const { userId } = useSignedInUser();
  const members = useFamilyMembers(family.id);
  const create = useCreateEvent(family.id);
  const [initial] = useState(() => {
    const now = new Date();
    return newEventForm((day !== undefined ? parseDayKey(day) : null) ?? localDay(now), now, {
      userId,
      kind: family.kind,
    });
  });

  if (canEditEvents(family) && members.isSuccess) {
    return (
      <EventForm
        initial={initial}
        members={members.data}
        userId={userId}
        submitLabel={t('events.form.create')}
        submitIcon="add-circle-outline"
        pending={create.isPending}
        error={create.error}
        autoFocusTitle
        onSubmit={(draft) =>
          create.mutate(draft, {
            // Back to where the person was, where the new event now shows, with the
            // confirmation playing over it. Nobody is left on a screen they did not ask for.
            onSuccess: () => {
              requestCalendarDay(eventSpan(draft).first);
              leave(router);
              feedback.celebrate(
                t('events.done.created'),
                whenText(eventWhen(draft, i18n.language), t),
              );
            },
          })
        }
      />
    );
  }

  return (
    <Screen scroll hasHeader>
      {!canEditEvents(family) ? (
        <InlineMessage tone="info">{t('events.form.viewerNotice')}</InlineMessage>
      ) : members.isError ? (
        <ErrorState
          error={members.error}
          retrying={members.isFetching}
          onRetry={() => void members.refetch()}
        />
      ) : (
        <EventFormSkeleton />
      )}
    </Screen>
  );
}

export function EditEventScreen({ eventId }: { eventId: string }) {
  const event = useEvent(eventId);

  if (event.isSuccess) {
    return <EditEvent event={event.data} />;
  }
  return (
    <Screen scroll hasHeader>
      {event.isError ? (
        <ErrorState
          error={event.error}
          retrying={event.isFetching}
          onRetry={() => void event.refetch()}
        />
      ) : (
        <EventFormSkeleton />
      )}
    </Screen>
  );
}

function EditEvent({ event }: { event: FamilyEvent }) {
  const { t } = useTranslation();
  const { userId } = useSignedInUser();
  const { families } = useActiveFamily();
  const members = useFamilyMembers(event.familyId);

  const membership = families.find((family) => family.id === event.familyId);
  const mayEdit = canChangeEvent(event, membership, userId);

  if (mayEdit && members.isSuccess) {
    return <EditEventForm event={event} members={members.data} userId={userId} />;
  }

  return (
    <Screen scroll hasHeader>
      {!mayEdit ? (
        <InlineMessage tone="info">{t('events.form.viewerNotice')}</InlineMessage>
      ) : members.isError ? (
        <ErrorState
          error={members.error}
          retrying={members.isFetching}
          onRetry={() => void members.refetch()}
        />
      ) : (
        <EventFormSkeleton />
      )}
    </Screen>
  );
}

/** The form itself, once the family's people are known: who an event is for depends on them. */
function EditEventForm({
  event,
  members,
  userId,
}: {
  event: FamilyEvent;
  members: FamilyMember[];
  userId: string;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const update = useUpdateEvent(event.familyId, event.id);
  // The form starts from the event as it was when the screen opened. A refresh in the
  // background must not overwrite what the person is typing.
  const [initial] = useState(() => formFromEvent(event, members));

  return (
    <EventForm
      initial={initial}
      members={members}
      userId={userId}
      submitLabel={t('events.form.save')}
      submitIcon="checkmark"
      pending={update.isPending}
      error={update.error}
      warnWhenPeriodChanges={event.participants.some(
        (participant) => participant.status !== 'pending',
      )}
      onSubmit={(draft) =>
        update.mutate(draft, {
          onSuccess: () => {
            leave(router);
            feedback.notify(t('events.done.updated'));
          },
        })
      }
    />
  );
}
