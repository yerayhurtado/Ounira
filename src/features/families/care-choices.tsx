import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { careKinds, type CareKind } from './types';

const icons: Record<CareKind, ComponentProps<typeof Ionicons>['name']> = {
  children: 'happy-outline',
  elders: 'heart-outline',
  shared_custody: 'swap-horizontal-outline',
};

type CareChoicesProps = {
  value: readonly CareKind[];
  disabled?: boolean;
  onChange: (value: CareKind[]) => void;
};

/**
 * Who the family looks after. Any of them can be marked, several at once or none: a
 * family is not asked to be of one kind.
 */
export function CareChoices({ value, disabled = false, onChange }: CareChoicesProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.card}>
      {careKinds.map((kind, index) => {
        const selected = value.includes(kind);
        return (
          <Pressable
            key={kind}
            accessibilityRole="checkbox"
            accessibilityLabel={t(`care.${kind}.label`)}
            accessibilityHint={t(`care.${kind}.description`)}
            aria-checked={selected}
            aria-disabled={disabled}
            disabled={disabled}
            onPress={() =>
              onChange(
                careKinds.filter((other) => (other === kind ? !selected : value.includes(other))),
              )
            }
            style={({ pressed }) => [
              styles.choice,
              index > 0 && styles.divider,
              index === 0 && styles.first,
              index === careKinds.length - 1 && styles.last,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={icons[kind]}
              size={22}
              color={selected ? colors.brand : colors.textSecondary}
            />
            <View style={styles.text}>
              <AppText variant="bodyStrong">{t(`care.${kind}.label`)}</AppText>
              <AppText variant="caption" color="textSecondary">
                {t(`care.${kind}.description`)}
              </AppText>
            </View>
            <View style={[styles.mark, selected && styles.markOn]}>
              {selected ? <Ionicons name="checkmark" size={16} color={colors.textOnBrand} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const cardRadius = 24;

const styles = StyleSheet.create({
  card: {
    borderRadius: cardRadius,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  first: {
    borderTopLeftRadius: cardRadius,
    borderTopRightRadius: cardRadius,
  },
  last: {
    borderBottomLeftRadius: cardRadius,
    borderBottomRightRadius: cardRadius,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  mark: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  markOn: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
  },
});
