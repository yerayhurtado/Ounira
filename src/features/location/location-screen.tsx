import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, ErrorState, InlineMessage, LoadingState } from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { FamilyTopBar } from '@/features/families/family-top-bar';
import { assignableKinds } from '@/features/families/permissions';
import type { Family } from '@/features/families/types';
import { familiesKey, useFamilyMembers } from '@/features/families/use-families';
import { toAppErrorCode } from '@/lib/errors';
import { getBackgroundPermission, getLocationPermission } from '@/lib/location/device-location';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { FamilyMap } from './family-map';
import { MemberLocationCard } from './member-location-card';
import { OwnSharingCard, type DevicePermissions } from './own-sharing-card';
import { useFamilyShares } from './use-location';
import { useNow } from './use-now';

/**
 * The Location tab. What it shows depends on the person's place in the family: an
 * adult sees where the children and elders are; a child or an elder sees their own
 * sharing and nobody else's. The screen only arranges it: what each one may read is
 * decided by the database.
 */
export function LocationScreen() {
  const family = useRequiredActiveFamily();
  const { userId } = useSignedInUser();
  const client = useQueryClient();

  // An adult may have changed this person's kind since the app last asked.
  useFocusEffect(
    useCallback(() => {
      void client.invalidateQueries({ queryKey: familiesKey(userId) });
    }, [client, userId]),
  );

  return (
    <Screen scroll>
      <FamilyTopBar />
      {family.kind === 'adult' ? (
        <CarerView family={family} />
      ) : (
        <DependentView family={family} kind={family.kind} userId={userId} />
      )}
    </Screen>
  );
}

function Heading({ subtitle }: { subtitle: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.title}>
      <AppText variant="display" accessibilityRole="header">
        {t('tabs.location')}
      </AppText>
      <AppText color="textSecondary">{subtitle}</AppText>
    </View>
  );
}

/** For an adult: the people the family looks after, and where each one is. */
function CarerView({ family }: { family: Family }) {
  const { t } = useTranslation();
  const router = useRouter();
  const focused = useIsFocused();
  const members = useFamilyMembers(family.id);
  const shares = useFamilyShares(family.id, focused);
  const now = useNow(focused);

  if (members.data === undefined || shares.data === undefined) {
    const failed = members.isError ? members : shares.isError ? shares : null;
    return (
      <>
        <Heading subtitle={t('location.carer.subtitle')} />
        {failed !== null ? (
          <ErrorState
            message={t(`errors.${toAppErrorCode(failed.error)}`)}
            retryLabel={t('common.retry')}
            onRetry={() => {
              void members.refetch();
              void shares.refetch();
            }}
          />
        ) : (
          <LoadingState label={t('common.loading')} />
        )}
      </>
    );
  }

  const byPerson = new Map(shares.data.map((share) => [share.userId, share]));
  const lookedAfter = members.data.flatMap((member) =>
    member.kind === 'adult' ? [] : [{ ...member, kind: member.kind }],
  );
  const mayAssign = assignableKinds(family.role, { role: 'member', isSelf: false }).length > 0;

  if (lookedAfter.length === 0) {
    return (
      <>
        <Heading subtitle={t('location.carer.subtitle')} />
        <View style={styles.empty}>
          <View style={styles.emptyMark}>
            <Ionicons name="location-outline" size={28} color={colors.brand} />
          </View>
          <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
            {t('location.carer.emptyTitle')}
          </AppText>
          <AppText color="textSecondary" style={styles.centered}>
            {t(mayAssign ? 'location.carer.emptyBody' : 'location.carer.emptyBodyMember')}
          </AppText>
          {mayAssign ? (
            <Button
              icon="people-outline"
              label={t('location.carer.openFamily')}
              onPress={() => router.navigate('/family')}
            />
          ) : null}
        </View>
      </>
    );
  }

  const someoneNotSharing = lookedAfter.some((member) => !byPerson.has(member.userId));
  const onMap = lookedAfter.flatMap((member) => {
    const position = byPerson.get(member.userId)?.position;
    return position == null
      ? []
      : [
          {
            id: member.userId,
            name: member.displayName,
            latitude: position.latitude,
            longitude: position.longitude,
            accuracyMeters: position.accuracyMeters,
          },
        ];
  });

  return (
    <>
      <Heading subtitle={t('location.carer.subtitle')} />
      {onMap.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('location.map.open')}
          onPress={() => router.push('/location-map')}
          style={({ pressed }) => [styles.preview, pressed && styles.previewPressed]}
        >
          <FamilyMap people={onMap} interactive={false} style={styles.previewMap} />
          <View style={styles.previewAction}>
            <Ionicons name="expand-outline" size={16} color={colors.brand} />
            <AppText variant="label" color="brand">
              {t('location.map.open')}
            </AppText>
          </View>
        </Pressable>
      ) : null}
      <View style={styles.list}>
        {lookedAfter.map((member) => {
          const share = byPerson.get(member.userId);
          return (
            <MemberLocationCard
              key={member.userId}
              name={member.displayName}
              kind={member.kind}
              share={share}
              now={now}
              onOpenMap={() =>
                router.push({ pathname: '/location-map', params: { person: member.userId } })
              }
            />
          );
        })}
        {someoneNotSharing ? (
          <InlineMessage tone="info">{t('location.carer.how')}</InlineMessage>
        ) : null}
      </View>
    </>
  );
}

/** For a child or an elder: their own sharing, on their own phone. */
function DependentView({
  family,
  kind,
  userId,
}: {
  family: Family;
  kind: 'child' | 'elder';
  userId: string;
}) {
  const { t } = useTranslation();
  const focused = useIsFocused();
  const shares = useFamilyShares(family.id, focused);
  const now = useNow(focused);

  // The permissions can be changed in the device settings while the app is away.
  const [permissions, setPermissions] = useState<DevicePermissions>({
    whileOpen: null,
    always: null,
  });
  useFocusEffect(
    useCallback(() => {
      let current = true;
      void Promise.all([getLocationPermission(), getBackgroundPermission()]).then(
        ([whileOpen, always]) => {
          if (current) {
            setPermissions({ whileOpen, always });
          }
        },
        () => undefined,
      );
      return () => {
        current = false;
      };
    }, []),
  );

  return (
    <>
      <Heading subtitle={t('location.own.subtitle')} />
      {shares.data === undefined ? (
        shares.isError ? (
          <ErrorState
            message={t(`errors.${toAppErrorCode(shares.error)}`)}
            retryLabel={t('common.retry')}
            onRetry={() => void shares.refetch()}
          />
        ) : (
          <LoadingState label={t('common.loading')} />
        )
      ) : (
        <OwnSharingCard
          familyId={family.id}
          familyName={family.name}
          kind={kind}
          share={shares.data.find((share) => share.userId === userId)}
          permissions={permissions}
          onPermissionsChange={setPermissions}
          now={now}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  title: {
    gap: spacing.xxs,
    marginBottom: spacing.xl,
  },
  list: {
    gap: spacing.md,
  },
  preview: {
    marginBottom: spacing.lg,
    borderRadius: radii.lg + spacing.xs,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    overflow: 'hidden',
  },
  previewPressed: {
    opacity: 0.9,
  },
  previewMap: {
    height: 190,
  },
  previewAction: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.lg + spacing.xs,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  emptyMark: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
