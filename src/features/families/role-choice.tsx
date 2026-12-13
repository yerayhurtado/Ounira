import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import type { FamilyRole } from './types';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

type RoleChoiceProps = {
  role: FamilyRole;
  selected: boolean;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** One role in a list of choices, with what it allows spelled out. Wrap in a radiogroup. */
export function RoleChoice({
  role,
  selected,
  busy = false,
  disabled = false,
  onPress,
}: RoleChoiceProps) {
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={t(`roles.${role}.label`)}
      accessibilityHint={t(`roles.${role}.description`)}
      aria-checked={selected}
      aria-disabled={disabled}
      aria-busy={busy}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.text}>
        <AppText variant="bodyStrong">{t(`roles.${role}.label`)}</AppText>
        <AppText variant="caption" color="textSecondary">
          {t(`roles.${role}.description`)}
        </AppText>
      </View>
      {busy ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={selected ? colors.brand : colors.borderStrong}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choice: {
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
  selected: {
    borderColor: colors.brand,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
});
