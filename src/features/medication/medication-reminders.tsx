import { useQueries } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform } from 'react-native';

import { onBeforeSignOut } from '@/features/auth/auth-repository';
import { useSignedInUser } from '@/features/auth/session-provider';
import { useFamilies } from '@/features/families/use-families';
import { useNotificationPreferences } from '@/features/notifications/use-notifications';
import { usePushPermission } from '@/features/notifications/use-push';
import { getPushToken, replaceLocalReminders } from '@/lib/notifications/device-push';

import { upcomingDoses } from './medication-reminders-model';
import { reportScheduledIntakes } from './medication-repository';
import { intakesQuery, medicationsQuery } from './use-medication';

/** The reminders this component sets carry this kind, so a tap on one can be told apart. */
export const medicationReminderKind = 'medication';

/**
 * Sets an elder's medication reminders on their own phone's clock, so that they ring
 * at their time with no connection and with the app closed. The server's push remains
 * for everything the phone has not set, and the phone tells the server which moments
 * it has, so that it is not rung twice.
 *
 * It renders nothing and lives as long as the signed-in area does. It sets reminders
 * only for the person's own medicines, only where they are an elder (a child's
 * medicine is the adults' to give), and only while they want this news on this phone.
 * They are worked out again whenever the medicines or today's answers change and each
 * time the app comes back to the front; signing out removes them.
 */
export function MedicationReminders() {
  const { t } = useTranslation();
  const { userId } = useSignedInUser();
  const families = useFamilies();
  const preferences = useNotificationPreferences().data;
  const { permission } = usePushPermission();
  // Counts the times the app comes back to the front: the days ahead have moved on.
  const [returns, setReturns] = useState(0);

  const elderIn = (families.data ?? []).filter((family) => family.kind === 'elder');
  const medications = useQueries({ queries: elderIn.map((family) => medicationsQuery(family.id)) });
  const intakes = useQueries({ queries: elderIn.map((family) => intakesQuery(family.id)) });

  const ready =
    families.data !== undefined &&
    preferences !== undefined &&
    permission !== undefined &&
    medications.every((query) => query.data !== undefined) &&
    intakes.every((query) => query.data !== undefined);
  const wanted = permission === 'granted' && preferences?.push === true && preferences.medication;

  const own = medications
    .flatMap((query) => query.data ?? [])
    .filter((medication) => medication.userId === userId);
  const answered = intakes
    .flatMap((query) => query.data ?? [])
    .filter((intake) => intake.userId === userId && intake.status !== null)
    .map((intake) => new Date(intake.dueAt).getTime());

  // Everything the reminders depend on, as text: the effect runs when it changes.
  const plan = JSON.stringify({
    wanted,
    answered,
    medicines: own.map(({ id, times, weekdays, timezone, endsOn }) => ({
      id,
      times,
      weekdays,
      timezone,
      endsOn,
    })),
  });
  const title = t('medication.intake.own.title');
  const body = t('medication.reminderBody');
  const channelName = t('notifications.title');

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setReturns((count) => count + 1);
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    // Until everything is known, what is already set stays as it is.
    if (!ready || Platform.OS === 'web') {
      return;
    }
    const doses = wanted ? upcomingDoses(own, new Set(answered), new Date()) : [];
    void (async () => {
      const set = await replaceLocalReminders(
        medicationReminderKind,
        doses.map((at) => ({ at, title, body })),
        channelName,
      );
      const token = await getPushToken(channelName);
      if (token !== null) {
        // No connection now: the server rings as well, which is the safe side.
        await reportScheduledIntakes(token, set).catch(() => undefined);
      }
    })();
    // `plan` stands for `own`, `answered` and `wanted`, which are new objects each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, plan, returns, title, body, channelName]);

  useEffect(
    () =>
      onBeforeSignOut(() =>
        replaceLocalReminders(medicationReminderKind, [], '').then(() => undefined),
      ),
    [],
  );

  return null;
}
