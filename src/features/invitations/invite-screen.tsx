import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, InlineMessage } from '@/components/ui';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { invitableRoles } from '@/features/families/permissions';
import { RoleChoice } from '@/features/families/role-choice';
import type { Family, FamilyRole } from '@/features/families/types';
import { toAppErrorCode } from '@/lib/errors';
import { formatDate } from '@/lib/i18n/format';
import { colors, radii, spacing } from '@/theme';

import type { CreatedInvitation } from './invitations-repository';
import { useCreateInvitation } from './use-invitations';

/** Choose a role, create the invitation, and hand over its code: the one time it is visible. */
export function InviteScreen() {
  const { t } = useTranslation();
  const family = useRequiredActiveFamily();
  const roles = invitableRoles(family.role);
  const [role, setRole] = useState<FamilyRole | undefined>(roles[0]);
  const createInvitation = useCreateInvitation(family.id);

  if (role === undefined) {
    // Reached only by typing the address: the button that leads here is hidden.
    return (
      <Screen hasHeader>
        <InlineMessage tone="error">{t('errors.not_authorized')}</InlineMessage>
      </Screen>
    );
  }

  if (createInvitation.data !== undefined) {
    return (
      <Screen scroll hasHeader>
        <CreatedInvitationView family={family} invitation={createInvitation.data} />
      </Screen>
    );
  }

  return (
    <Screen scroll hasHeader>
      <View style={styles.sections}>
        <AppText color="textSecondary">{t('invitations.create.body')}</AppText>
        <View accessibilityRole="radiogroup" style={styles.choices}>
          {roles.map((choice) => (
            <RoleChoice
              key={choice}
              role={choice}
              selected={choice === role}
              disabled={createInvitation.isPending}
              onPress={() => setRole(choice)}
            />
          ))}
        </View>
        {createInvitation.isError ? (
          <InlineMessage tone="error">
            {t(`errors.${toAppErrorCode(createInvitation.error)}`)}
          </InlineMessage>
        ) : null}
        <Button
          label={t('invitations.create.submit')}
          loading={createInvitation.isPending}
          onPress={() => createInvitation.mutate(role)}
        />
      </View>
    </Screen>
  );
}

function CreatedInvitationView({
  family,
  invitation,
}: {
  family: Family;
  invitation: CreatedInvitation;
}) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [shareFailed, setShareFailed] = useState(false);

  async function handleShare() {
    setShareFailed(false);
    try {
      await Share.share({
        message: t('invitations.created.shareMessage', {
          family: family.name,
          code: invitation.code,
        }),
      });
    } catch {
      // No share sheet here (some browsers). The code stays on screen to copy by hand.
      setShareFailed(true);
    }
  }

  return (
    <View style={styles.sections}>
      <View style={styles.intro}>
        <AppText variant="display">{t('invitations.created.title')}</AppText>
        <AppText color="textSecondary">
          {t('invitations.created.body', {
            date: formatDate(invitation.expiresAt, i18n.language),
          })}
        </AppText>
      </View>
      <View style={styles.codeBox}>
        <AppText
          variant="title"
          selectable
          accessibilityRole="text"
          accessibilityLabel={t('invitations.created.codeLabel', {
            // Read character by character instead of as three odd words.
            code: invitation.code.replace(/-/g, '').split('').join(' '),
          })}
          style={styles.code}
        >
          {invitation.code}
        </AppText>
      </View>
      <InlineMessage tone="info">{t('invitations.created.once')}</InlineMessage>
      {shareFailed ? (
        <InlineMessage tone="error">{t('invitations.created.shareUnavailable')}</InlineMessage>
      ) : null}
      <View style={styles.actions}>
        <Button label={t('invitations.created.share')} onPress={() => void handleShare()} />
        <Button
          label={t('invitations.created.done')}
          variant="secondary"
          onPress={() => router.back()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  intro: {
    gap: spacing.md,
  },
  choices: {
    gap: spacing.sm,
  },
  codeBox: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  code: {
    letterSpacing: 2,
    textAlign: 'center',
  },
  actions: {
    gap: spacing.sm,
  },
});
