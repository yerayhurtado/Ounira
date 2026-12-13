import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import type { MemberKind } from '@/features/families/types';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { freshness, isPaused, type LocationShare } from './location-model';
import { updatedText } from './location-text';
import { AvatarPhoto } from '@/features/profile/avatar-photo';

export type MemberLocationCardProps = {
  name: string;
  /** Where the person's photo is stored, if they have one. */
  avatarPath?: string | null;
  kind: Exclude<MemberKind, 'adult'>;
  /** The person's share with this family, once they have turned it on. */
  share: LocationShare | undefined;
  now: Date;
  /** Opens the person's position in the device's maps app. */
  onOpenMap: () => void;
};

/**
 * One person the family looks after and what is known about where they are: how
 * fresh the position is and the way to see it on a map, or the reason there is none
 * (not turned on yet on their phone, paused, still waiting). A long silence is said
 * plainly, so nobody reads an old position as where the person is now.
 */
export function MemberLocationCard({
  name,
  avatarPath,
  kind,
  share,
  now,
  onOpenMap,
}: MemberLocationCardProps) {
  const { t } = useTranslation();
  const position = share?.position ?? null;
  const age = position !== null ? freshness(position, now) : null;
  const located = position !== null;

  return (
    <View style={[styles.card, !located && styles.cardQuiet]}>
      <View style={styles.head}>
        <View
          style={[styles.initial, located && styles.initialLocated]}
          importantForAccessibility="no"
          accessibilityElementsHidden
        >
          <AppText variant="bodyStrong" color={located ? 'textOnBrand' : 'textSecondary'}>
            {name.trim().charAt(0).toLocaleUpperCase()}
          </AppText>
          <AvatarPhoto path={avatarPath} />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyStrong">{name}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t(`kinds.${kind}.label`)}
          </AppText>
        </View>
      </View>

      {position === null ? (
        <AppText variant="caption" color="textSecondary">
          {share === undefined
            ? t('location.member.off')
            : isPaused(share)
              ? t('location.member.paused')
              : t('location.member.waiting')}
        </AppText>
      ) : (
        <>
          <View style={styles.facts}>
            <View style={styles.status}>
              <View
                style={[
                  styles.dot,
                  age === 'earlier' && styles.dotEarlier,
                  age === 'silent' && styles.dotSilent,
                ]}
              />
              <AppText
                variant="label"
                color={age === 'live' ? 'brand' : age === 'silent' ? 'warning' : 'text'}
              >
                {updatedText(position.recordedAt, now, t)}
              </AppText>
            </View>
            {age === 'silent' ? (
              <AppText variant="caption" color="textSecondary">
                {t('location.member.silentHint')}
              </AppText>
            ) : null}
            {position.accuracyMeters !== null ? (
              <AppText variant="caption" color="textSecondary">
                {t('location.member.accuracy', {
                  meters: Math.max(1, Math.round(position.accuracyMeters)),
                })}
              </AppText>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('location.member.openMapLabel', { name })}
            onPress={onOpenMap}
            style={({ pressed }) => [styles.map, pressed && styles.pressed]}
          >
            <Ionicons name="map-outline" size={20} color={colors.brand} />
            <AppText variant="label" color="brand">
              {t('location.member.openMap')}
            </AppText>
            <Ionicons name="arrow-forward" size={16} color={colors.brand} />
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg + spacing.xs,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  cardQuiet: {
    boxShadow: undefined,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'transparent',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  initial: {
    overflow: 'hidden',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  initialLocated: {
    backgroundColor: colors.brand,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  facts: {
    gap: spacing.xxs,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  dotEarlier: {
    backgroundColor: colors.borderStrong,
  },
  dotSilent: {
    backgroundColor: colors.warning,
  },
  map: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  pressed: {
    opacity: 0.75,
  },
});
