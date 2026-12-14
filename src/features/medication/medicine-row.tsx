import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, InlineMessage, useFeedback } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { getFirstWeekday } from '@/lib/i18n/device';
import { colors, minTouchTarget, spacing } from '@/theme';

import { hasEnded, type Medication } from './medication-model';
import { dayText, scheduleText } from './medication-text';
import { useSetMedicationStock } from './use-medication';

/**
 * One medicine: what it is, how much and when. An elder can say theirs has run out,
 * and that they have it again once they have bought it; an adult who writes medicines
 * can say both too, and open the medicine to change it.
 */
export function MedicineRow({
  medication,
  maySayOut,
  mayRestock,
  own = false,
  now,
  onEdit,
}: {
  medication: Medication;
  maySayOut: boolean;
  mayRestock: boolean;
  /** Whether the person looking is the one who takes it. */
  own?: boolean;
  now: Date;
  onEdit?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const feedback = useFeedback();
  const stock = useSetMedicationStock();
  // Past its last day it only says so: there is nothing left to buy or to run out.
  const ended = hasEnded(medication, now);
  const out = medication.outOfStockAt !== null && !ended;
  const schedule = scheduleText(medication, i18n.language, getFirstWeekday(), t);
  const setOut = (value: boolean) =>
    stock.mutate(
      { id: medication.id, out: value },
      {
        onSuccess: () =>
          feedback.notify(
            t('medication.intake.noted'),
            own ? t('medication.intake.familyCanSee') : undefined,
          ),
      },
    );

  const text = (
    <View style={styles.fill}>
      <AppText variant="bodyStrong">{medication.name}</AppText>
      <AppText variant="label" color="textSecondary">
        {schedule}
      </AppText>
    </View>
  );

  return (
    <View style={styles.medicine}>
      {onEdit !== undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('medication.edit', { name: medication.name })}
          accessibilityHint={schedule}
          onPress={onEdit}
          style={({ pressed }) => [styles.medicineMain, pressed && styles.pressed]}
        >
          {text}
          <Ionicons name="create-outline" size={20} color={colors.brand} />
        </Pressable>
      ) : (
        <View style={styles.medicineMain}>{text}</View>
      )}

      {ended && medication.endsOn !== null ? (
        <View style={styles.out}>
          <Ionicons name="checkmark-done" size={20} color={colors.textSecondary} />
          <AppText variant="label" color="textSecondary" style={styles.fill}>
            {t('medication.ended', { date: dayText(medication.endsOn, i18n.language) })}
          </AppText>
        </View>
      ) : null}
      {out ? (
        <View style={styles.out}>
          <Ionicons name="alert-circle" size={20} color={colors.warning} />
          <AppText variant="label" color="warning" style={styles.fill}>
            {t('medication.out')}
          </AppText>
        </View>
      ) : null}
      {stock.isError ? (
        <InlineMessage tone="error">{t(`errors.${toAppErrorCode(stock.error)}`)}</InlineMessage>
      ) : null}
      {out && mayRestock ? (
        <Button
          variant="secondary"
          icon="checkmark"
          label={t(own ? 'medication.buy.own.have' : 'medication.buy.family.have')}
          accessibilityHint={medication.name}
          loading={stock.isPending}
          onPress={() => setOut(false)}
        />
      ) : null}
      {!out && !ended && maySayOut ? (
        <Button
          variant="secondary"
          label={t('medication.ranOut')}
          accessibilityHint={medication.name}
          loading={stock.isPending}
          onPress={() => setOut(true)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  medicine: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.surfaceMuted,
  },
  medicineMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
  },
  out: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fill: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
