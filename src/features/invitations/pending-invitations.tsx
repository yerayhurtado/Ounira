import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, ConfirmDialog, ErrorState } from '@/components/ui';
import { canRevokeInvitation } from '@/features/families/permissions';
import type { Family } from '@/features/families/types';
import { toAppErrorCode } from '@/lib/errors';
import { formatDate } from '@/lib/i18n/format';
import { colors, radii, spacing } from '@/theme';

import type { PendingInvitation } from './invitations-repository';
import { usePendingInvitations, useRevokeInvitation } from './use-invitations';
import { InvitationsSkeleton } from '@/features/families/family-skeletons';

/** For owners and admins: invite someone, and see or withdraw invitations not yet used. */
export function PendingInvitations({ family }: { family: Family }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const invitations = usePendingInvitations(family.id, true);
  const revoke = useRevokeInvitation(family.id);
  const [revoking, setRevoking] = useState<PendingInvitation | null>(null);

  return (
    <View style={styles.section}>
      <AppText variant="title">{t('invitations.title')}</AppText>
      <Button label={t('invitations.invite')} onPress={() => router.push('/invite')} />
      {invitations.isPending ? (
        <InvitationsSkeleton />
      ) : invitations.isError ? (
        <ErrorState
          compact
          error={invitations.error}
          retrying={invitations.isFetching}
          onRetry={() => void invitations.refetch()}
        />
      ) : invitations.data.length === 0 ? (
        <AppText variant="caption" color="textSecondary">
          {t('invitations.pendingEmpty')}
        </AppText>
      ) : (
        <View style={styles.list}>
          {invitations.data.map((invitation, index) => {
            const roleLabel = t(`roles.${invitation.role}.label`);
            return (
              <View key={invitation.id} style={[styles.row, index > 0 && styles.rowDivider]}>
                <View style={styles.rowText}>
                  <AppText variant="bodyStrong">{roleLabel}</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {t('invitations.expires', {
                      date: formatDate(invitation.expiresAt, i18n.language),
                    })}
                  </AppText>
                </View>
                {canRevokeInvitation(family.role, invitation.role) ? (
                  <Button
                    label={t('invitations.revoke')}
                    variant="destructiveQuiet"
                    accessibilityHint={t('invitations.revokeHint', { role: roleLabel })}
                    onPress={() => {
                      revoke.reset();
                      setRevoking(invitation);
                    }}
                  />
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      <ConfirmDialog
        visible={revoking !== null}
        destructive
        title={t('invitations.revokeConfirmTitle')}
        message={t('invitations.revokeConfirmBody')}
        confirmLabel={t('invitations.revoke')}
        cancelLabel={t('common.cancel')}
        loading={revoke.isPending}
        error={revoke.isError ? t(`errors.${toAppErrorCode(revoke.error)}`) : undefined}
        onConfirm={() => {
          if (revoking !== null) {
            revoke.mutate(revoking.id, { onSuccess: () => setRevoking(null) });
          }
        }}
        onCancel={() => setRevoking(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  list: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowText: {
    flex: 1,
    gap: spacing.xxs,
  },
});
