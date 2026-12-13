import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import {
  AppText,
  Button,
  ErrorState,
  InlineMessage,
  LoadingState,
  TextField,
  useFeedback,
} from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { toAppErrorCode } from '@/lib/errors';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import { validateDisplayName } from '@/lib/validation/rules';
import { colors, gradients, radii, shadows, spacing } from '@/theme';

import type { Profile } from './profile-repository';
import { useProfile, useUpdateProfile } from './use-profile';

/** Where the person changes how the people of their families see them. */
export function EditProfileScreen() {
  const { t } = useTranslation();
  const profile = useProfile();

  if (profile.data === undefined) {
    return (
      <Screen scroll hasHeader>
        {profile.isError ? (
          <ErrorState
            message={t(`errors.${toAppErrorCode(profile.error)}`)}
            retryLabel={t('common.retry')}
            onRetry={() => void profile.refetch()}
          />
        ) : (
          <LoadingState label={t('common.loading')} />
        )}
      </Screen>
    );
  }
  return <EditProfile profile={profile.data} />;
}

function EditProfile({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const { email } = useSignedInUser();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const save = useUpdateProfile();

  const issue = validateDisplayName(displayName);
  const changed = displayName.trim() !== profile.displayName;

  function handleSave() {
    if (issue !== null || !changed) {
      return;
    }
    save.mutate(
      { displayName },
      {
        onSuccess: () => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/account');
          }
          feedback.notify(t('account.nameSaved'));
        },
      },
    );
  }

  return (
    <Screen
      scroll
      hasHeader
      footer={
        <>
          {save.isError ? (
            <InlineMessage tone="error">{t(`errors.${toAppErrorCode(save.error)}`)}</InlineMessage>
          ) : null}
          <Button
            label={t('common.save')}
            icon="checkmark"
            disabled={!changed || issue !== null}
            loading={save.isPending}
            onPress={handleSave}
          />
        </>
      }
    >
      <View style={styles.sections}>
        {/* The initial changes as the name is written, the way others will see it. */}
        <View style={styles.face} importantForAccessibility="no-hide-descendants" aria-hidden>
          <AppText variant="display" color="textOnBrand">
            {displayName.trim().charAt(0).toLocaleUpperCase() || '·'}
          </AppText>
        </View>

        <View style={styles.card}>
          <TextField
            label={t('account.name')}
            helper={t('account.nameHelper')}
            value={displayName}
            onChangeText={(value) => {
              setDisplayName(value);
              save.reset();
            }}
            error={changed ? fieldIssueMessage(t, issue) : undefined}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="done"
            onSubmitEditing={handleSave}
          />
        </View>

        {email !== null ? (
          <View style={styles.card}>
            <AppText variant="caption" color="textSecondary">
              {t('account.email')}
            </AppText>
            <AppText variant="bodyStrong">{email}</AppText>
            <AppText variant="caption" color="textSecondary">
              {t('account.emailHelper')}
            </AppText>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  face: {
    alignSelf: 'center',
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.brand,
    backgroundImage: gradients.brand,
    boxShadow: shadows.raised,
  },
  card: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
});
