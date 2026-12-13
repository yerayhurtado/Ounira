import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import type { MemberKind } from './types';

const icons: Record<MemberKind, ComponentProps<typeof Ionicons>['name']> = {
  adult: 'person-outline',
  child: 'happy-outline',
  elder: 'heart-outline',
};

type KindChoiceProps = {
  kind: MemberKind;
  selected: boolean;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/**
 * One kind of member in a list of choices, with what it means spelled out: choosing
 * "child" or "elder" is what makes the family see where that person is. Wrap in a radiogroup.
 */
export function KindChoice({
  kind,
  selected,
  busy = false,
  disabled = false,
  onPress,
}: KindChoiceProps) {
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={t(`kinds.${kind}.label`)}
      accessibilityHint={t(`kinds.${kind}.description`)}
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
      <Ionicons
        name={icons[kind]}
        size={22}
        color={selected ? colors.brand : colors.textSecondary}
      />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{t(`kinds.${kind}.label`)}</AppText>
        <AppText variant="caption" color="textSecondary">
          {t(`kinds.${kind}.description`)}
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
