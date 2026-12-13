import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, InlineMessage, PasswordField, TextField } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { useCompactHeight } from '@/lib/layout/use-compact-height';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import {
  emailCodeLength,
  passwordMinLength,
  validateEmail,
  validateEmailCode,
  validateNewPassword,
} from '@/lib/validation/rules';
import { spacing } from '@/theme';

import { AuthFrame } from './auth-frame';
import { completePasswordReset, requestPasswordReset } from './auth-repository';

/**
 * Two steps on one screen: ask for a code by email, then type the code together
 * with a new password. Finishing signs the person in.
 */
export function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // On a short phone the hints under the fields give way so the form fits.
  const compact = useCompactHeight();
  const [email, setEmail] = useState('');
  /** The address a code was sent to. Null until the first step is done. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);
  /** How many times another code was asked for, to confirm each resend. */
  const [resendCount, setResendCount] = useState(0);

  const request = useMutation({
    mutationFn: (address: string) => requestPasswordReset(address),
    onSuccess: (_result, address) => {
      setSentTo(address);
      setSubmitted(false);
    },
  });
  // On success the session opens and the route guard leaves this screen behind.
  const reset = useMutation({ mutationFn: completePasswordReset });

  const emailIssue = validateEmail(email);
  const codeIssue = validateEmailCode(code);
  const passwordIssue = validateNewPassword(password);

  function handleRequest() {
    setSubmitted(true);
    if (emailIssue === null) {
      request.mutate(email.trim());
    }
  }

  function handleReset() {
    setSubmitted(true);
    if (sentTo !== null && codeIssue === null && passwordIssue === null) {
      reset.mutate({ email: sentTo, code, password });
    }
  }

  const backToSignIn = (
    <Button
      label={t('auth.recovery.backToSignIn')}
      variant="tertiary"
      onPress={() => router.replace('/sign-in')}
    />
  );

  if (sentTo === null) {
    return (
      <AuthFrame
        photo="recovery"
        contentKey="request"
        title={t('auth.recovery.title')}
        subtitle={t('auth.recovery.subtitle')}
      >
        <View style={[styles.form, compact && styles.formCompact]}>
          {request.isError ? (
            <InlineMessage tone="error">
              {t(`errors.${toAppErrorCode(request.error)}`)}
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
            returnKeyType="done"
            onSubmitEditing={handleRequest}
          />
          <Button
            label={t('auth.recovery.submit')}
            loading={request.isPending}
            onPress={handleRequest}
          />
        </View>
        <View style={styles.alternative}>{backToSignIn}</View>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      photo="recovery"
      contentKey="reset"
      title={t('auth.recovery.codeTitle')}
      subtitle={t('auth.recovery.codeSubtitle', { email: sentTo })}
    >
      <View style={[styles.form, compact && styles.formCompact]}>
        {reset.isError ? (
          <InlineMessage tone="error">{t(`errors.${toAppErrorCode(reset.error)}`)}</InlineMessage>
        ) : resendCount > 0 && request.isSuccess ? (
          <InlineMessage tone="info">{t('auth.recovery.resent')}</InlineMessage>
        ) : null}
        <TextField
          label={t('auth.recovery.code')}
          helper={compact ? undefined : t('auth.recovery.codeHelper', { length: emailCodeLength })}
          value={code}
          onChangeText={(value) => {
            setCode(value.replace(/\D/g, '').slice(0, emailCodeLength));
            reset.reset();
          }}
          error={submitted ? fieldIssueMessage(t, codeIssue) : undefined}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={emailCodeLength}
          returnKeyType="next"
        />
        <PasswordField
          label={t('auth.recovery.newPassword')}
          helper={compact ? undefined : t('auth.signUp.passwordHelper', { min: passwordMinLength })}
          value={password}
          onChangeText={setPassword}
          error={submitted ? fieldIssueMessage(t, passwordIssue) : undefined}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={handleReset}
        />
        <Button
          label={t('auth.recovery.submitReset')}
          loading={reset.isPending}
          onPress={handleReset}
        />
      </View>
      <View style={styles.alternative}>
        <Button
          label={t('auth.recovery.resend')}
          variant="tertiary"
          loading={request.isPending}
          disabled={reset.isPending}
          onPress={() => {
            reset.reset();
            setCode('');
            setResendCount((count) => count + 1);
            request.mutate(sentTo);
          }}
        />
        {backToSignIn}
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
    alignItems: 'center',
    gap: spacing.xs,
  },
});
