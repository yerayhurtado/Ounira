import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button } from '@/components/ui';
import { spacing } from '@/theme';

/** Where a person without any family lands: after signing up, or after leaving their last one. */
export function OnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen scroll>
      <View style={styles.sections}>
        <View style={styles.intro}>
          <AppText variant="display">{t('families.onboarding.title')}</AppText>
          <AppText color="textSecondary">{t('families.onboarding.body')}</AppText>
        </View>
        <View style={styles.actions}>
          <Button
            label={t('families.onboarding.create')}
            onPress={() => router.push('/create-family')}
          />
          <Button
            label={t('invitations.join.entry')}
            variant="secondary"
            onPress={() => router.push('/join-family')}
          />
          <Button
            label={t('home.openAccount')}
            variant="tertiary"
            onPress={() => router.push('/account')}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    paddingTop: spacing.xxxl,
    gap: spacing.xxl,
  },
  intro: {
    gap: spacing.md,
  },
  actions: {
    gap: spacing.sm,
  },
});
