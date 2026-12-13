import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button } from '@/components/ui';
import { colors, fontFamily, radii, spacing } from '@/theme';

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

/**
 * Choosing a time with two taps, an hour and the minutes, with every option in view.
 * Built from plain buttons so it behaves the same on both platforms and with a
 * screen reader, and needs no native picker.
 */
export function TimePickerSheet({
  visible,
  title,
  value,
  onChange,
  onClose,
}: TimePickerSheetProps) {
  const { t, i18n } = useTranslation();
  const spoken = (time: ClockTime) =>
    formatTime(new Date(2027, 0, 1, time.hours, time.minutes), i18n.language);

  return (
    <BottomSheet visible={visible} title={title} closeLabel={t('common.close')} onClose={onClose}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <AppText variant="display" style={styles.current} accessibilityLiveRegion="polite">
          {spoken(value)}
        </AppText>

        <AppText variant="label" color="textSecondary">
          {t('events.form.hour')}
        </AppText>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {hours.map((hour) => (
            <Choice
              key={hour}
              label={formatHour(hour, i18n.language)}
              spokenLabel={spoken({ hours: hour, minutes: value.minutes })}
              selected={hour === value.hours}
              onPress={() => onChange({ hours: hour, minutes: value.minutes })}
            />
          ))}
        </View>

        <AppText variant="label" color="textSecondary">
          {t('events.form.minutes')}
        </AppText>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {minuteSteps.map((minutes) => (
            <Choice
              key={minutes}
              label={String(minutes).padStart(2, '0')}
              spokenLabel={spoken({ hours: value.hours, minutes })}
              selected={minutes === value.minutes}
              onPress={() => onChange({ hours: value.hours, minutes })}
            />
          ))}
        </View>
      </ScrollView>
      {/* Outside the scrolling part, so it stays in reach on a short screen. */}
      <View style={styles.done}>
        <Button label={t('events.form.done')} onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

function Choice({
  label,
  spokenLabel,
  selected,
  onPress,
}: {
  label: string;
  spokenLabel: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.cell}>
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={spokenLabel}
        aria-checked={selected}
        onPress={onPress}
        style={({ pressed }) => [
          styles.choice,
          pressed && styles.choicePressed,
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
  choice: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  choicePressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  choiceSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
  },
  choiceText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    lineHeight: 18,
    color: colors.text,
  },
  choiceTextSelected: {
    color: colors.textOnBrand,
    fontFamily: fontFamily.semibold,
  },
});
