import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { getFirstWeekday } from '@/lib/i18n/device';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import type { EventFormState } from './event-form-model';
import {
  repeatChoices,
  repeatText,
  setRepeatEvery,
  toggleRepeatDay,
  type RepeatIssue,
} from './event-repeat-model';

type EventRepeatCardProps = {
  form: EventFormState;
  /** What stops it from being saved, once the person has tried. */
  issue: RepeatIssue;
  /** Editing a repeating event: it cannot be turned into one that happens once. */
  seriesOnly: boolean;
  /** The last day as text, when there is one. */
  untilText: string | null;
  onChange: (form: EventFormState) => void;
  onPickUntil: () => void;
};

// The third of January 2027 is a Sunday.
const weekdayName = (weekday: number, language: string, width: 'short' | 'long') =>
  new Intl.DateTimeFormat(language, { weekday: width, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2027, 0, 3 + weekday)),
  );

/**
 * Whether the event repeats: every week or every other week, on which days, and until
 * when. Shown under the event's own day and time, which are those of each time.
 */
export function EventRepeatCard({
  form,
  issue,
  seriesOnly,
  untilText,
  onChange,
  onPickUntil,
}: EventRepeatCardProps) {
  const { t, i18n } = useTranslation();
  const { repeat } = form;
  const firstWeekday = getFirstWeekday();
  const week = Array.from({ length: 7 }, (_, index) => (firstWeekday + index) % 7);

  return (
    <View style={styles.block}>
      <View style={styles.title}>
        <Ionicons name="repeat-outline" size={22} color={colors.brand} />
        <AppText variant="heading" accessibilityRole="header" style={styles.fill}>
          {t('events.repeat.title')}
        </AppText>
      </View>
      <View style={styles.card}>
        <View accessibilityRole="radiogroup" style={styles.pills}>
          {repeatChoices
            .filter((every) => !seriesOnly || every !== 0)
            .map((every) => (
              <Pill
                key={every}
                role="radio"
                label={t(`events.repeat.every.${every}`)}
                chosen={repeat.every === every}
                onPress={() => onChange(setRepeatEvery(form, every))}
              />
            ))}
        </View>

        {repeat.every !== 0 ? (
          <>
            <View style={styles.part}>
              <AppText variant="caption" color="textSecondary">
                {t('events.repeat.days')}
              </AppText>
              <View style={styles.days}>
                {week.map((weekday) => {
                  const chosen = repeat.weekdays.includes(weekday);
                  return (
                    <Pressable
                      key={weekday}
                      accessibilityRole="checkbox"
                      accessibilityLabel={weekdayName(weekday, i18n.language, 'long')}
                      aria-checked={chosen}
                      onPress={() => onChange(toggleRepeatDay(form, weekday))}
                      style={({ pressed }) => [
                        styles.day,
                        chosen && styles.chosen,
                        pressed && styles.pressed,
                      ]}
                    >
                      <AppText variant="label" color={chosen ? 'textOnBrand' : 'text'}>
                        {weekdayName(weekday, i18n.language, 'short')}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.part}>
              <AppText variant="caption" color="textSecondary">
                {t('events.repeat.until')}
              </AppText>
              <View accessibilityRole="radiogroup" style={styles.pills}>
                <Pill
                  role="radio"
                  label={t('events.repeat.noEnd')}
                  chosen={repeat.until === null}
                  onPress={() => onChange({ ...form, repeat: { ...repeat, until: null } })}
                />
                <Pill
                  role="radio"
                  label={untilText ?? t('events.repeat.pickEnd')}
                  spokenLabel={
                    untilText !== null
                      ? t('events.repeat.untilDay', { day: untilText })
                      : t('events.repeat.pickEnd')
                  }
                  chosen={repeat.until !== null}
                  invalid={issue === 'untilBeforeStart'}
                  onPress={onPickUntil}
                />
              </View>
            </View>
          </>
        ) : null}
      </View>

      {issue !== null ? (
        <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
          {t(`events.repeat.issue.${issue}`)}
        </AppText>
      ) : repeat.every !== 0 ? (
        <AppText variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
          {repeatText(repeat, i18n.language, firstWeekday, t)}
        </AppText>
      ) : null}
    </View>
  );
}

function Pill({
  role,
  label,
  spokenLabel,
  chosen,
  invalid = false,
  onPress,
}: {
  role: 'radio';
  label: string;
  spokenLabel?: string;
  chosen: boolean;
  invalid?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={spokenLabel ?? label}
      aria-checked={chosen}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        chosen && styles.chosen,
        invalid && styles.invalid,
        pressed && styles.pressed,
      ]}
    >
      <AppText
        variant="label"
        color={invalid ? 'error' : chosen ? 'textOnBrand' : 'text'}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.md,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fill: {
    flex: 1,
  },
  card: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  part: {
    gap: spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    justifyContent: 'center',
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  day: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  chosen: {
    backgroundColor: colors.brand,
  },
  invalid: {
    backgroundColor: colors.errorSurface,
  },
  pressed: {
    opacity: 0.7,
  },
});
