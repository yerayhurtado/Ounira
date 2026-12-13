import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, InlineMessage, PasswordField, TextField } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { fallbackLanguage, isAppLanguage } from '@/lib/i18n';
import { getDeviceTimezone } from '@/lib/i18n/device';
import { useCompactHeight } from '@/lib/layout/use-compact-height';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import {
  passwordMinLength,
  validateDisplayName,
  validateEmail,
  validateNewPassword,
} from '@/lib/validation/rules';
import { spacing } from '@/theme';

import { AuthFrame } from './auth-frame';
import { signUp } from './auth-repository';
import { requestSignUpCelebration } from './sign-up-celebration';

export function SignUpScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const compact = useCompactHeight();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  /** Set when the account exists but the person must confirm their email before signing in. */
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const signUpMutation = useMutation({
    mutationFn: async () => {
      const result = await signUp({
        displayName,
        email,
        password,
        locale: isAppLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : fallbackLanguage,
        timezone: getDeviceTimezone(),
      });
      if (result.needsEmailConfirmation) {
        setPendingEmail(email.trim());
      } else {
        // The session is live and the route guard is about to replace this screen,
        // so the confirmation is shown by the signed-in area instead.
        requestSignUpCelebration();
      }
    },
  });

  const nameIssue = validateDisplayName(displayName);
  const emailIssue = validateEmail(email);
  const passwordIssue = validateNewPassword(password);

  function handleSubmit() {
    setSubmitted(true);
    if (nameIssue === null && emailIssue === null && passwordIssue === null) {
      signUpMutation.mutate();
    }
  }

  if (pendingEmail !== null) {
    return (
      <AuthFrame
        photo="signUp"
        title={t('auth.signUp.confirmTitle')}
        subtitle={t('auth.signUp.confirmBody', { email: pendingEmail })}
      >
        <View style={styles.form}>
          <Button
            label={t('auth.signUp.goToSignIn')}
            variant="secondary"
            onPress={() => router.replace('/sign-in')}
          />
        </View>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      photo="signUp"
      title={t('auth.signUp.title')}
      // Three fields leave little room on a short phone: the explanations give way.
      subtitle={compact ? undefined : t('auth.signUp.subtitle')}
    >
      <View style={[styles.form, compact && styles.formCompact]}>
        {signUpMutation.isError ? (
          <InlineMessage tone="error">
            {t(`errors.${toAppErrorCode(signUpMutation.error)}`)}
          </InlineMessage>
        ) : null}
        <TextField
          label={t('auth.signUp.name')}
          helper={compact ? undefined : t('auth.signUp.nameHelper')}
          value={displayName}
          onChangeText={setDisplayName}
          error={submitted ? fieldIssueMessage(t, nameIssue) : undefined}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
        />
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          error={submitted ? fieldIssueMessage(t, emailIssue) : undefined}
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
        />
        <PasswordField
          label={t('auth.password')}
          helper={compact ? undefined : t('auth.signUp.passwordHelper', { min: passwordMinLength })}
          value={password}
          onChangeText={setPassword}
          error={submitted ? fieldIssueMessage(t, passwordIssue) : undefined}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
        />
        <Button
          label={t('auth.signUp.submit')}
          loading={signUpMutation.isPending}
          onPress={handleSubmit}
        />
      </View>
      <View style={styles.alternative}>
        <AppText color="textSecondary">{t('auth.signUp.haveAccount')}</AppText>
        <Button
          label={t('auth.signUp.goToSignIn')}
          variant="tertiary"
          onPress={() => router.replace('/sign-in')}
        />
      </View>
    </AuthFrame>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  formCompact: {
    gap: spacing.md,
  },
  alternative: {
    // One line where it fits; the link drops below the question at large text sizes.
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
