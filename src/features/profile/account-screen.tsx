import { Ionicons } from '@expo/vector-icons';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, ConfirmDialog, ErrorState } from '@/components/ui';
import { signOut } from '@/features/auth/auth-repository';
import { useSignedInUser } from '@/features/auth/session-provider';
import { CheckInSettingRow } from '@/features/check-in/check-in-setting-row';
import { useFamilyCheckIns } from '@/features/check-in/use-check-in';
import { useActiveFamily } from '@/features/families/active-family-provider';
import { toAppErrorCode } from '@/lib/errors';
import { languageNames } from '@/lib/i18n';
import { colors, gradients, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { AboutSheet } from './about-sheet';
import { LanguageSheet } from './language-sheet';
import { MenuGroup, MenuRow } from './menu';
import type { Profile } from './profile-repository';
import { useProfile } from './use-profile';
import { AccountSkeleton } from './profile-skeletons';
import { AvatarPhoto } from './avatar-photo';

/**
 * The person's own corner of the app: who they are here, their family, how the app
 * behaves for them, and the way out. Rows for things that are not built yet are
 * shown as such, so the screen is a map of what is coming and never a dead end.
 */
export function AccountScreen() {
  const profile = useProfile();

  return (
    <Screen scroll hasHeader>
      {profile.isPending ? (
        <AccountSkeleton />
      ) : profile.isError ? (
        <ErrorState
          error={profile.error}
          retrying={profile.isFetching}
          onRetry={() => void profile.refetch()}
        />
      ) : (
        <Account profile={profile.data} />
      )}
    </Screen>
  );
}

function Account({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { email, userId } = useSignedInUser();
  const { activeFamily } = useActiveFamily();
  const [sheet, setSheet] = useState<'language' | 'about' | null>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const signOutMutation = useMutation({ mutationFn: signOut });
  const soon = t('create.soon');
  // An elder who tells this family how they are each day can stop from here.
  const elder = activeFamily?.kind === 'elder';
  const checkIns = useFamilyCheckIns(activeFamily?.id ?? '', elder);
  const tellsFamily = elder && (checkIns.data?.some((item) => item.userId === userId) ?? false);

  return (
    <View style={styles.sections}>
      <View style={styles.profile}>
        <View style={styles.shapes} pointerEvents="none" aria-hidden>
          <View style={[styles.shape, styles.shapeFar]} />
          <View style={[styles.shape, styles.shapeNear]} />
        </View>
        <View style={styles.who}>
          <View style={styles.face} importantForAccessibility="no-hide-descendants" aria-hidden>
            <AppText variant="title" color="brand">
              {profile.displayName.trim().charAt(0).toLocaleUpperCase()}
            </AppText>
            <AvatarPhoto path={profile.avatarPath} />
          </View>
          <View style={styles.whoText}>
            <AppText variant="title" color="textOnBrand" numberOfLines={2}>
              {profile.displayName}
            </AppText>
            {email !== null ? (
              <AppText color="textOnBrandSecondary" numberOfLines={1}>
                {email}
              </AppText>
            ) : null}
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/edit-profile')}
          style={({ pressed }) => [styles.edit, pressed && styles.editPressed]}
        >
          <Ionicons name="create-outline" size={18} color={colors.brand} />
          <AppText variant="label" color="brand">
            {t('account.editProfile')}
          </AppText>
          <Ionicons name="arrow-forward" size={16} color={colors.brand} />
        </Pressable>
      </View>

      {activeFamily !== null ? (
        <MenuGroup title={t('account.sections.organization')}>
          <MenuRow
            icon="people-outline"
            label={t('account.rows.family')}
            hint={t('account.rows.familyHint')}
            onPress={() => router.navigate('/family')}
          />
          {tellsFamily ? (
            <CheckInSettingRow familyId={activeFamily.id} familyName={activeFamily.name} />
          ) : null}
        </MenuGroup>
      ) : null}

      <MenuGroup title={t('account.sections.preferences')}>
        <MenuRow
          icon="language-outline"
          label={t('account.language')}
          hint={languageNames[profile.locale]}
          onPress={() => setSheet('language')}
        />
        <MenuRow
          icon="notifications-outline"
          label={t('account.rows.notifications')}
          hint={t('account.rows.notificationsHint')}
          onPress={() => router.push('/notification-preferences')}
        />
        <MenuRow
          icon="calendar-outline"
          label={t('account.rows.calendar')}
          hint={t('account.rows.calendarHint')}
          unavailableLabel={soon}
        />
        <MenuRow
          icon="color-palette-outline"
          label={t('account.rows.appearance')}
          hint={t('account.rows.appearanceHint')}
          unavailableLabel={soon}
        />
      </MenuGroup>

      <MenuGroup title={t('account.sections.security')}>
        <MenuRow
          icon="shield-checkmark-outline"
          label={t('account.rows.privacy')}
          unavailableLabel={soon}
        />
        <MenuRow icon="help-buoy-outline" label={t('account.rows.help')} unavailableLabel={soon} />
        <MenuRow
          icon="information-circle-outline"
          label={t('account.rows.about')}
          onPress={() => setSheet('about')}
        />
      </MenuGroup>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          signOutMutation.reset();
          setConfirmingSignOut(true);
        }}
        style={({ pressed }) => [styles.signOut, pressed && styles.signOutPressed]}
      >
        <Ionicons name="log-out-outline" size={20} color={colors.error} />
        <AppText variant="label" color="error">
          {t('account.signOut')}
        </AppText>
      </Pressable>

      <LanguageSheet
        visible={sheet === 'language'}
        current={profile.locale}
        onClose={() => setSheet(null)}
      />
      <AboutSheet visible={sheet === 'about'} onClose={() => setSheet(null)} />
      <ConfirmDialog
        visible={confirmingSignOut}
        title={t('account.signOutConfirm.title')}
        message={t('account.signOutConfirm.message')}
        confirmLabel={t('account.signOut')}
        cancelLabel={t('common.cancel')}
        loading={signOutMutation.isPending}
        error={
          signOutMutation.isError ? t(`errors.${toAppErrorCode(signOutMutation.error)}`) : undefined
        }
        onConfirm={() => signOutMutation.mutate()}
        onCancel={() => setConfirmingSignOut(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },

  profile: {
    overflow: 'hidden',
    gap: spacing.lg,
    padding: 20,
    borderRadius: 32,
    backgroundColor: colors.brand,
    backgroundImage: gradients.brand,
    boxShadow: shadows.raised,
  },
  shapes: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  shape: {
    position: 'absolute',
    borderRadius: radii.full,
  },
  shapeFar: {
    width: 380,
    height: 380,
    top: -230,
    right: -150,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  shapeNear: {
    width: 320,
    height: 320,
    top: 40,
    right: -200,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  face: {
    overflow: 'hidden',
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  whoText: {
    flex: 1,
    gap: spacing.xxs,
  },
  edit: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
  editPressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },

  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget + spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.errorSurface,
  },
  signOutPressed: {
    opacity: 0.7,
  },
});
