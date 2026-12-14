import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button } from '@/components/ui';
import { colors, fontFamily, minTouchTarget, radii, spacing } from '@/theme';

import type { ClockTime } from './event-form-model';
import { formatHour, formatTime } from './event-format';

export type TimePickerSheetProps = {
  visible: boolean;
  title: string;
  value: ClockTime;
  /** Called on every tap: the form shows the new time straight away. */
  onChange: (time: ClockTime) => void;
  onClose: () => void;
};

const hours = Array.from({ length: 24 }, (_, hour) => hour);
const minuteSteps = Array.from({ length: 12 }, (_, step) => step * 5);
const two = (value: number) => String(value).padStart(2, '0');

/** The five minutes that start at the step a minute belongs to: 21 gives 20 to 24. */
export function minutesAround(minutes: number): number[] {
  const start = Math.floor(minutes / 5) * 5;
  return [0, 1, 2, 3, 4].map((offset) => start + offset);
}

/**
 * Choosing a time: first the hour, then the minutes, one thing on screen at a time.
 * Minutes are chosen in fives, and the row under them gives the exact minute, so any
 * time can be set in three taps. Built from plain buttons so it behaves the same on
 * both platforms and with a screen reader, and needs no native picker.
 */
export function TimePickerSheet({
  visible,
  title,
  value,
  onChange,
  onClose,
}: TimePickerSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} title={title} closeLabel={t('common.close')} onClose={onClose}>
      <TimePicker value={value} onChange={onChange} onClose={onClose} />
    </BottomSheet>
  );
}

/** Mounted each time the sheet opens, so it always starts by asking for the hour. */
function TimePicker({
  value,
  onChange,
  onClose,
}: Pick<TimePickerSheetProps, 'value' | 'onChange' | 'onClose'>) {
  const { t, i18n } = useTranslation();
  const [part, setPart] = useState<'hour' | 'minutes'>('hour');
  const spoken = (time: ClockTime) =>
    formatTime(new Date(2027, 0, 1, time.hours, time.minutes), i18n.language);

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <AppText variant="display" style={styles.current} accessibilityLiveRegion="polite">
          {spoken(value)}
        </AppText>

        <View style={styles.parts} accessibilityRole="tablist">
          {(['hour', 'minutes'] as const).map((option) => {
            const selected = option === part;
            return (
              <Pressable
                key={option}
                accessibilityRole="tab"
                accessibilityLabel={t(`events.form.${option}`)}
                aria-selected={selected}
                onPress={() => setPart(option)}
                style={[styles.part, selected && styles.partSelected]}
              >
                <AppText
                  variant="label"
                  color={selected ? 'brand' : 'textSecondary'}
                  maxFontSizeMultiplier={1.3}
                >
                  {t(`events.form.${option}`)}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {part === 'hour' ? (
          <View style={styles.grid} accessibilityRole="radiogroup">
            {hours.map((hour) => (
              <Choice
                key={hour}
                label={formatHour(hour, i18n.language)}
                spokenLabel={spoken({ hours: hour, minutes: value.minutes })}
                selected={hour === value.hours}
                onPress={() => {
                  onChange({ hours: hour, minutes: value.minutes });
                  // The minutes come next, without another tap.
                  setPart('minutes');
                }}
              />
            ))}
          </View>
        ) : (
          <>
            <View style={styles.grid} accessibilityRole="radiogroup">
              {minuteSteps.map((minutes) => (
                <Choice
                  key={minutes}
                  label={two(minutes)}
                  spokenLabel={spoken({ hours: value.hours, minutes })}
                  selected={minutes === value.minutes}
                  around={minutes === Math.floor(value.minutes / 5) * 5}
                  onPress={() => onChange({ hours: value.hours, minutes })}
                />
              ))}
            </View>
            <AppText variant="label" color="textSecondary">
              {t('events.form.exactMinute')}
            </AppText>
            <View style={styles.grid} accessibilityRole="radiogroup">
              {minutesAround(value.minutes).map((minutes) => (
                <Choice
                  key={minutes}
                  wide
                  label={two(minutes)}
                  spokenLabel={spoken({ hours: value.hours, minutes })}
                  selected={minutes === value.minutes}
                  onPress={() => onChange({ hours: value.hours, minutes })}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>
      {/* Outside the scrolling part, so it stays in reach on a short screen. */}
      <View style={styles.done}>
        <Button label={t('events.form.done')} onPress={onClose} />
      </View>
    </>
  );
}

function Choice({
  label,
  spokenLabel,
  selected,
  around = false,
  wide = false,
  onPress,
}: {
  label: string;
  spokenLabel: string;
  selected: boolean;
  /** The step the chosen minute belongs to, when it is not this very minute. */
  around?: boolean;
  /** Five to a row instead of six. */
  wide?: boolean;
  onPress: () => void;
}) {
  return (
    <View style={[styles.cell, wide && styles.cellWide]}>
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={spokenLabel}
        aria-checked={selected}
        onPress={onPress}
        style={({ pressed }) => [
          styles.choice,
          pressed && styles.choicePressed,
          around && styles.choiceAround,
          selected && styles.choiceSelected,
        ]}
      >
        <AppText
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
          style={[styles.choiceText, selected && styles.choiceTextSelected]}
        >
          {label}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    gap: spacing.sm,
  },
  done: {
    paddingTop: spacing.sm,
  },
  current: {
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  parts: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    marginBottom: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  part: {
    flex: 1,
    minHeight: minTouchTarget - spacing.xs * 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  partSelected: {
    backgroundColor: colors.surface,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // The cells carry the gutter, so the outer edges line up with the text above.
    marginHorizontal: -3,
    marginBottom: spacing.md,
  },
  cell: {
    width: `${100 / 6}%`,
    padding: 3,
  },
  cellWide: {
    width: '20%',
  },
  choice: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  choicePressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  choiceAround: {
    borderColor: colors.brand,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  choiceSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
  },
  choiceText: {
    fontFamily: fontFamily.medium,
    fontSize: 15,
    lineHeight: 20,
    color: colors.text,
  },
  choiceTextSelected: {
    color: colors.textOnBrand,
    fontFamily: fontFamily.semibold,
  },
});
