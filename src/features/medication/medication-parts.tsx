import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { formatTime } from '@/features/events/event-format';
import type { FamilyMember } from '@/features/families/types';
import { AvatarPhoto } from '@/features/profile/avatar-photo';
import { colors, radii, spacing, type ColorToken } from '@/theme';

import { intakeState, type Intake, type IntakeState } from './medication-model';

/** A person's round mark: their photo, or their initial until it arrives. */
export function Face({ member, size = 40 }: { member: FamilyMember; size?: number }) {
  return (
    <View style={[styles.face, { width: size, height: size }]}>
      <AppText variant="label" color="brand">
        {member.displayName.trim().charAt(0).toLocaleUpperCase()}
      </AppText>
      <AvatarPhoto path={member.avatarPath} />
    </View>
  );
}

const stateLooks: Record<
  IntakeState,
  { icon: ComponentProps<typeof Ionicons>['name']; color: ColorToken }
> = {
  taken: { icon: 'checkmark-circle', color: 'success' },
  skipped: { icon: 'close-circle', color: 'error' },
  late: { icon: 'alert-circle', color: 'warning' },
  due: { icon: 'time', color: 'brand' },
  upcoming: { icon: 'ellipse-outline', color: 'textSecondary' },
};

/** The intakes of a day, one line each: the time, and in words how it went. */
export function TodayIntakes({ intakes, now }: { intakes: readonly Intake[]; now: Date }) {
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.today}>
      {intakes.map((intake) => {
        const state = intakeState(intake, now);
        const look = stateLooks[state];
        return (
          <View key={intake.id} style={styles.line} accessible>
            <Ionicons name={look.icon} size={20} color={colors[look.color]} />
            <AppText variant="bodyStrong" style={styles.time}>
              {formatTime(new Date(intake.dueAt), i18n.language)}
            </AppText>
            <View style={styles.fill}>
              <AppText color={state === 'upcoming' ? 'textSecondary' : look.color}>
                {t(`medication.state.${state}`)}
              </AppText>
              {/* Which medicines that time is. */}
              <AppText variant="caption" color="textSecondary">
                {intake.items.map((item) => item.name).join(', ')}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
    overflow: 'hidden',
  },
  today: {
    gap: spacing.sm,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  time: {
    minWidth: 72,
  },
  fill: {
    flex: 1,
  },
});
