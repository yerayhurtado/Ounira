import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import {
  AppText,
  Button,
  ErrorState,
  InlineMessage,
  RowBone,
  Skeleton,
  SkeletonCard,
  useFeedback,
} from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { addDays, localDay, type CalendarDay } from '@/features/events/calendar-dates';
import { formatDayShort } from '@/features/events/event-format';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { sharesCustody, type Family, type FamilyMember } from '@/features/families/types';
import { useFamilyMembers } from '@/features/families/use-families';
import { weekdayLabel } from '@/features/medication/medication-text';
import { toAppErrorCode } from '@/lib/errors';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import {
  cycleWeeks,
  isSamePattern,
  mondayOf,
  paintDay,
  patternFrom,
  resizePattern,
  toCustodyDraft,
  weekOf,
  type CustodyPattern,
  type CustodySchedule,
} from './custody-model';
import { canWriteCustody } from './custody-permissions';
import { useCustody, useSaveCustody } from './use-custody';

/** Which adult has the children each day, for a family that shares their custody. */
export function CustodyScreen() {
  const { t } = useTranslation();
  const family = useRequiredActiveFamily();
  const allowed = family.kind === 'adult' && sharesCustody(family);
  const members = useFamilyMembers(family.id);
  const custody = useCustody(family.id, allowed);

  if (!allowed) {
    return (
      <Screen scroll hasHeader>
        <InlineMessage tone="info">
          {t(family.kind === 'adult' ? 'custody.notShared' : 'custody.adultsOnly')}
        </InlineMessage>
      </Screen>
    );
  }

  if (members.isSuccess && custody.isSuccess) {
    return (
      <CustodyEditor
        // A change made by another adult meanwhile starts the screen again from it.
        key={custody.data?.updatedAt ?? 'new'}
        family={family}
        adults={members.data.filter((member) => member.kind === 'adult')}
        schedule={custody.data}
      />
    );
  }

  const failed = members.isError ? members : custody.isError ? custody : null;
  return (
    <Screen scroll hasHeader>
      {failed !== null ? (
        <ErrorState
          error={failed.error}
          retrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Skeleton>
          <SkeletonCard>
            {(['52%', '40%', '46%'] as const).map((title) => (
              <RowBone key={title} title={title} caption="70%" />
            ))}
          </SkeletonCard>
        </Skeleton>
      )}
    </Screen>
  );
}

/** A different look for each adult, so that a week reads at a glance. The letter says who. */
const tones = [
  { backgroundColor: colors.brand },
  { backgroundColor: colors.info },
  { backgroundColor: colors.warning },
  { backgroundColor: colors.textSecondary },
] as const;

const toneOf = (index: number) => tones[index % tones.length] ?? tones[0];

const initialOf = (member: FamilyMember) => member.displayName.trim().charAt(0).toLocaleUpperCase();

function CustodyEditor({
  family,
  adults,
  schedule,
}: {
  family: Family;
  adults: FamilyMember[];
  schedule: CustodySchedule | null;
}) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const { userId } = useSignedInUser();
  const save = useSaveCustody(family.id);
  const [today] = useState(() => localDay(new Date()));
  const [initial] = useState(() =>
    patternFrom(
      schedule,
      today,
      adults.map((adult) => adult.userId),
    ),
  );
  const [pattern, setPattern] = useState(initial);
  // Whose days are being marked: the person picks someone, then touches their days.
  const [brush, setBrush] = useState<string | null>(userId);

  const mayWrite = canWriteCustody(family);
  const unchanged = schedule !== null && isSamePattern(initial, pattern);
  const monday = mondayOf(today);
  const nameOf = (id: string) => {
    const adult = adults.find((member) => member.userId === id);
    return adult === undefined
      ? t('custody.someone')
      : adult.userId === userId
        ? t('family.memberYou', { name: adult.displayName })
        : adult.displayName;
  };
  const changedBy =
    schedule === null
      ? null
      : schedule.updatedBy === userId
        ? t('custody.changedByYou', {
            date: formatDayShort(localDay(new Date(schedule.updatedAt)), i18n.language),
          })
        : t('custody.changedBy', {
            name: schedule.updatedBy !== null ? nameOf(schedule.updatedBy) : t('custody.someone'),
            date: formatDayShort(localDay(new Date(schedule.updatedAt)), i18n.language),
          });

  return (
    <Screen
      scroll
      hasHeader
      footer={
        mayWrite ? (
          <>
            {save.isError ? (
              <InlineMessage tone="error">
                {t(`errors.${toAppErrorCode(save.error)}`)}
              </InlineMessage>
            ) : null}
            <Button
              label={t('common.save')}
              icon="checkmark"
              loading={save.isPending}
              disabled={unchanged}
              onPress={() =>
                save.mutate(toCustodyDraft(pattern, today), {
                  onSuccess: () => {
                    router.back();
                    feedback.notify(
                      t('custody.saved'),
                      adults.length > 1 ? t('custody.savedDetail') : undefined,
                    );
                  },
                })
              }
            />
          </>
        ) : undefined
      }
    >
      <View style={styles.sections}>
        <View style={styles.intro}>
          <AppText variant="title">{t('custody.heading')}</AppText>
          <AppText color="textSecondary">{t('custody.body')}</AppText>
        </View>

        {schedule === null && !mayWrite ? (
          <InlineMessage tone="info">{t('custody.empty')}</InlineMessage>
        ) : null}

        {mayWrite ? (
          <>
            <View style={styles.block}>
              <AppText variant="heading" accessibilityRole="header">
                {t('custody.repeats')}
              </AppText>
              <View accessibilityRole="radiogroup" style={styles.segments}>
                {cycleWeeks.map((weeks) => {
                  const chosen = pattern.weeks === weeks;
                  return (
                    <Pressable
                      key={weeks}
                      accessibilityRole="radio"
                      accessibilityLabel={t('custody.everyWeeks', { count: weeks })}
                      aria-checked={chosen}
                      onPress={() => setPattern(resizePattern(pattern, weeks))}
                      style={({ pressed }) => [
                        styles.segment,
                        chosen && styles.segmentChosen,
                        pressed && styles.pressed,
                      ]}
                    >
                      <AppText variant="label" color={chosen ? 'textOnBrand' : 'text'}>
                        {t('custody.everyWeeks', { count: weeks })}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.block}>
              <View style={styles.blockText}>
                <AppText variant="heading" accessibilityRole="header">
                  {t('custody.who')}
                </AppText>
                <AppText variant="caption" color="textSecondary">
                  {t('custody.whoHelper')}
                </AppText>
              </View>
              <View accessibilityRole="radiogroup" style={styles.brushes}>
                {adults.map((adult, index) => (
                  <Brush
                    key={adult.userId}
                    label={nameOf(adult.userId)}
                    letter={initialOf(adult)}
                    tone={toneOf(index)}
                    chosen={brush === adult.userId}
                    onPress={() => setBrush(adult.userId)}
                  />
                ))}
                <Brush
                  label={t('custody.nobody')}
                  chosen={brush === null}
                  onPress={() => setBrush(null)}
                />
              </View>
            </View>
          </>
        ) : null}

        {Array.from({ length: pattern.weeks }, (_, week) => (
          <Week
            key={week}
            title={t(`custody.weekLabel.${Math.min(week, 3)}` as 'custody.weekLabel.0')}
            first={addDays(monday, week * 7)}
            positions={weekOf(pattern, week)}
            pattern={pattern}
            adults={adults}
            nameOf={nameOf}
            disabled={!mayWrite || save.isPending}
            onDay={(position) => setPattern(paintDay(pattern, position, brush))}
          />
        ))}

        <View style={styles.notes}>
          {changedBy !== null ? (
            <AppText variant="caption" color="textSecondary">
              {changedBy}
            </AppText>
          ) : null}
          <InlineMessage tone="info">{t('custody.effect')}</InlineMessage>
          {!mayWrite ? (
            <AppText variant="caption" color="textSecondary">
              {t('custody.readOnly')}
            </AppText>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

function Brush({
  label,
  letter,
  tone,
  chosen,
  onPress,
}: {
  label: string;
  letter?: string;
  tone?: { backgroundColor: string };
  chosen: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={chosen}
      onPress={onPress}
      style={({ pressed }) => [
        styles.brush,
        chosen && styles.brushChosen,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.face, tone ?? styles.faceEmpty]}>
        {letter !== undefined ? (
          <AppText variant="label" color="textOnBrand">
            {letter}
          </AppText>
        ) : null}
      </View>
      <AppText variant="label" numberOfLines={1} style={styles.brushLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** One week of the cycle: its seven days, and under them the same said in words. */
function Week({
  title,
  first,
  positions,
  pattern,
  adults,
  nameOf,
  disabled,
  onDay,
}: {
  title: string;
  first: CalendarDay;
  positions: number[];
  pattern: CustodyPattern;
  adults: FamilyMember[];
  nameOf: (id: string) => string;
  disabled: boolean;
  onDay: (position: number) => void;
}) {
  const { t, i18n } = useTranslation();
  // Custody weeks run from Monday; the days of the week are numbered from Sunday.
  const weekdayAt = (index: number) => (index + 1) % 7;
  const summary = adults
    .map((adult) => ({
      adult,
      days: positions
        .map((position, index) => ({ position, index }))
        .filter(({ position }) => pattern.days[position] === adult.userId)
        .map(({ index }) => weekdayLabel(weekdayAt(index), i18n.language)),
    }))
    .filter(({ days }) => days.length > 0);

  return (
    <View style={styles.block}>
      <View style={styles.weekTitle}>
        <AppText variant="heading" accessibilityRole="header" style={styles.fill}>
          {title}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {t('custody.weekRange', {
            from: formatDayShort(first, i18n.language),
            to: formatDayShort(addDays(first, 6), i18n.language),
          })}
        </AppText>
      </View>
      <View style={styles.card}>
        <View style={styles.days}>
          {positions.map((position, index) => {
            const who = pattern.days[position] ?? null;
            const adultIndex = adults.findIndex((adult) => adult.userId === who);
            const adult = adults[adultIndex];
            const dayName = weekdayLabel(weekdayAt(index), i18n.language, 'long');
            return (
              <Pressable
                key={position}
                accessibilityRole="button"
                accessibilityLabel={
                  who !== null
                    ? t('custody.dayWith', { day: dayName, name: nameOf(who) })
                    : t('custody.dayWithNobody', { day: dayName })
                }
                disabled={disabled}
                onPress={() => onDay(position)}
                style={({ pressed }) => [styles.day, pressed && styles.pressed]}
              >
                <AppText variant="caption" color="textSecondary">
                  {weekdayLabel(weekdayAt(index), i18n.language)}
                </AppText>
                <View
                  style={[styles.face, adult !== undefined ? toneOf(adultIndex) : styles.faceEmpty]}
                >
                  {adult !== undefined ? (
                    <AppText variant="label" color="textOnBrand">
                      {initialOf(adult)}
                    </AppText>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.summary}>
          {summary.length === 0 ? (
            <AppText variant="caption" color="textSecondary">
              {t('custody.weekEmpty')}
            </AppText>
          ) : (
            summary.map(({ adult, days }) => (
              <AppText key={adult.userId} variant="caption" color="textSecondary">
                {t('custody.weekSummary', { name: nameOf(adult.userId), days: days.join(', ') })}
              </AppText>
            ))
          )}
        </View>
      </View>
    </View>
  );
}

const faceSize = 32;

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  intro: {
    gap: spacing.xs,
  },
  block: {
    gap: spacing.md,
  },
  blockText: {
    gap: spacing.xxs,
  },
  fill: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  segments: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  segment: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  segmentChosen: {
    backgroundColor: colors.brand,
  },
  brushes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  brush: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    maxWidth: '100%',
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  brushChosen: {
    borderColor: colors.brand,
  },
  brushLabel: {
    flexShrink: 1,
  },
  face: {
    width: faceSize,
    height: faceSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  faceEmpty: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  weekTitle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  card: {
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  days: {
    flexDirection: 'row',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: minTouchTarget + spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  summary: {
    gap: spacing.xxs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
  },
  notes: {
    gap: spacing.md,
  },
});
