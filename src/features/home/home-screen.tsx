import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, ErrorState, LoadingState } from '@/components/ui';
import { useProfile } from '@/features/profile/use-profile';
import { toAppErrorCode } from '@/lib/errors';
import { spacing } from '@/theme';

export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile();

  return (
    <Screen scroll>
      {profile.isPending ? (
        <LoadingState label={t('common.loading')} />
      ) : profile.isError ? (
        <ErrorState
          message={t(`errors.${toAppErrorCode(profile.error)}`)}
          retryLabel={t('common.retry')}
          onRetry={() => void profile.refetch()}
        />
      ) : (
        <View style={styles.sections}>
          <AppText variant="display">
            {t('home.greeting', { name: profile.data.displayName })}
          </AppText>
          <Button
            label={t('home.openAccount')}
            variant="secondary"
            onPress={() => router.push('/account')}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
});
