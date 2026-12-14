import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, minTouchTarget, radii, shadows, spacing, useDisplayScale } from '@/theme';

import { IntakeCard } from './intake-card';
import type { MemberKind } from '@/features/families/types';

import {
  answeredBy,
  awaitsAnswer,
  intakesToday,
  ownToBuy,
  summarize,
  type Intake,
  type Medication,
} from './medication-model';
import { summaryText } from './medication-text';
import { ToBuyCard } from './to-buy-card';

/**
 * What a child or an elder sees on Home about their own medication. An elder gets a
 * card for each time that has come and waits for their answer, and one for what they
 * have run out of and have to buy; a child is not asked, the adults are. Both get one
 * quiet line that leads to the rest. Nothing at all for
 * someone with no medicines.
 */
export function OwnMedicationHome({
  userId,
  kind,
  medications,
  intakes,
  now,
  onOpen,
}: {
  userId: string;
  kind: MemberKind;
  medications: readonly Medication[];
  intakes: readonly Intake[];
  now: Date;
  onOpen: () => void;
}) {
  const { t, i18n } = useTranslation();
  const scale = useDisplayScale();
  const own = medications.filter((medication) => medication.userId === userId);
  if (own.length === 0) {
    return null;
  }
  const today = intakesToday(intakes, userId, now);
  const self = answeredBy(kind) === 'self';
  const waiting = self ? today.filter((intake) => awaitsAnswer(intake, now)) : [];

  return (
    <>
      {waiting.map((intake) => (
        <IntakeCard key={intake.id} intake={intake} audience="own" medications={own} />
      ))}
      {self ? <ToBuyCard items={ownToBuy(own, now)} audience="own" mayRestock /> : null}
      <Pressable
        accessibilityRole="button"
        onPress={onOpen}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={[styles.mark, { width: 40 * scale, height: 40 * scale }]}>
          <Ionicons name="medkit-outline" size={20 * scale} color={colors.brand} />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyStrong">{t('medication.own.title')}</AppText>
          <AppText color="textSecondary">
            {summaryText(summarize(today, own, now), 'own', i18n.language, t)}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
});
