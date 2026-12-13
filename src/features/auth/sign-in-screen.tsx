import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, InlineMessage, PasswordField, TextField } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { useCompactHeight } from '@/lib/layout/use-compact-height';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import { validateEmail, validateRequired } from '@/lib/validation/rules';
import { spacing } from '@/theme';

import { AuthFrame } from './auth-frame';
import { signIn } from './auth-repository';

export function SignInScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const compact = useCompactHeight();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);

  // On success the session changes and the route guard opens the signed-in area.
  const signInMutation = useMutation({ mutationFn: () => signIn(email, password) });

  const emailIssue = validateEmail(email);
  const passwordIssue = validateRequired(password);

  function handleSubmit() {
    setSubmitted(true);
    if (emailIssue === null && passwordIssue === null) {
      signInMutation.mutate();
    }
  }

  return (
    <AuthFrame
      photo="signIn"
      title={t('auth.signIn.title')}
      // On a short phone the explanation gives way so the form fits, errors included.
      subtitle={compact ? undefined : t('auth.signIn.subtitle')}
    >
      <View style={[styles.form, compact && styles.formCompact]}>
        {signInMutation.isError ? (
          <InlineMessage tone="error">
            {t(`errors.${toAppErrorCode(signInMutation.error)}`)}
          </InlineMessage>
        ) : null}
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
          value={password}
          onChangeText={setPassword}
          error={submitted ? fieldIssueMessage(t, passwordIssue) : undefined}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
        />
        <View style={styles.forgot}>
          <Button
            label={t('auth.signIn.forgotPassword')}
            variant="tertiary"
            onPress={() => router.push('/forgot-password')}
          />
        </View>
        <Button
          label={t('auth.signIn.submit')}
          loading={signInMutation.isPending}
          onPress={handleSubmit}
        />
      </View>
      <View style={styles.alternative}>
        <AppText color="textSecondary">{t('auth.signIn.noAccount')}</AppText>
        <Button
          label={t('auth.signIn.goToSignUp')}
          variant="tertiary"
          onPress={() => router.replace('/sign-up')}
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
  forgot: {
    alignItems: 'flex-end',
    // Sits close under the password field it belongs to.
    marginTop: -spacing.sm,
    marginRight: -spacing.lg,
  },
  alternative: {
    // One line where it fits; the link drops below the question at large text sizes.
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
