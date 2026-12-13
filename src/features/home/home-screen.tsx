import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, ErrorState, LoadingState } from '@/components/ui';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { FamilyTopBar } from '@/features/families/family-top-bar';
import { canManageInvitations } from '@/features/families/permissions';
import { useFamilyMembers } from '@/features/families/use-families';
import { useProfile } from '@/features/profile/use-profile';
import { toAppErrorCode } from '@/lib/errors';
import { colors, radii, spacing } from '@/theme';

export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useProfile();
  const family = useRequiredActiveFamily();
  const members = useFamilyMembers(family.id);

  return (
    <Screen scroll>
      <FamilyTopBar />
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
          <View style={styles.card}>
            <View style={styles.cardText}>
              <AppText variant="heading">
                {members.data !== undefined
                  ? t('home.memberCount', { count: members.data.length })
                  : family.name}
              </AppText>
              <AppText color="textSecondary">
                {t('family.yourRole', { role: t(`roles.${family.role}.label`) })}
              </AppText>
            </View>
            <View style={styles.cardActions}>
              {canManageInvitations(family.role) ? (
                <Button label={t('invitations.invite')} onPress={() => router.push('/invite')} />
              ) : null}
              <Button
                label={t('home.viewFamily')}
                variant="secondary"
                onPress={() => router.navigate('/family')}
              />
            </View>
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  card: {
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardText: {
    gap: spacing.xs,
  },
  cardActions: {
    gap: spacing.sm,
  },
});
