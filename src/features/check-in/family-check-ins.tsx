import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { formatTime } from '@/features/events/event-format';
import { AvatarPhoto } from '@/features/profile/avatar-photo';
import { colors, minTouchTarget, radii, shadows, spacing, useDisplayScale } from '@/theme';

import type { ElderToday } from './check-in-model';
import { MoodFace, moodTones } from './mood-face';

/**
 * What the adults see: each elder of the family and how they said they are today.
 * Someone who has said nothing is shown as that, and nothing more is read into it.
 */
export function FamilyCheckIns({
  elders,
  onOpen,
}: {
  elders: readonly ElderToday[];
  onOpen: (userId: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const scale = useDisplayScale();

  return (
    <View style={styles.card}>
      {elders.map(({ member, state, answeredAt }, index) => {
        const answered = state !== 'off' && state !== 'waiting';
        const status = answered
          ? t('checkIn.family.said', {
              mood: t(`checkIn.moods.${state}`),
              time: formatTime(new Date(answeredAt ?? ''), i18n.language),
            })
          : t(`checkIn.family.${state}`);
        return (
          <Pressable
            key={member.userId}
            accessibilityRole="button"
            accessibilityLabel={t('checkIn.family.row', { name: member.displayName, status })}
            onPress={() => onOpen(member.userId)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.rowDivider,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.avatar}>
              <AppText variant="label" color="brand">
                {member.displayName.trim().charAt(0).toLocaleUpperCase()}
              </AppText>
              <AvatarPhoto path={member.avatarPath} />
            </View>
            <View style={styles.text}>
              <AppText variant="bodyStrong" numberOfLines={1}>
                {member.displayName}
              </AppText>
              <AppText variant="label" color={answered ? moodTones[state].text : 'textSecondary'}>
                {status}
              </AppText>
            </View>
            {answered ? (
              <MoodFace mood={state} size={32 * scale} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  avatar: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
    overflow: 'hidden',
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
});
