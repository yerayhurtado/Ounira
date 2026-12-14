import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, InlineMessage, useFeedback } from '@/components/ui';
import { formatTime } from '@/features/events/event-format';
import { toAppErrorCode } from '@/lib/errors';
import { colors, minTouchTarget, radii, shadows, spacing, useDisplayScale } from '@/theme';

import type { Intake, IntakeStatus, Medication } from './medication-model';
import { useAnswerIntake, useSetMedicationStock } from './use-medication';

export type IntakeCardProps = {
  intake: Intake;
  /**
   * Who is holding the phone: the person who takes it (`own`), or an adult answering
   * for a child (`family`), who is then shown whose medicine it is.
   */
  audience: 'own' | 'family';
  personName?: string;
  /** The person's medicines as they are now, to know which have run out. */
  medications: readonly Medication[];
};

/**
 * What is shown when it is time: what to take and how much, and the question "has it
 * been taken?". Everything due at that time is on one card. One tap answers, and the
 * card then leaves. Next to each medicine one can say it has run out. An elder is
 * asked about their own; for a child, the adults are.
 */
export function IntakeCard({ intake, audience, personName, medications }: IntakeCardProps) {
  const { t, i18n } = useTranslation();
  const feedback = useFeedback();
  const scale = useDisplayScale();
  const answer = useAnswerIntake();
  const stock = useSetMedicationStock();
  const time = formatTime(new Date(intake.dueAt), i18n.language);
  const words = `medication.intake.${audience}` as const;

  function say(status: IntakeStatus) {
    answer.mutate(
      { id: intake.id, status },
      {
        onSuccess: () =>
          feedback.notify(
            t('medication.intake.noted'),
            status === 'skipped' && audience === 'own'
              ? t('medication.intake.familyCanSee')
              : undefined,
          ),
      },
    );
  }

  const error = answer.error ?? stock.error;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.mark, { width: 44 * scale, height: 44 * scale }]}>
          <Ionicons name="medkit-outline" size={22 * scale} color={colors.brand} />
        </View>
        <View style={styles.fill}>
          <AppText variant="heading" accessibilityRole="header">
            {t(`${words}.title`, { name: personName })}
          </AppText>
          <AppText color="textSecondary">{t('medication.intake.at', { time })}</AppText>
        </View>
      </View>

      <View style={styles.items}>
        {intake.items.map((item) => {
          const medication = medications.find((other) => other.id === item.id);
          const out = medication !== undefined && medication.outOfStockAt !== null;
          return (
            <View key={item.id} style={styles.item}>
              <View style={styles.fill}>
                <AppText variant="bodyStrong">{item.name}</AppText>
                <AppText color="textSecondary">{item.dose}</AppText>
              </View>
              {out ? (
                <AppText variant="label" color="warning" style={styles.outText}>
                  {t('medication.out')}
                </AppText>
              ) : medication !== undefined ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`${words}.ranOutOf`, { name: item.name })}
                  disabled={stock.isPending}
                  onPress={() =>
                    stock.mutate(
                      { id: item.id, out: true },
                      {
                        onSuccess: () =>
                          feedback.notify(
                            t('medication.intake.noted'),
                            audience === 'own' ? t('medication.intake.familyCanSee') : undefined,
                          ),
                      },
                    )
                  }
                  hitSlop={spacing.sm}
                  style={({ pressed }) => [styles.ranOut, pressed && styles.pressed]}
                >
                  <AppText variant="label" color="brand" style={styles.link}>
                    {t(`${words}.ranOut`)}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>

      {error !== null ? (
        <InlineMessage tone="error">{t(`errors.${toAppErrorCode(error)}`)}</InlineMessage>
      ) : null}
      <View style={styles.actions}>
        <Button
          icon="checkmark"
          label={t(`${words}.taken`)}
          loading={answer.isPending && answer.variables.status === 'taken'}
          disabled={answer.isPending}
          onPress={() => say('taken')}
        />
        <Button
          variant="secondary"
          label={t(`${words}.skipped`)}
          loading={answer.isPending && answer.variables.status === 'skipped'}
          disabled={answer.isPending}
          onPress={() => say('skipped')}
        />
      </View>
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
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  fill: {
    flex: 1,
  },
  items: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.surfaceMuted,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  ranOut: {
    justifyContent: 'center',
    minHeight: minTouchTarget,
    maxWidth: '45%',
  },
  outText: {
    maxWidth: '45%',
    textAlign: 'right',
  },
  link: {
    textDecorationLine: 'underline',
    textAlign: 'right',
  },
  pressed: {
    opacity: 0.6,
  },
  actions: {
    gap: spacing.sm,
  },
});
