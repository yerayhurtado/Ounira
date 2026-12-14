import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, InlineMessage, TextField } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import { validateFamilyName } from '@/lib/validation/rules';
import { spacing } from '@/theme';

type FamilyNameFormProps = {
  initialName?: string;
  helper?: string;
  submitLabel: string;
  pending: boolean;
  /** The failure of the last attempt, if any. */
  error: unknown;
  /** Whatever else is asked along with the name, between it and the button. */
  children?: ReactNode;
  onSubmit: (name: string) => void;
};

/** A family's name. Shared by creating, which asks more along with it, and renaming. */
export function FamilyNameForm({
  initialName = '',
  helper,
  submitLabel,
  pending,
  error,
  children,
  onSubmit,
}: FamilyNameFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);
  const [submitted, setSubmitted] = useState(false);

  const issue = validateFamilyName(name);
  const unchanged = name.trim() === initialName && initialName !== '';

  function handleSubmit() {
    setSubmitted(true);
    if (issue === null && !unchanged) {
      onSubmit(name.trim());
    }
  }

  return (
    <View style={styles.form}>
      <TextField
        label={t('families.name.label')}
        helper={helper}
        value={name}
        onChangeText={setName}
        error={submitted ? fieldIssueMessage(t, issue) : undefined}
        autoCapitalize="sentences"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
      />
      {children}
      {error !== null && error !== undefined ? (
        <InlineMessage tone="error">{t(`errors.${toAppErrorCode(error)}`)}</InlineMessage>
      ) : null}
      <Button label={submitLabel} loading={pending} disabled={unchanged} onPress={handleSubmit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
});
