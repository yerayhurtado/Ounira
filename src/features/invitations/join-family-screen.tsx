import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, InlineMessage, TextField } from '@/components/ui';
import { useActiveFamily } from '@/features/families/active-family-provider';
import { toAppErrorCode } from '@/lib/errors';
import { spacing } from '@/theme';

import {
  formatInvitationCode,
  formattedInvitationCodeLength,
  isCompleteInvitationCode,
} from './invitation-code';
import { useAcceptInvitation } from './use-invitations';

export function JoinFamilyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { selectFamily } = useActiveFamily();
  const acceptInvitation = useAcceptInvitation();
  const [code, setCode] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const complete = isCompleteInvitationCode(code);

  function handleSubmit() {
    setSubmitted(true);
    if (!complete) {
      return;
    }
    acceptInvitation.mutate(code, {
      onSuccess: ({ familyId }) => {
        // Joined, or already a member: either way that family is the one to show.
        selectFamily(familyId);
        router.dismissTo('/');
      },
    });
  }

  return (
    <Screen scroll hasHeader>
      <View style={styles.sections}>
        <AppText color="textSecondary">{t('invitations.join.body')}</AppText>
        <TextField
          label={t('invitations.join.codeLabel')}
          helper={t('invitations.join.codeHelper')}
          value={code}
          onChangeText={(value) => {
            setCode(formatInvitationCode(value));
            acceptInvitation.reset();
          }}
          error={submitted && !complete ? t('invitations.join.incomplete') : undefined}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          autoFocus
          maxLength={formattedInvitationCodeLength}
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
        />
        {acceptInvitation.isError ? (
          <InlineMessage tone="error">
            {t(`errors.${toAppErrorCode(acceptInvitation.error)}`)}
          </InlineMessage>
        ) : null}
        <Button
          label={t('invitations.join.submit')}
          loading={acceptInvitation.isPending}
          onPress={handleSubmit}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.lg,
  },
});
