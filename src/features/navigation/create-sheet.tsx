import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BottomSheet, SheetOption } from '@/components/ui';
import { spacing } from '@/theme';

export type CreateSheetProps = {
  visible: boolean;
  /** Leave undefined when the person's role cannot add events: the option is then not offered. */
  onEvent?: () => void;
  /** Leave undefined when the person cannot write medicines: the option is then not offered. */
  onMedication?: () => void;
  /** Leave undefined when the person's role cannot invite: the option is then not offered. */
  onInvite?: () => void;
  onClose: () => void;
};

/**
 * What the middle button of the tab bar opens: the things a person can add to the
 * family. Only what their role allows is offered.
 */
export function CreateSheet({
  visible,
  onEvent,
  onMedication,
  onInvite,
  onClose,
}: CreateSheetProps) {
  const { t } = useTranslation();

  return (
    <BottomSheet
      visible={visible}
      title={t('create.title')}
      closeLabel={t('common.close')}
      onClose={onClose}
    >
      <View style={styles.options}>
        {onEvent !== undefined ? (
          <SheetOption
            icon="calendar-outline"
            label={t('create.event')}
            hint={t('create.eventHint')}
            onPress={onEvent}
          />
        ) : null}
        {onMedication !== undefined ? (
          <SheetOption
            icon="medkit-outline"
            label={t('create.medication')}
            hint={t('create.medicationHint')}
            onPress={onMedication}
          />
        ) : null}
        {onInvite !== undefined ? (
          <SheetOption
            icon="person-add-outline"
            label={t('create.invite')}
            hint={t('create.inviteHint')}
            onPress={onInvite}
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  options: {
    gap: spacing.sm,
  },
});
