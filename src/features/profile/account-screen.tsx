import { useMutation } from '@tanstack/react-query';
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
} from '@/components/ui';
import { signOut } from '@/features/auth/auth-repository';
import { useSignedInUser } from '@/features/auth/session-provider';
import { toAppErrorCode } from '@/lib/errors';
import { languageNames, supportedLanguages, type AppLanguage } from '@/lib/i18n';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import { validateDisplayName } from '@/lib/validation/rules';
import { spacing } from '@/theme';

import type { Profile } from './profile-repository';
import { useProfile, useUpdateProfile } from './use-profile';

export function AccountScreen() {
  const { t } = useTranslation();
  const profile = useProfile();

  return (
    <Screen scroll hasHeader>
      {profile.isPending ? (
        <LoadingState label={t('common.loading')} />
      ) : profile.isError ? (
        <ErrorState
          message={t(`errors.${toAppErrorCode(profile.error)}`)}
          retryLabel={t('common.retry')}
          onRetry={() => void profile.refetch()}
        />
      ) : (
        <AccountForm profile={profile.data} />
      )}
    </Screen>
  );
}

function AccountForm({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation();
  const { email } = useSignedInUser();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const saveName = useUpdateProfile();
  const saveLanguage = useUpdateProfile();
  const signOutMutation = useMutation({ mutationFn: signOut });

  const nameIssue = validateDisplayName(displayName);
  const nameChanged = displayName.trim() !== profile.displayName;

  function handleSaveName() {
    if (nameIssue === null && nameChanged) {
      saveName.mutate({ displayName });
    }
  }

  function handleLanguage(language: AppLanguage) {
    if (language === profile.locale) {
      return;
    }
    // The language is applied only once it is saved, so the app and the profile never disagree.
    saveLanguage.mutate(
      { locale: language },
      { onSuccess: () => void i18n.changeLanguage(language) },
    );
  }

  return (
    <View style={styles.sections}>
      <View style={styles.section}>
        <TextField
          label={t('account.name')}
          helper={t('account.nameHelper')}
          value={displayName}
          onChangeText={(value) => {
            setDisplayName(value);
            saveName.reset();
          }}
          error={nameChanged ? fieldIssueMessage(t, nameIssue) : undefined}
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="done"
          onSubmitEditing={handleSaveName}
        />
        {saveName.isError ? (
          <InlineMessage tone="error">
            {t(`errors.${toAppErrorCode(saveName.error)}`)}
          </InlineMessage>
        ) : null}
        {saveName.isSuccess && !nameChanged ? (
          <InlineMessage tone="success">{t('account.nameSaved')}</InlineMessage>
        ) : null}
        <Button
          label={t('common.save')}
          disabled={!nameChanged || nameIssue !== null}
          loading={saveName.isPending}
          onPress={handleSaveName}
        />
      </View>

      <View style={styles.section}>
        <AppText variant="heading">{t('account.language')}</AppText>
        <AppText color="textSecondary">{t('account.languageDescription')}</AppText>
        {saveLanguage.isError ? (
          <InlineMessage tone="error">
            {t(`errors.${toAppErrorCode(saveLanguage.error)}`)}
          </InlineMessage>
        ) : null}
        <View style={styles.stack}>
          {supportedLanguages.map((language) => (
            <Button
              key={language}
              label={languageNames[language]}
              variant={language === profile.locale ? 'primary' : 'secondary'}
              selected={language === profile.locale}
              loading={saveLanguage.isPending && saveLanguage.variables?.locale === language}
              disabled={saveLanguage.isPending}
              onPress={() => handleLanguage(language)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <AppText variant="heading">{t('account.session')}</AppText>
        {email !== null ? (
          <AppText color="textSecondary">{t('account.signedInAs', { email })}</AppText>
        ) : null}
        {signOutMutation.isError ? (
          <InlineMessage tone="error">
            {t(`errors.${toAppErrorCode(signOutMutation.error)}`)}
          </InlineMessage>
        ) : null}
        <Button
          label={t('account.signOut')}
          variant="secondary"
          loading={signOutMutation.isPending}
          onPress={() => signOutMutation.mutate()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xxl,
  },
  section: {
    gap: spacing.md,
  },
  stack: {
    gap: spacing.sm,
  },
});
