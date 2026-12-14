import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, InlineMessage, TextField, useFeedback } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { colors, shadows, spacing } from '@/theme';

import { useActiveFamily } from './active-family-provider';
import { canDeleteFamily, confirmsFamilyName } from './permissions';
import type { Family } from './types';
import { useDeleteFamily } from './use-families';

const items = ['events', 'medication', 'location', 'wellbeing', 'custody', 'people'] as const;

/**
 * Deleting a family, for its owner. It cannot be undone and it is everybody's, so the
 * screen says what goes before asking, and asks for the family's name written out.
 */
export function DeleteFamilyScreen() {
  const { activeFamily, families } = useActiveFamily();
  // Kept as it was when the screen opened: once deleted, another family becomes the
  // active one, or none is left, and this screen must not start talking about that.
  const [target] = useState(activeFamily);
  return target !== null ? <DeleteFamily family={target} last={families.length <= 1} /> : null;
}

function DeleteFamily({ family, last }: { family: Family; last: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const remove = useDeleteFamily(family.id);
  const [typed, setTyped] = useState('');

  if (!canDeleteFamily(family.role)) {
    return (
      <Screen scroll hasHeader>
        <InlineMessage tone="info">{t('family.delete.ownerOnly')}</InlineMessage>
      </Screen>
    );
  }

  const confirmed = confirmsFamilyName(typed, family.name);

  return (
    <Screen
      scroll
      hasHeader
      footer={
        <>
          {remove.isError ? (
            <InlineMessage tone="error">
              {t(`errors.${toAppErrorCode(remove.error)}`)}
            </InlineMessage>
          ) : null}
          <Button
            label={t('family.delete.confirm')}
            variant="destructive"
            loading={remove.isPending}
            disabled={!confirmed}
            onPress={() =>
              remove.mutate(typed, {
                onSuccess: () => {
                  // To Home of a family that is left. With none left, the app goes back
                  // to its start by itself, since there is no Home to show.
                  if (!last) {
                    router.dismissTo('/');
                  }
                  feedback.notify(t('family.delete.done'));
                },
              })
            }
          />
        </>
      }
    >
      <View style={styles.sections}>
        <View style={styles.text}>
          <AppText variant="title">{t('family.delete.heading', { family: family.name })}</AppText>
          <AppText color="textSecondary">{t('family.delete.body')}</AppText>
        </View>

        <View style={styles.block}>
          <AppText variant="heading" accessibilityRole="header">
            {t('family.delete.goes')}
          </AppText>
          <View style={styles.card}>
            {items.map((item) => (
              <View key={item} style={styles.item}>
                <Ionicons name="close-circle" size={20} color={colors.error} style={styles.icon} />
                <AppText style={styles.fill}>{t(`family.delete.items.${item}`)}</AppText>
              </View>
            ))}
          </View>
          <AppText variant="caption" color="textSecondary">
            {t('family.delete.stays')}
          </AppText>
        </View>

        <TextField
          label={t('family.delete.confirmLabel')}
          helper={t('family.delete.confirmHelper', { family: family.name })}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="sentences"
          autoCorrect={false}
          returnKeyType="done"
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  text: {
    gap: spacing.xs,
  },
  block: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  icon: {
    marginTop: 2,
  },
  fill: {
    flex: 1,
  },
});
