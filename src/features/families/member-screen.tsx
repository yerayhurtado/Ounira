import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import {
  AppText,
  Button,
  ConfirmDialog,
  ErrorState,
  InlineMessage,
  LoadingState,
} from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { toAppErrorCode } from '@/lib/errors';
import { formatDate } from '@/lib/i18n/format';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import { useRequiredActiveFamily } from './active-family-provider';
import { assignableRoles, canRemoveMember } from './permissions';
import type { Family, FamilyMember, FamilyRole } from './types';
import { useFamilyMembers, useRemoveFamilyMember, useUpdateMemberRole } from './use-families';

/** One person in the active family: their role, and the changes the viewer may make. */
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
        <LoadingState label={t('common.loading')} />
      ) : members.isError ? (
        <ErrorState
          message={t(`errors.${toAppErrorCode(members.error)}`)}
          retryLabel={t('common.retry')}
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

  const target = { role: member.role, isSelf: member.userId === userId };
  const roleChoices = assignableRoles(family.role, target);
  const pendingRole = updateRole.isPending ? updateRole.variables.role : null;

  return (
    <View style={styles.sections}>
      <View style={styles.section}>
        <AppText variant="display">{member.displayName}</AppText>
        <AppText color="textSecondary">
          {t('member.joined', { date: formatDate(member.joinedAt, i18n.language) })}
        </AppText>
      </View>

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
                onPress={() => updateRole.mutate({ userId: member.userId, role })}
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

function RoleChoice({
  role,
  selected,
  busy,
  disabled,
  onPress,
}: {
  role: FamilyRole;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={t(`roles.${role}.label`)}
      accessibilityHint={t(`roles.${role}.description`)}
      aria-checked={selected}
      aria-disabled={disabled}
      aria-busy={busy}
      disabled={disabled || selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        selected && styles.choiceSelected,
        pressed && styles.choicePressed,
      ]}
    >
      <View style={styles.choiceText}>
        <AppText variant="bodyStrong">{t(`roles.${role}.label`)}</AppText>
        <AppText variant="caption" color="textSecondary">
          {t(`roles.${role}.description`)}
        </AppText>
      </View>
      {busy ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={selected ? colors.brand : colors.borderStrong}
        />
      )}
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
  choices: {
    gap: spacing.sm,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  choiceSelected: {
    borderColor: colors.brand,
  },
  choicePressed: {
    backgroundColor: colors.surfaceMuted,
  },
  choiceText: {
    flex: 1,
    gap: spacing.xxs,
  },
  readOnlyRole: {
    gap: spacing.xs,
  },
});
