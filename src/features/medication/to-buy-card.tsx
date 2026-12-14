import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, InlineMessage, useFeedback } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { colors, minTouchTarget, radii, shadows, spacing, useDisplayScale } from '@/theme';

import type { ToBuy } from './medication-model';
import { useSetMedicationStock } from './use-medication';

export type ToBuyCardProps = {
  items: readonly ToBuy[];
  /**
   * Who is holding the phone: the elder whose medicines these are (`own`), or an adult
   * of the family (`family`), who is then shown whose each one is.
   */
  audience: 'own' | 'family';
  /** Whether this person may say there is some again. */
  mayRestock: boolean;
};

/**
 * What has run out and is to be bought. It stays until someone says there is some
 * again: the elder of their own medicines, or an adult who writes medicines. Nothing
 * at all when nothing is missing.
 */
export function ToBuyCard({ items, audience, mayRestock }: ToBuyCardProps) {
  const { t } = useTranslation();
  const feedback = useFeedback();
  const scale = useDisplayScale();
  const stock = useSetMedicationStock();
  const words = `medication.buy.${audience}` as const;

  if (items.length === 0) {
    return null;
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.mark, { width: 44 * scale, height: 44 * scale }]}>
          <Ionicons name="cart-outline" size={22 * scale} color={colors.warning} />
        </View>
        <View style={styles.fill}>
          <AppText variant="heading" accessibilityRole="header">
            {t(`${words}.title`)}
          </AppText>
          <AppText color="textSecondary">{t(`${words}.body`)}</AppText>
        </View>
      </View>

      <View style={styles.items}>
        {items.map(({ medication, personName }) => (
          <View key={medication.id} style={styles.item}>
            <View style={styles.fill}>
              <AppText variant="bodyStrong">{medication.name}</AppText>
              {personName !== undefined ? (
                <AppText variant="label" color="textSecondary">
                  {t('medication.buy.family.for', { name: personName })}
                </AppText>
              ) : null}
            </View>
            {mayRestock ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(`${words}.haveOf`, { name: medication.name })}
                disabled={stock.isPending}
                onPress={() =>
                  stock.mutate(
                    { id: medication.id, out: false },
                    {
                      onSuccess: () =>
                        feedback.notify(
                          t('medication.intake.noted'),
                          audience === 'own' ? t('medication.intake.familyCanSee') : undefined,
                        ),
                    },
                  )
                }
                style={({ pressed }) => [styles.have, pressed && styles.pressed]}
              >
                <Ionicons name="checkmark" size={18 * scale} color={colors.brand} />
                <AppText variant="label" color="brand">
                  {t(`${words}.have`)}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>

      {stock.isError ? (
        <InlineMessage tone="error">{t(`errors.${toAppErrorCode(stock.error)}`)}</InlineMessage>
      ) : null}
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
    backgroundColor: colors.surfaceMuted,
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
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  have: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.brand,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
