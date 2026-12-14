import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, InlineMessage, useFeedback } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { spacing } from '@/theme';

import { useRequiredActiveFamily } from './active-family-provider';
import { CareChoices } from './care-choices';
import { canRenameFamily } from './permissions';
import { useSetFamilyCare } from './use-families';

/** Who the family looks after, said again by whoever manages it. */
export function FamilyCareScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const family = useRequiredActiveFamily();
  const save = useSetFamilyCare(family.id);
  const [caresFor, setCaresFor] = useState(family.caresFor);
  const mayChange = canRenameFamily(family.role);
  const unchanged =
    caresFor.length === family.caresFor.length &&
    caresFor.every((kind) => family.caresFor.includes(kind));

  return (
    <Screen
      scroll
      hasHeader
      footer={
        mayChange ? (
          <>
            {save.isError ? (
              <InlineMessage tone="error">
                {t(`errors.${toAppErrorCode(save.error)}`)}
              </InlineMessage>
            ) : null}
            <Button
              label={t('common.save')}
              loading={save.isPending}
              disabled={unchanged}
              onPress={() =>
                save.mutate(caresFor, {
                  onSuccess: () => {
                    router.back();
                    feedback.notify(t('care.saved'));
                  },
                })
              }
            />
          </>
        ) : undefined
      }
    >
      <View style={styles.sections}>
        <View style={styles.text}>
          <AppText variant="title">{t('care.question')}</AppText>
          <AppText color="textSecondary">{t('care.helper')}</AppText>
        </View>
        <CareChoices
          value={caresFor}
          disabled={!mayChange || save.isPending}
          onChange={setCaresFor}
        />
        {!mayChange ? <InlineMessage tone="info">{t('care.onlyManagers')}</InlineMessage> : null}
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
});
