import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button } from '@/components/ui';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import { useActiveFamily } from './active-family-provider';

/** Every family the person belongs to. Choosing one makes it the family on screen. */
export function FamiliesListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { families, activeFamily, selectFamily } = useActiveFamily();

  return (
    <Screen scroll hasHeader>
      <View style={styles.sections}>
        <View accessibilityRole="radiogroup" style={styles.list}>
          {families.map((family) => {
            const selected = family.id === activeFamily?.id;
            return (
              <Pressable
                key={family.id}
                accessibilityRole="radio"
                aria-checked={selected}
                onPress={() => {
                  selectFamily(family.id);
                  router.back();
                }}
                style={({ pressed }) => [
                  styles.row,
                  selected && styles.rowSelected,
                  pressed && styles.rowPressed,
                ]}
              >
                <View style={styles.rowText}>
                  <AppText variant="bodyStrong">{family.name}</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {t('family.yourRole', { role: t(`roles.${family.role}.label`) })}
                  </AppText>
                </View>
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={selected ? colors.brand : colors.borderStrong}
                />
              </Pressable>
            );
          })}
        </View>
        <View style={styles.actions}>
          <Button
            label={t('families.list.createAnother')}
            variant="secondary"
            onPress={() => router.push('/create-family')}
          />
          <Button
            label={t('invitations.join.entry')}
            variant="secondary"
            onPress={() => router.push('/join-family')}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  list: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowSelected: {
    borderColor: colors.brand,
  },
  rowPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  rowText: {
    flex: 1,
    gap: spacing.xxs,
  },
});
