import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import { useRequiredActiveFamily } from './active-family-provider';

/**
 * Sits at the top of every tab: which family is being shown, a way to switch,
 * and the way into the person's own account.
 */
export function FamilyTopBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const family = useRequiredActiveFamily();

  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('families.switcher.label', { name: family.name })}
        accessibilityHint={t('families.switcher.hint')}
        onPress={() => router.push('/families')}
        style={({ pressed }) => [styles.switcher, pressed && styles.pressed]}
      >
        <AppText variant="heading" numberOfLines={1} style={styles.name}>
          {family.name}
        </AppText>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.openAccount')}
        onPress={() => router.push('/account')}
        style={({ pressed }) => [styles.account, pressed && styles.pressed]}
      >
        <Ionicons name="person-circle-outline" size={30} color={colors.brand} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    // Pulls the touch areas out so their content lines up with the page margin.
    marginHorizontal: -spacing.sm,
    marginBottom: spacing.lg,
  },
  switcher: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  name: {
    flexShrink: 1,
  },
  account: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
