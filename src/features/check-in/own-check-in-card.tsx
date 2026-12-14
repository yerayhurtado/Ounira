import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, InlineMessage, useFeedback } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { colors, minTouchTarget, shadows, spacing, useDisplayScale } from '@/theme';

import { moods, todaysAnswer, type DailyCheckIn, type Mood } from './check-in-model';
import { MoodFace, moodTones } from './mood-face';
import { useAnswerCheckIn, useStartCheckIn } from './use-check-in';

export type OwnCheckInCardProps = {
  familyId: string;
  familyName: string;
  /** The person's own check-in with this family, once they have turned it on. */
  checkIn: DailyCheckIn | undefined;
  now: Date;
};

/**
 * Where an elder says how they are today. It is theirs to turn on, on their own
 * phone, after reading who will see it. One tap answers, and the question then leaves
 * Home until the next day. Stopping altogether is done from the account screen.
 */
export function OwnCheckInCard({ familyId, familyName, checkIn, now }: OwnCheckInCardProps) {
  const { t } = useTranslation();
  const feedback = useFeedback();
  const scale = useDisplayScale();
  const start = useStartCheckIn(familyId);
  const answer = useAnswerCheckIn();

  if (checkIn === undefined) {
    return (
      <View style={styles.card}>
        <View style={styles.head}>
          <MoodFace mood="good" size={40 * scale} color="brand" />
          <AppText variant="heading" accessibilityRole="header" style={styles.fill}>
            {t('checkIn.question')}
          </AppText>
        </View>
        <AppText color="textSecondary">{t('checkIn.own.offBody', { family: familyName })}</AppText>
        {start.isError ? (
          <InlineMessage tone="error">{t(`errors.${toAppErrorCode(start.error)}`)}</InlineMessage>
        ) : null}
        <Button
          label={t('checkIn.own.turnOn')}
          loading={start.isPending}
          onPress={() => {
            start.mutate(undefined, {
              onSuccess: () => feedback.notify(t('checkIn.own.started')),
            });
          }}
        />
      </View>
    );
  }

  // Answered: there is nothing more to ask until tomorrow, and Home is the calmer for it.
  if (todaysAnswer(checkIn, now) !== null) {
    return null;
  }

  // The answer being sent shows as chosen until the screen knows it was taken.
  const sending = answer.isPending ? answer.variables : null;

  function choose(mood: Mood) {
    if (answer.isPending) {
      return;
    }
    answer.mutate(mood, {
      onSuccess: () =>
        feedback.notify(
          t(mood === 'bad' ? 'checkIn.own.thanks' : 'checkIn.own.saved'),
          t(mood === 'bad' ? 'checkIn.own.adultsTold' : 'checkIn.own.savedDetail'),
        ),
    });
  }

  return (
    <View style={styles.card}>
      <AppText variant="heading" accessibilityRole="header">
        {t('checkIn.question')}
      </AppText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('checkIn.question')}
        style={styles.choices}
      >
        {moods.map((mood) => {
          const chosen = sending === mood;
          const tone = moodTones[mood];
          return (
            <Pressable
              key={mood}
              accessibilityRole="radio"
              accessibilityLabel={t(`checkIn.moods.${mood}`)}
              aria-checked={chosen}
              aria-busy={chosen}
              onPress={() => choose(mood)}
              style={({ pressed }) => [
                styles.choice,
                chosen && { backgroundColor: colors[tone.surface], borderColor: colors[tone.text] },
                pressed && !chosen && styles.choicePressed,
              ]}
            >
              <MoodFace
                mood={mood}
                size={44 * scale}
                color={chosen ? tone.text : 'textSecondary'}
              />
              <AppText variant="bodyStrong" color={chosen ? tone.text : 'text'}>
                {t(`checkIn.moods.${mood}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {answer.isError ? (
        <InlineMessage tone="error">{t(`errors.${toAppErrorCode(answer.error)}`)}</InlineMessage>
      ) : (
        <AppText color="textSecondary">{t('checkIn.own.whoSees', { family: familyName })}</AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  fill: {
    flex: 1,
  },
  choices: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  choice: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xs,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  choicePressed: {
    backgroundColor: colors.surfaceMuted,
  },
});
