import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText } from '@/components/ui';
import { spacing } from '@/theme';

import { useActiveFamily } from './active-family-provider';
import { FamilyNameForm } from './family-name-form';
import { useCreateFamily } from './use-families';

export function CreateFamilyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { selectFamily } = useActiveFamily();
  const createFamily = useCreateFamily();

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
            createFamily.mutate(name, {
              onSuccess: (familyId) => {
                // The new family becomes the one on screen, whichever was active before.
                selectFamily(familyId);
                router.dismissTo('/');
              },
            })
          }
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
});
