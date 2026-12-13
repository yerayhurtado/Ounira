import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText, useFeedback } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { colors, radii, spacing } from '@/theme';

import type { FamilyEvent } from './types';
import { useTakeEventCharge } from './use-events';

/**
 * "I'll take it": one tap puts the signed-in person in charge of an event nobody is
 * responsible for, right where the gap is noticed. No opening the event, no editing.
 *
 * Shown only where `canTakeCharge` says so; the database decides whether it is allowed.
 */
export function TakeChargeButton({
  event,
  tone = 'sage',
  stretch = false,
}: {
  event: FamilyEvent;
  /** `white` where the button sits on a tinted or colored surface. */
  tone?: 'sage' | 'white';
  /** Fills the width it is given instead of hugging its label. */
  stretch?: boolean;
}) {
  const { t } = useTranslation();
  const feedback = useFeedback();
  const take = useTakeEventCharge(event.familyId, event.id);

  return (
    <View style={[styles.container, stretch && styles.stretch]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('events.takeCharge.label', { title: event.title })}
        accessibilityState={{ busy: take.isPending, disabled: take.isPending }}
        disabled={take.isPending}
        // The pill is compact so it fits inside a card; the touch area is not.
        hitSlop={spacing.xs}
        onPress={() =>
          take.mutate(undefined, {
            onSuccess: () => feedback.notify(t('events.takeCharge.done')),
          })
        }
        style={({ pressed }) => [
          styles.button,
          tone === 'white' && styles.white,
          stretch && styles.stretch,
          pressed && styles.pressed,
        ]}
      >
        {take.isPending ? (
          <ActivityIndicator size="small" color={colors.brand} />
        ) : (
          <Ionicons name="hand-left-outline" size={16} color={colors.brand} />
        )}
        <AppText variant="label" color="brand">
          {t('events.takeCharge.action')}
        </AppText>
      </Pressable>
      {take.isError ? (
        <AppText variant="caption" color="error" accessibilityRole="alert">
          {t(`errors.${toAppErrorCode(take.error)}`)}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  white: {
    backgroundColor: colors.surface,
  },
  stretch: {
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.border,
  },
});
