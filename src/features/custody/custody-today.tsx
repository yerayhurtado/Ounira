import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { localDay } from '@/features/events/calendar-dates';
import type { Family } from '@/features/families/types';
import { useFamilyMembers } from '@/features/families/use-families';
import { colors, minTouchTarget, shadows, spacing } from '@/theme';

import { custodianOn } from './custody-model';
import { canSeeCustody } from './custody-permissions';
import { useCustody } from './use-custody';

/**
 * Who has the children today, for the adults of a family that shares custody. It is
 * also the way into the whole pattern. Nothing is drawn for anybody else, or until
 * it is known.
 */
export function CustodyToday({ family }: { family: Family }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { userId } = useSignedInUser();
  const shown = canSeeCustody(family);
  const custody = useCustody(family.id, shown);
  const members = useFamilyMembers(family.id);
  const [today] = useState(() => localDay(new Date()));

  if (!shown || !custody.isSuccess) {
    return null;
  }

  const who = custody.data !== null ? custodianOn(custody.data, today) : null;
  const adult = members.data?.find((member) => member.userId === who && member.kind === 'adult');
  const text =
    custody.data === null
      ? t('custody.today.unwritten')
      : adult === undefined
        ? t('custody.today.nobody')
        : adult.userId === userId
          ? t('custody.today.you')
          : t('custody.today.with', { name: adult.displayName });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityHint={t('custody.today.hint')}
      onPress={() => router.push('/custody')}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Ionicons name="swap-horizontal-outline" size={22} color={colors.brand} />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{text}</AppText>
        <AppText variant="caption" color="textSecondary">
          {t('custody.today.caption')}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
});
