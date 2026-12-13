import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components/ui';
import { useEntrance } from '@/lib/motion/entrance';
import { colors, maxContentWidth, minTouchTarget, radii, spacing } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type CreateSheetProps = {
  visible: boolean;
  /** Leave undefined when the person's role cannot invite: the option is then not offered. */
  onInvite?: () => void;
  onClose: () => void;
};

/**
 * What the middle button of the tab bar opens: the things a person can add to the
 * family. Events and tasks are not built yet, so they are listed as coming, not faked.
 */
export function CreateSheet({ visible, onInvite, onClose }: CreateSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible ? <SheetBody onInvite={onInvite} onClose={onClose} /> : null}
    </Modal>
  );
}

function SheetBody({ onInvite, onClose }: Omit<CreateSheetProps, 'visible'>) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const entrance = useEntrance(1, true);

  return (
    <View style={styles.layer}>
      <Pressable
        style={[StyleSheet.absoluteFill, styles.backdrop]}
        onPress={onClose}
        accessible={false}
        importantForAccessibility="no"
      />
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) },
          entrance.lift(0, 48),
        ]}
      >
        <AppText variant="title" accessibilityRole="header">
          {t('create.title')}
        </AppText>
        <View style={styles.options}>
          <Option icon="calendar-outline" label={t('create.event')} hint={t('create.eventHint')} />
          <Option icon="checkbox-outline" label={t('create.task')} hint={t('create.taskHint')} />
          {onInvite !== undefined ? (
            <Option
              icon="person-add-outline"
              label={t('create.invite')}
              hint={t('create.inviteHint')}
              onPress={onInvite}
            />
          ) : null}
        </View>
        <Button label={t('common.close')} variant="tertiary" onPress={onClose} />
      </Animated.View>
    </View>
  );
}

/** Without `onPress` the option is shown as coming soon and cannot be pressed. */
function Option({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: IconName;
  label: string;
  hint: string;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const available = onPress !== undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={available ? label : `${label}. ${t('create.soon')}`}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !available }}
      disabled={!available}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
    >
      <View style={[styles.optionIcon, !available && styles.optionIconMuted]}>
        <Ionicons name={icon} size={22} color={available ? colors.brand : colors.textSecondary} />
      </View>
      <View style={styles.optionText}>
        <AppText variant="heading" color={available ? 'text' : 'textSecondary'}>
          {label}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {hint}
        </AppText>
      </View>
      {available ? (
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      ) : (
        <View style={styles.soon}>
          <AppText variant="caption" color="textSecondary">
            {t('create.soon')}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    backgroundColor: colors.scrim,
  },
  sheet: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    gap: spacing.lg,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.background,
  },
  options: {
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionPressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceBrandSubtle,
  },
  optionIconMuted: {
    backgroundColor: colors.surfaceMuted,
  },
  optionText: {
    flex: 1,
    gap: spacing.xxs,
  },
  soon: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
});
