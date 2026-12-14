import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText } from '@/components/ui';
import { spacing } from '@/theme';

import { useActiveFamily } from './active-family-provider';
import { CareChoices } from './care-choices';
import { FamilyNameForm } from './family-name-form';
import type { CareKind } from './types';
import { useCreateFamily } from './use-families';

export function CreateFamilyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { selectFamily } = useActiveFamily();
  const createFamily = useCreateFamily();
  const [caresFor, setCaresFor] = useState<CareKind[]>([]);

  return (
    <Screen scroll hasHeader>
      <View style={styles.sections}>
        <AppText color="textSecondary">{t('families.create.body')}</AppText>
        <FamilyNameForm
          helper={t('families.create.nameHelper')}
          submitLabel={t('families.create.submit')}
          pending={createFamily.isPending}
          error={createFamily.error}
          onSubmit={(name) =>
            createFamily.mutate(
              { name, caresFor },
              {
                onSuccess: (familyId) => {
                  // The new family becomes the one on screen, whichever was active before.
                  selectFamily(familyId);
                  router.dismissTo('/');
                },
              },
            )
          }
        >
          <View style={styles.question}>
            <View style={styles.questionText}>
              <AppText variant="heading" accessibilityRole="header">
                {t('care.question')}
              </AppText>
              <AppText variant="caption" color="textSecondary">
                {t('care.helper')}
              </AppText>
            </View>
            <CareChoices
              value={caresFor}
              disabled={createFamily.isPending}
              onChange={setCaresFor}
            />
          </View>
        </FamilyNameForm>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  question: {
    gap: spacing.md,
  },
  questionText: {
    gap: spacing.xxs,
  },
});
