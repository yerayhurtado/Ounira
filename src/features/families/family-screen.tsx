import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, ConfirmDialog, ErrorState } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { PendingInvitations } from '@/features/invitations/pending-invitations';
import { toAppErrorCode } from '@/lib/errors';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import { useRequiredActiveFamily } from './active-family-provider';
import { FamilyTopBar } from './family-top-bar';
import {
  assignableRoles,
  canLeaveFamily,
  canManageInvitations,
  canRemoveMember,
  canRenameFamily,
} from './permissions';
import type { Family, FamilyMember } from './types';
import { useFamilyMembers, useLeaveFamily } from './use-families';
import { RosterSkeleton } from './family-skeletons';
import { AvatarPhoto } from '@/features/profile/avatar-photo';

export function FamilyScreen() {
  const family = useRequiredActiveFamily();

  return (
    <Screen scroll>
      <FamilyTopBar />
      {/* Keyed by family so nothing from one family lingers after switching to another. */}
      <FamilyDetails key={family.id} family={family} />
    </Screen>
  );
}

function FamilyDetails({ family }: { family: Family }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { userId } = useSignedInUser();
  const members = useFamilyMembers(family.id);
  const leaveFamily = useLeaveFamily(family.id);
  const [confirmingLeave, setConfirmingLeave] = useState(false);

  return (
    <View style={styles.sections}>
      <View style={styles.section}>
        {/* The family's name is already in the bar above, so the page opens with the role. */}
        <AppText variant="title">
          {t('family.yourRole', { role: t(`roles.${family.role}.label`) })}
        </AppText>
        <AppText color="textSecondary">{t(`roles.${family.role}.description`)}</AppText>
        {canRenameFamily(family.role) ? (
          <Button
            label={t('family.rename')}
            variant="secondary"
            onPress={() => router.push('/rename-family')}
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText variant="title">{t('family.members')}</AppText>
        {members.isPending ? (
          <RosterSkeleton />
        ) : members.isError ? (
          <ErrorState
            error={members.error}
            retrying={members.isFetching}
            onRetry={() => void members.refetch()}
          />
        ) : (
          <View style={styles.roster}>
            {members.data.map((member, index) => (
              <MemberRow
                key={member.userId}
                member={member}
                isSelf={member.userId === userId}
                actor={family}
                first={index === 0}
              />
            ))}
          </View>
        )}
      </View>

      {canManageInvitations(family.role) ? <PendingInvitations family={family} /> : null}

      <View style={styles.section}>
        {canLeaveFamily(family.role, family.kind) ? (
          <Button
            label={t('family.leave')}
            variant="destructiveQuiet"
            onPress={() => {
              leaveFamily.reset();
              setConfirmingLeave(true);
            }}
          />
        ) : (
          <AppText variant="caption" color="textSecondary">
            {t(family.kind === 'child' ? 'family.childCannotLeave' : 'family.ownerCannotLeave')}
          </AppText>
        )}
      </View>

      <ConfirmDialog
        visible={confirmingLeave}
        destructive
        title={t('family.leaveConfirmTitle', { family: family.name })}
        message={t('family.leaveConfirmBody')}
        confirmLabel={t('family.leave')}
        cancelLabel={t('common.cancel')}
        loading={leaveFamily.isPending}
        error={leaveFamily.isError ? t(`errors.${toAppErrorCode(leaveFamily.error)}`) : undefined}
        // On success this family disappears from the list and the screen moves on by itself.
        onConfirm={() => leaveFamily.mutate()}
        onCancel={() => setConfirmingLeave(false)}
      />
    </View>
  );
}

function MemberRow({
  member,
  isSelf,
  actor,
  first,
}: {
  member: FamilyMember;
  isSelf: boolean;
  actor: Family;
  first: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const target = { role: member.role, isSelf };
  const manageable =
    assignableRoles(actor.role, target).length > 0 || canRemoveMember(actor.role, target);
  const roleLabel =
    member.kind === 'adult'
      ? t(`roles.${member.role}.label`)
      : t('family.memberKindAndRole', {
          kind: t(`kinds.${member.kind}.label`),
          role: t(`roles.${member.role}.label`),
        });
  const name = isSelf ? t('family.memberYou', { name: member.displayName }) : member.displayName;

  const content = (
    <>
      <View style={styles.initial} importantForAccessibility="no" accessibilityElementsHidden>
        <AppText variant="heading" color="brand">
          {member.displayName.trim().charAt(0).toLocaleUpperCase()}
        </AppText>
        <AvatarPhoto path={member.avatarPath} />
      </View>
      <View style={styles.rowText}>
        <AppText variant="bodyStrong">{name}</AppText>
        <AppText variant="caption" color="textSecondary">
          {roleLabel}
        </AppText>
      </View>
      {manageable ? (
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      ) : null}
    </>
  );

  if (!manageable) {
    return (
      <View
        accessible
        accessibilityLabel={t('family.memberLabel', { name, role: roleLabel })}
        style={[styles.row, !first && styles.rowDivider]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('family.memberLabel', { name, role: roleLabel })}
      accessibilityHint={t('family.manageHint')}
      onPress={() =>
        router.push({ pathname: '/member/[userId]', params: { userId: member.userId } })
      }
      style={({ pressed }) => [
        styles.row,
        !first && styles.rowDivider,
        pressed && styles.rowPressed,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xxl,
  },
  section: {
    gap: spacing.md,
  },
  roster: {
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
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  rowText: {
    flex: 1,
    gap: spacing.xxs,
  },
  initial: {
    overflow: 'hidden',
    width: 40,
    height: 40,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
