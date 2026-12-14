import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, InlineMessage, TextField } from '@/components/ui';
import { localDay, type CalendarDay } from '@/features/events/calendar-dates';
import { DayPickerSheet } from '@/features/events/day-picker-sheet';
import { formatDayLong, formatTime } from '@/features/events/event-format';
import { TimePickerSheet } from '@/features/events/time-picker-sheet';
import type { FamilyMember } from '@/features/families/types';
import { toAppErrorCode } from '@/lib/errors';
import { getFirstWeekday } from '@/lib/i18n/device';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import {
  invalidFields,
  maxTextLength,
  maxTimes,
  nextTime,
  toMedicationDraft,
  toggleWeekday,
  weekOrder,
  withTime,
  withoutTime,
  type MedicationDraft,
  type MedicationFormState,
} from './medication-model';
import { Face } from './medication-parts';
import { weekdayLabel } from './medication-text';

export type MedicationFormProps = {
  initial: MedicationFormState;
  /** The people a medicine can be for: the family's children and elders. */
  people: readonly FamilyMember[];
  /** A medicine that exists keeps the person it was written for. */
  personFixed?: boolean;
  submitLabel: string;
  pending: boolean;
  error?: unknown;
  onSubmit: (draft: MedicationDraft) => void;
  /** Offered for a medicine that exists. */
  onDelete?: () => void;
};

/**
 * Writing a medicine down: who takes it, what it is, how much, at what times, on which
 * days and until when. Nothing is asked that the reminder does not need.
 */
export function MedicationForm({
  initial,
  people,
  personFixed = false,
  submitLabel,
  pending,
  error,
  onSubmit,
  onDelete,
}: MedicationFormProps) {
  const { t, i18n } = useTranslation();
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  /** The time being chosen: its place in the list, or `new` for one being added. */
  const [picking, setPicking] = useState<number | 'new' | null>(null);
  const [draftTime, setDraftTime] = useState(() => nextTime(initial));
  const [pickingEnd, setPickingEnd] = useState(false);
  const [today] = useState(() => localDay(new Date()));

  const invalid = submitted ? invalidFields(form, today) : [];
  const setEnd = (endsOn: CalendarDay | null) => setForm((current) => ({ ...current, endsOn }));
  const timeText = (time: { hours: number; minutes: number }) =>
    formatTime(new Date(2027, 0, 1, time.hours, time.minutes), i18n.language);

  function submit() {
    setSubmitted(true);
    const draft = toMedicationDraft(form, today);
    if (draft !== null) {
      onSubmit(draft);
    }
  }

  function closePicker() {
    if (picking !== null) {
      setForm((current) => withTime(current, picking === 'new' ? null : picking, draftTime));
    }
    setPicking(null);
  }

  return (
    <Screen
      scroll
      hasHeader
      footer={
        <>
          {error !== null && error !== undefined ? (
            <InlineMessage tone="error">{t(`errors.${toAppErrorCode(error)}`)}</InlineMessage>
          ) : null}
          {invalid.length > 0 ? (
            <InlineMessage tone="error">{t('medication.form.incomplete')}</InlineMessage>
          ) : null}
          <Button label={submitLabel} icon="checkmark" loading={pending} onPress={submit} />
        </>
      }
    >
      <View style={styles.sections}>
        <View style={styles.card}>
          <AppText variant="heading" accessibilityRole="header">
            {t('medication.form.who')}
          </AppText>
          <View accessibilityRole="radiogroup" style={styles.people}>
            {people
              .filter((member) => !personFixed || member.userId === form.userId)
              .map((member) => {
                const chosen = member.userId === form.userId;
                return (
                  <Pressable
                    key={member.userId}
                    accessibilityRole="radio"
                    accessibilityLabel={member.displayName}
                    aria-checked={chosen}
                    disabled={personFixed}
                    onPress={() => setForm((current) => ({ ...current, userId: member.userId }))}
                    style={({ pressed }) => [
                      styles.personRow,
                      chosen && styles.personChosen,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Face member={member} />
                    <View style={styles.fill}>
                      <AppText variant="bodyStrong" numberOfLines={2}>
                        {member.displayName}
                      </AppText>
                      <AppText variant="caption" color="textSecondary">
                        {t(`kinds.${member.kind}.label`)}
                      </AppText>
                    </View>
                    {personFixed ? null : (
                      <Ionicons
                        name={chosen ? 'radio-button-on' : 'radio-button-off'}
                        size={22}
                        color={chosen ? colors.brand : colors.borderStrong}
                      />
                    )}
                  </Pressable>
                );
              })}
          </View>
          {invalid.includes('userId') ? (
            <AppText variant="caption" color="error">
              {t('medication.form.whoRequired')}
            </AppText>
          ) : null}
        </View>

        <View style={styles.card}>
          <TextField
            label={t('medication.form.name')}
            helper={t('medication.form.nameHelper')}
            error={invalid.includes('name') ? t('medication.form.nameRequired') : undefined}
            value={form.name}
            maxLength={maxTextLength}
            autoCapitalize="sentences"
            onChangeText={(name) => setForm((current) => ({ ...current, name }))}
          />
          <TextField
            label={t('medication.form.dose')}
            helper={t('medication.form.doseHelper')}
            error={invalid.includes('dose') ? t('medication.form.doseRequired') : undefined}
            value={form.dose}
            maxLength={maxTextLength}
            autoCapitalize="none"
            onChangeText={(dose) => setForm((current) => ({ ...current, dose }))}
          />
        </View>

        <View style={styles.card}>
          <AppText variant="heading" accessibilityRole="header">
            {t('medication.form.times')}
          </AppText>
          <AppText color="textSecondary">{t('medication.form.timesHelper')}</AppText>
          {form.times.map((time, index) => (
            <View key={`${time.hours}:${time.minutes}`} style={styles.timeRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('medication.form.changeTime', { time: timeText(time) })}
                onPress={() => {
                  setDraftTime(time);
                  setPicking(index);
                }}
                style={({ pressed }) => [styles.time, pressed && styles.pressed]}
              >
                <Ionicons name="time-outline" size={20} color={colors.brand} />
                <AppText variant="bodyStrong">{timeText(time)}</AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('medication.form.removeTime', { time: timeText(time) })}
                onPress={() => setForm((current) => withoutTime(current, index))}
                style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
          ))}
          {invalid.includes('times') ? (
            <AppText variant="caption" color="error">
              {t('medication.form.timesRequired')}
            </AppText>
          ) : null}
          {form.times.length < maxTimes ? (
            <Button
              variant="secondary"
              icon="add"
              label={t('medication.form.addTime')}
              onPress={() => {
                setDraftTime(nextTime(form));
                setPicking('new');
              }}
            />
          ) : null}
        </View>

        <View style={styles.card}>
          <AppText variant="heading" accessibilityRole="header">
            {t('medication.form.days')}
          </AppText>
          <View style={styles.days}>
            {weekOrder(getFirstWeekday()).map((day) => {
              const chosen = form.weekdays.includes(day);
              return (
                <Pressable
                  key={day}
                  accessibilityRole="checkbox"
                  accessibilityLabel={weekdayLabel(day, i18n.language, 'long')}
                  aria-checked={chosen}
                  onPress={() => setForm((current) => toggleWeekday(current, day))}
                  style={({ pressed }) => [
                    styles.day,
                    chosen && styles.dayChosen,
                    pressed && styles.pressed,
                  ]}
                >
                  <AppText variant="label" color={chosen ? 'textOnBrand' : 'text'}>
                    {weekdayLabel(day, i18n.language, 'short')}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {invalid.includes('weekdays') ? (
            <AppText variant="caption" color="error">
              {t('medication.form.daysRequired')}
            </AppText>
          ) : null}
        </View>

        <View style={styles.card}>
          <AppText variant="heading" accessibilityRole="header">
            {t('medication.form.until')}
          </AppText>
          <View accessibilityRole="radiogroup" style={styles.people}>
            {(['always', 'day'] as const).map((option) => {
              const chosen = (option === 'day') === (form.endsOn !== null);
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityLabel={t(`medication.form.until_${option}`)}
                  aria-checked={chosen}
                  onPress={() => {
                    if (option === 'always') {
                      setEnd(null);
                    } else if (form.endsOn === null) {
                      // Starts on today, and asks for the day straight away.
                      setEnd(today);
                      setPickingEnd(true);
                    }
                  }}
                  style={({ pressed }) => [
                    styles.personRow,
                    chosen && styles.personChosen,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.fill}>
                    <AppText variant="bodyStrong">{t(`medication.form.until_${option}`)}</AppText>
                    <AppText variant="caption" color="textSecondary">
                      {t(`medication.form.until_${option}_hint`)}
                    </AppText>
                  </View>
                  <Ionicons
                    name={chosen ? 'radio-button-on' : 'radio-button-off'}
                    size={22}
                    color={chosen ? colors.brand : colors.borderStrong}
                  />
                </Pressable>
              );
            })}
          </View>
          {form.endsOn !== null ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('medication.form.changeEnd', {
                date: formatDayLong(form.endsOn, i18n.language),
              })}
              onPress={() => setPickingEnd(true)}
              style={({ pressed }) => [styles.time, styles.end, pressed && styles.pressed]}
            >
              <Ionicons name="calendar-outline" size={20} color={colors.brand} />
              <AppText variant="bodyStrong" style={styles.fill}>
                {formatDayLong(form.endsOn, i18n.language)}
              </AppText>
            </Pressable>
          ) : null}
          {invalid.includes('endsOn') ? (
            <AppText variant="caption" color="error">
              {t('medication.form.endPast')}
            </AppText>
          ) : null}
        </View>

        <AppText variant="caption" color="textSecondary" style={styles.note}>
          {t('medication.form.note')}
        </AppText>

        {onDelete !== undefined ? (
          <Button
            variant="destructiveQuiet"
            icon="trash-outline"
            label={t('medication.form.delete')}
            onPress={onDelete}
          />
        ) : null}
      </View>

      <TimePickerSheet
        visible={picking !== null}
        title={t('medication.form.pickTime')}
        value={draftTime}
        onChange={setDraftTime}
        onClose={closePicker}
      />
      <DayPickerSheet
        visible={pickingEnd}
        title={t('medication.form.pickEnd')}
        value={form.endsOn ?? today}
        onSelect={setEnd}
        onClose={() => setPickingEnd(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  people: {
    gap: spacing.sm,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  personChosen: {
    borderColor: colors.brand,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  fill: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  time: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  remove: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  days: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  day: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  dayChosen: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
  },
  end: {
    flex: 0,
    paddingVertical: spacing.md,
  },
  note: {
    textAlign: 'center',
  },
});
