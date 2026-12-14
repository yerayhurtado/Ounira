import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, ConfirmDialog, ErrorState, InlineMessage } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { AvatarPhoto } from '@/features/profile/avatar-photo';
import { toAppErrorCode } from '@/lib/errors';
import { formatDate } from '@/lib/i18n/format';
import { colors, radii, spacing } from '@/theme';

import { useRequiredActiveFamily } from './active-family-provider';
import { KindChoice } from './kind-choice';
import { MemberCare } from './member-care';
import { assignableKinds, assignableRoles, canRemoveMember } from './permissions';
import { RoleChoice } from './role-choice';
import type { Family, FamilyMember } from './types';
import {
  useFamilyMembers,
  useRemoveFamilyMember,
  useSetMemberKind,
  useUpdateMemberRole,
} from './use-families';
import { MemberSkeleton } from './family-skeletons';

/**
 * One person in the active family. An adult is shown how the person is doing today
 * (see `MemberCare`); then their role, and the changes the viewer may make.
 */
export function MemberScreen({ memberId }: { memberId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const family = useRequiredActiveFamily();
  const members = useFamilyMembers(family.id);
  const member = members.data?.find((candidate) => candidate.userId === memberId);
  // Owned here, not by the details below: removing the person empties those details,
  // and this screen must outlive them to navigate back once the removal is confirmed.
  const removeMember = useRemoveFamilyMember(family.id);

  return (
    <Screen scroll hasHeader>
      {members.isPending ? (
        <MemberSkeleton />
      ) : members.isError ? (
        <ErrorState
          error={members.error}
          retrying={members.isFetching}
          onRetry={() => void members.refetch()}
        />
      ) : removeMember.isSuccess ? null : member === undefined ? (
        <View style={styles.section}>
          <AppText color="textSecondary">{t('member.notFound')}</AppText>
          <Button label={t('common.back')} variant="secondary" onPress={() => router.back()} />
        </View>
      ) : (
        <MemberDetails
          family={family}
          member={member}
          removal={{
            pending: removeMember.isPending,
            error: removeMember.error,
            reset: removeMember.reset,
            confirm: () => removeMember.mutate(member.userId, { onSuccess: () => router.back() }),
          }}
        />
      )}
    </Screen>
  );
}

type Removal = {
  pending: boolean;
  error: unknown;
  reset: () => void;
  confirm: () => void;
};

function MemberDetails({
  family,
  member,
  removal,
}: {
  family: Family;
  member: FamilyMember;
  removal: Removal;
}) {
  const { t, i18n } = useTranslation();
  const { userId } = useSignedInUser();
  const updateRole = useUpdateMemberRole(family.id);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);

  const setKind = useSetMemberKind(family.id);

  const target = { role: member.role, isSelf: member.userId === userId, kind: member.kind };
  const roleChoices = assignableRoles(family.role, target);
  const pendingRole = updateRole.isPending ? updateRole.variables.role : null;
  const kindChoices = assignableKinds(family.role, target);
  const pendingKind = setKind.isPending ? setKind.variables.kind : null;

  return (
    <View style={styles.sections}>
      <View style={styles.head}>
        <View style={styles.avatar} importantForAccessibility="no" accessibilityElementsHidden>
          <AppText variant="title" color="brand">
            {member.displayName.trim().charAt(0).toLocaleUpperCase()}
          </AppText>
          <AvatarPhoto path={member.avatarPath} />
        </View>
        <View style={styles.headText}>
          <AppText variant="display">{member.displayName}</AppText>
          <AppText variant="bodyStrong" color="brand">
            {t(`kinds.${member.kind}.label`)}
          </AppText>
          <AppText color="textSecondary">
            {t('member.joined', { date: formatDate(member.joinedAt, i18n.language) })}
          </AppText>
        </View>
      </View>

      {/* How the person is doing is the adults' to see; the database says the same. */}
      {family.kind === 'adult' && member.userId !== userId ? (
        <View style={styles.care}>
          <MemberCare family={family} member={member} />
        </View>
      ) : null}

      <View style={styles.section}>
        <AppText variant="title">{t('member.role')}</AppText>
        {updateRole.isError ? (
          <InlineMessage tone="error">
            {t(`errors.${toAppErrorCode(updateRole.error)}`)}
          </InlineMessage>
        ) : null}
        {roleChoices.length > 0 ? (
          <View accessibilityRole="radiogroup" style={styles.choices}>
            {roleChoices.map((role) => (
              <RoleChoice
                key={role}
                role={role}
                selected={role === member.role}
                busy={role === pendingRole}
                disabled={updateRole.isPending}
                onPress={() => {
                  if (role !== member.role) {
                    updateRole.mutate({ userId: member.userId, role });
                  }
                }}
              />
            ))}
          </View>
        ) : (
          <View style={styles.readOnlyRole}>
            <AppText variant="bodyStrong">{t(`roles.${member.role}.label`)}</AppText>
            <AppText color="textSecondary">{t(`roles.${member.role}.description`)}</AppText>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <AppText variant="title">{t('member.kind')}</AppText>
        {setKind.isError ? (
          <InlineMessage tone="error">{t(`errors.${toAppErrorCode(setKind.error)}`)}</InlineMessage>
        ) : null}
        {kindChoices.length > 0 ? (
          <View accessibilityRole="radiogroup" style={styles.choices}>
            {kindChoices.map((kind) => (
              <KindChoice
                key={kind}
                kind={kind}
                selected={kind === member.kind}
                busy={kind === pendingKind}
                disabled={setKind.isPending}
                onPress={() => {
                  if (kind !== member.kind) {
                    setKind.mutate({ userId: member.userId, kind });
                  }
                }}
              />
            ))}
          </View>
        ) : (
          <View style={styles.readOnlyRole}>
            <AppText variant="bodyStrong">{t(`kinds.${member.kind}.label`)}</AppText>
            <AppText color="textSecondary">{t(`kinds.${member.kind}.description`)}</AppText>
          </View>
        )}
      </View>

      {canRemoveMember(family.role, target) ? (
        <Button
          label={t('member.remove')}
          variant="destructiveQuiet"
          onPress={() => {
            removal.reset();
            setConfirmingRemoval(true);
          }}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmingRemoval}
        destructive
        title={t('member.removeConfirmTitle', { name: member.displayName })}
        message={t('member.removeConfirmBody', { family: family.name })}
        confirmLabel={t('member.remove')}
        cancelLabel={t('common.cancel')}
        loading={removal.pending}
        error={removal.error ? t(`errors.${toAppErrorCode(removal.error)}`) : undefined}
        onConfirm={removal.confirm}
        onCancel={() => setConfirmingRemoval(false)}
      />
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
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  headText: {
    flex: 1,
    gap: spacing.xs,
  },
  avatar: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
    overflow: 'hidden',
  },
  care: {
    gap: spacing.xl,
  },
  choices: {
    gap: spacing.sm,
  },
  readOnlyRole: {
    gap: spacing.xs,
  },
});
