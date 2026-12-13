import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, InlineMessage, useFeedback } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import {
  openDeviceSettings,
  requestBackgroundPermission,
  requestLocationPermission,
  type LocationPermission,
} from '@/lib/location/device-location';
import { colors, gradients, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { isPaused, type LocationShare } from './location-model';
import { updatedText } from './location-text';
import { usePauseShare, useStartShare } from './use-location';

/** What this phone is allowed to do. Each is `null` while it is not known yet. */
export type DevicePermissions = {
  whileOpen: LocationPermission | null;
  always: LocationPermission | null;
};

export type OwnSharingCardProps = {
  familyId: string;
  familyName: string;
  /** How the family looks after the person holding this phone. */
  kind: 'child' | 'elder';
  /** The person's own share with this family, once it has been turned on. */
  share: LocationShare | undefined;
  permissions: DevicePermissions;
  onPermissionsChange: (permissions: DevicePermissions) => void;
  now: Date;
};

/**
 * What a child or an elder sees about their own location: who can see it, whether
 * this phone is really sending it, and what they can do about it. It is turned on
 * here, on the person's own phone. An elder can pause and resume; a child has no
 * such control, and the card says who does.
 */
export function OwnSharingCard({
  familyId,
  familyName,
  kind,
  share,
  permissions,
  onPermissionsChange,
  now,
}: OwnSharingCardProps) {
  const { t } = useTranslation();
  const feedback = useFeedback();
  const start = useStartShare(familyId);
  const pause = usePauseShare(familyId);
  // True while the system's own permission dialogs are open.
  const [asking, setAsking] = useState(false);

  /** Asks for what is missing. Answers whether the phone may at least share while the app is open. */
  async function allow(): Promise<boolean> {
    setAsking(true);
    // A device that cannot even ask is treated as one that said no.
    const whileOpen = await requestLocationPermission().catch(() => 'denied' as const);
    const always =
      whileOpen === 'granted' ? await requestBackgroundPermission() : permissions.always;
    setAsking(false);
    onPermissionsChange({ whileOpen, always });
    return whileOpen === 'granted';
  }

  async function turnOn() {
    start.reset();
    // The phone agrees first: nothing reaches the family before that.
    if (await allow()) {
      start.mutate(undefined, { onSuccess: () => feedback.notify(t('location.own.started')) });
    }
  }

  const refused = permissions.whileOpen === 'denied' || permissions.whileOpen === 'blocked';
  const permissionHelp = refused ? (
    <View style={styles.help}>
      <InlineMessage tone="info">
        {t(
          permissions.whileOpen === 'blocked'
            ? 'location.permission.blocked'
            : 'location.permission.denied',
        )}
      </InlineMessage>
      {permissions.whileOpen === 'blocked' ? (
        <Button
          variant="secondary"
          icon="settings-outline"
          label={t('location.permission.openSettings')}
          onPress={() => void openDeviceSettings()}
        />
      ) : null}
    </View>
  ) : null;

  if (share === undefined || isPaused(share)) {
    const paused = share !== undefined;
    return (
      <View style={styles.idle}>
        <View style={styles.head}>
          <View style={styles.idleMark}>
            <Ionicons
              name={paused ? 'pause-outline' : 'navigate-outline'}
              size={22}
              color={colors.brand}
            />
          </View>
          <AppText variant="heading" accessibilityRole="header" style={styles.fill}>
            {t(paused ? 'location.own.pausedTitle' : 'location.own.offTitle')}
          </AppText>
        </View>
        <AppText color="textSecondary">
          {t(
            paused
              ? 'location.own.pausedBody'
              : kind === 'elder'
                ? 'location.own.offBodyElder'
                : 'location.own.offBodyChild',
            { family: familyName },
          )}
        </AppText>
        {permissionHelp}
        {start.isError ? (
          <InlineMessage tone="error">{t(`errors.${toAppErrorCode(start.error)}`)}</InlineMessage>
        ) : null}
        <Button
          icon="navigate"
          label={t(paused ? 'location.own.resume' : 'location.own.turnOn')}
          loading={asking || start.isPending}
          onPress={() => void turnOn()}
        />
      </View>
    );
  }

  const notSending = permissions.whileOpen !== null && permissions.whileOpen !== 'granted';
  const onlyWhileOpen =
    !notSending && permissions.always !== null && permissions.always !== 'granted';

  return (
    <View style={styles.sharing}>
      <View style={styles.shapes} pointerEvents="none" aria-hidden>
        <View style={[styles.shape, styles.shapeLarge]} />
        <View style={[styles.shape, styles.shapeSmall]} />
      </View>
      <View style={styles.head}>
        <View style={styles.liveMark}>
          <Ionicons name="navigate" size={20} color={colors.brand} />
        </View>
        <AppText
          variant="heading"
          color="textOnBrand"
          accessibilityRole="header"
          style={styles.fill}
        >
          {t('location.own.onTitle')}
        </AppText>
      </View>
      <AppText color="textOnBrand">{t('location.own.onBody', { family: familyName })}</AppText>
      <AppText variant="caption" color="textOnBrandSecondary">
        {notSending
          ? t('location.permission.lost')
          : share.position !== null
            ? updatedText(share.position.recordedAt, now, t)
            : t('location.own.locating')}
      </AppText>

      {notSending || onlyWhileOpen ? (
        <View style={styles.warning}>
          {onlyWhileOpen ? (
            <AppText variant="caption" color="text">
              {t('location.permission.onlyWhileOpen')}
            </AppText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(
              notSending && permissions.whileOpen !== 'blocked'
                ? 'location.permission.allow'
                : 'location.permission.openSettings',
            )}
            onPress={() =>
              void (notSending && permissions.whileOpen !== 'blocked'
                ? allow()
                : openDeviceSettings())
            }
            style={({ pressed }) => [styles.warningButton, pressed && styles.pressed]}
          >
            <Ionicons name="settings-outline" size={18} color={colors.textOnBrand} />
            <AppText variant="label" color="textOnBrand">
              {t(
                notSending && permissions.whileOpen !== 'blocked'
                  ? 'location.permission.allow'
                  : 'location.permission.openSettings',
              )}
            </AppText>
          </Pressable>
        </View>
      ) : null}

      {kind === 'elder' ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('location.own.pause')}
            accessibilityState={{ busy: pause.isPending, disabled: pause.isPending }}
            disabled={pause.isPending}
            onPress={() =>
              pause.mutate(undefined, {
                onSuccess: () => feedback.notify(t('location.own.paused')),
              })
            }
            style={({ pressed }) => [styles.pause, pressed && styles.pressed]}
          >
            <Ionicons name="pause-circle-outline" size={20} color={colors.textOnBrand} />
            <AppText variant="label" color="textOnBrand">
              {t('location.own.pause')}
            </AppText>
          </Pressable>
          {pause.isError ? (
            <AppText variant="caption" color="textOnBrand" accessibilityRole="alert">
              {t(`errors.${toAppErrorCode(pause.error)}`)}
            </AppText>
          ) : null}
        </>
      ) : (
        <AppText variant="caption" color="textOnBrandSecondary">
          {t('location.own.childNote')}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  pressed: {
    opacity: 0.8,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  idle: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.lg + spacing.xs,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  idleMark: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  help: {
    gap: spacing.sm,
  },
  sharing: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.lg + spacing.sm,
    backgroundColor: colors.brand,
    backgroundImage: gradients.brand,
    boxShadow: shadows.raised,
    overflow: 'hidden',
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
    backgroundColor: colors.textOnBrand,
    opacity: 0.06,
  },
  shapeLarge: {
    width: 260,
    height: 260,
    top: -90,
    right: -100,
  },
  shapeSmall: {
    width: 150,
    height: 150,
    bottom: -70,
    right: 40,
  },
  liveMark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.textOnBrand,
  },
  warning: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.warningSurface,
  },
  warningButton: {
    alignSelf: 'flex-start',
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  pause: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.textOnBrand,
  },
});
