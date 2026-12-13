import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, SheetOption } from '@/components/ui';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import type { Family } from './types';

export type FamilySwitcherSheetProps = {
  visible: boolean;
  families: Family[];
  activeFamilyId: string | null;
  onSelect: (familyId: string) => void;
  onCreate: () => void;
  onJoin: () => void;
  onClose: () => void;
};

/**
 * Opens from the family name at the top of every tab: the families the person
 * belongs to, with the one on screen marked, and the two ways to get another.
 */
export function FamilySwitcherSheet({
  visible,
  families,
  activeFamilyId,
  onSelect,
  onCreate,
  onJoin,
  onClose,
}: FamilySwitcherSheetProps) {
  const { t } = useTranslation();

  return (
    <BottomSheet
      visible={visible}
      title={t('families.list.title')}
      closeLabel={t('common.close')}
      onClose={onClose}
    >
      {/* Only the list scrolls, so the two actions below stay in reach with many families. */}
      <ScrollView style={styles.scroller} contentContainerStyle={styles.list} bounces={false}>
        <View accessibilityRole="radiogroup" style={styles.list}>
          {families.map((family) => {
            const selected = family.id === activeFamilyId;
            return (
              <Pressable
                key={family.id}
                accessibilityRole="radio"
                aria-checked={selected}
                onPress={() => onSelect(family.id)}
                style={({ pressed }) => [
                  styles.family,
                  selected && styles.familySelected,
                  pressed && styles.familyPressed,
                ]}
              >
                <View
                  style={[styles.initial, selected && styles.initialSelected]}
                  importantForAccessibility="no"
                  accessibilityElementsHidden
                >
                  <AppText variant="bodyStrong" color={selected ? 'textOnBrand' : 'brand'}>
                    {family.name.trim().charAt(0).toLocaleUpperCase()}
                  </AppText>
                </View>
                <View style={styles.familyText}>
                  <AppText variant="bodyStrong" numberOfLines={1}>
                    {family.name}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {t('family.yourRole', { role: t(`roles.${family.role}.label`) })}
                  </AppText>
                </View>
                {selected ? (
                  <Ionicons name="checkmark-circle" size={24} color={colors.brand} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={styles.actions}>
        <SheetOption icon="add" label={t('families.list.createAnother')} onPress={onCreate} />
        <SheetOption icon="enter-outline" label={t('invitations.join.entry')} onPress={onJoin} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroller: {
    flexGrow: 0,
    flexShrink: 1,
  },
  list: {
    gap: spacing.sm,
  },
  family: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  familySelected: {
    borderColor: colors.brand,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  familyPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  initial: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceBrandSubtle,
  },
  initialSelected: {
    backgroundColor: colors.brand,
  },
  familyText: {
    flex: 1,
    gap: spacing.xxs,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
  },
});
