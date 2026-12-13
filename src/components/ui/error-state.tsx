import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, View } from 'react-native';

import { describeProblem, type AppErrorCode } from '@/lib/errors';
import { useEntrance } from '@/lib/motion/entrance';
import { colors, radii, shadows, spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * The ways a screen can fail, as a person would tell them apart: by whose problem it
 * is and what they can do about it. `crash` is ours alone: the screen itself broke.
 */
export type ErrorKind =
  'offline' | 'unavailable' | 'outdated' | 'forbidden' | 'missing' | 'busy' | 'unknown' | 'crash';

const kindOfCode: Partial<Record<AppErrorCode, ErrorKind>> = {
  network: 'offline',
  service_unavailable: 'unavailable',
  out_of_date: 'outdated',
  not_authorized: 'forbidden',
  event_not_found: 'missing',
  rate_limited: 'busy',
  unknown: 'unknown',
};

const iconOfKind: Record<ErrorKind, IconName> = {
  offline: 'cloud-offline-outline',
  unavailable: 'pulse-outline',
  outdated: 'sync-outline',
  forbidden: 'lock-closed-outline',
  missing: 'calendar-clear-outline',
  busy: 'hourglass-outline',
  unknown: 'help-buoy-outline',
  crash: 'bandage-outline',
};

export type ErrorStateProps = {
  /** Whatever the request threw. The view works out what to say about it. */
  error: unknown;
  /** Asks again. Left out, the view only explains. */
  onRetry?: () => void;
  /** `true` while asking again, so the button shows that something is happening. */
  retrying?: boolean;
  /** For a part of a screen that failed while the rest works: one quiet block. */
  compact?: boolean;
  /** Says what kind of failure this is when the error itself cannot (a crash). */
  kind?: ErrorKind;
};

/**
 * Shown when a screen, or a part of one, could not be loaded. It says what happened
 * in plain words, whose problem it is, what the person can try, and offers to ask
 * again. The failure's own code sits at the bottom, to quote when asking for help.
 */
export function ErrorState({
  error,
  onRetry,
  retrying = false,
  compact = false,
  kind,
}: ErrorStateProps) {
  const { t } = useTranslation();
  const entrance = useEntrance(3, true);
  const problem = describeProblem(error);
  const shown = kind ?? kindOfCode[problem.code] ?? 'unknown';

  // A failure with no page of its own (a rule the database refused, say) still has
  // its one-line explanation: better that than "we cannot tell you why".
  const explained = kind === undefined && kindOfCode[problem.code] === undefined;
  const body = explained ? t(`errors.${problem.code}`) : t(`errorState.${shown}.body`);
  const title = t(`errorState.${shown}.title`);

  const tips: { icon: IconName; text: string }[] = explained
    ? []
    : {
        offline: [
          { icon: 'wifi-outline' as const, text: t('errorState.offline.tipNetwork') },
          { icon: 'airplane-outline' as const, text: t('errorState.offline.tipAirplane') },
          { icon: 'refresh-outline' as const, text: t('errorState.offline.tipRetry') },
        ],
        unavailable: [
          { icon: 'time-outline' as const, text: t('errorState.unavailable.tipWait') },
          { icon: 'power-outline' as const, text: t('errorState.unavailable.tipReopen') },
        ],
        outdated: [
          { icon: 'cloud-download-outline' as const, text: t('errorState.outdated.tipUpdate') },
          { icon: 'time-outline' as const, text: t('errorState.outdated.tipLater') },
        ],
        forbidden: [
          { icon: 'people-outline' as const, text: t('errorState.forbidden.tipAsk') },
          { icon: 'arrow-back-outline' as const, text: t('errorState.forbidden.tipBack') },
        ],
        missing: [{ icon: 'calendar-outline' as const, text: t('errorState.missing.tipCalendar') }],
        busy: [{ icon: 'time-outline' as const, text: t('errorState.busy.tipWait') }],
        unknown: [
          { icon: 'refresh-outline' as const, text: t('errorState.unknown.tipRetry') },
          { icon: 'power-outline' as const, text: t('errorState.unknown.tipReopen') },
        ],
        crash: [
          { icon: 'refresh-outline' as const, text: t('errorState.crash.tipRetry') },
          { icon: 'power-outline' as const, text: t('errorState.crash.tipReopen') },
        ],
      }[shown];

  if (compact) {
    return (
      <View style={styles.compact} accessibilityRole="alert">
        <View style={styles.compactText}>
          <View style={styles.compactMark}>
            <Ionicons name={iconOfKind[shown]} size={20} color={colors.brand} />
          </View>
          <View style={styles.fill}>
            <AppText variant="bodyStrong">{title}</AppText>
            <AppText variant="caption" color="textSecondary">
              {body}
            </AppText>
          </View>
        </View>
        {onRetry !== undefined ? (
          <Button
            label={t('common.retry')}
            icon="refresh"
            variant="secondary"
            loading={retrying}
            onPress={onRetry}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.lead, entrance.rise(0, 12)]} accessibilityRole="alert">
        {/* The mark sits in the same soft shapes as the page behind it. */}
        <View style={styles.halo} importantForAccessibility="no" accessibilityElementsHidden>
          <View style={styles.disc}>
            <Ionicons name={iconOfKind[shown]} size={34} color={colors.brand} />
          </View>
          <View style={styles.notice} />
        </View>
        <AppText variant="title" accessibilityRole="header" style={styles.centered}>
          {title}
        </AppText>
        <AppText color="textSecondary" style={styles.centered}>
          {body}
        </AppText>
      </Animated.View>

      {tips.length > 0 ? (
        <Animated.View style={[styles.card, entrance.rise(1, 12)]}>
          <AppText variant="label" color="textSecondary">
            {t('errorState.whatToDo')}
          </AppText>
          {tips.map((tip) => (
            <View key={tip.text} style={styles.tip}>
              <View style={styles.tipMark}>
                <Ionicons name={tip.icon} size={18} color={colors.brand} />
              </View>
              <AppText style={styles.fill}>{tip.text}</AppText>
            </View>
          ))}
        </Animated.View>
      ) : null}

      <Animated.View style={[styles.foot, entrance.fade(2)]}>
        {onRetry !== undefined ? (
          <Button label={t('common.retry')} icon="refresh" loading={retrying} onPress={onRetry} />
        ) : null}
        {problem.reference !== null ? (
          <AppText variant="caption" color="textSecondary" selectable style={styles.centered}>
            {t('errorState.reference', { code: problem.reference })}
          </AppText>
        ) : null}
        {__DEV__ && problem.detail !== null ? (
          <View style={styles.detail}>
            <AppText variant="caption" color="textSecondary">
              {t('errorState.devOnly')}
            </AppText>
            <AppText variant="caption" selectable>
              {problem.detail}
            </AppText>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const haloSize = 116;
const discSize = 76;

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.xl,
  },
  lead: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  halo: {
    width: haloSize,
    height: haloSize,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  disc: {
    width: discSize,
    height: discSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  /** A small warm point on the mark: something here needs a look. */
  notice: {
    position: 'absolute',
    top: (haloSize - discSize) / 2 - 1,
    right: (haloSize - discSize) / 2 - 1,
    width: 18,
    height: 18,
    borderRadius: radii.full,
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.warning,
  },
  centered: {
    textAlign: 'center',
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  tipMark: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  fill: {
    flex: 1,
  },
  foot: {
    gap: spacing.md,
  },
  detail: {
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  compact: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceMuted,
  },
  compactText: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  compactMark: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
  },
});
