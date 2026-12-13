import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppText, Button, InlineMessage, TextField } from '@/components/ui';
import type { FamilyMember } from '@/features/families/types';
import { toAppErrorCode } from '@/lib/errors';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import { localDay, toLocalDate, type CalendarDay } from './calendar-dates';
import { DayPickerSheet } from './day-picker-sheet';
import {
  eventFormIssues,
  isEventFormValid,
  isPeriodChanged,
  moveStart,
  setAllDay,
  toEventDraft,
  toggleParticipant,
  toggleResponsible,
  type ClockTime,
  type EventFormState,
} from './event-form-model';
import { formatDayCompact, formatTime } from './event-format';
import { TimePickerSheet } from './time-picker-sheet';
import type { EventDraft } from './types';

export type EventFormProps = {
  initial: EventFormState;
  /** The family's current members: the people an event can include. */
  members: FamilyMember[];
  /** The signed-in person, listed first and marked as "you". */
  userId: string;
  submitLabel: string;
  pending: boolean;
  /** The failure of the last attempt, if any. */
  error: unknown;
  /** When editing an event people have already answered, warn that moving it asks them again. */
  warnWhenPeriodChanges?: boolean;
  onSubmit: (draft: EventDraft) => void;
};

type Picker = 'startDay' | 'startTime' | 'endDay' | 'endTime';

/** The fields of an event. Shared by creating and editing. */
export function EventForm({
  initial,
  members,
  userId,
  submitLabel,
  pending,
  error,
  warnWhenPeriodChanges = false,
  onSubmit,
}: EventFormProps) {
  const { t, i18n } = useTranslation();
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  // Which picker is meant stays set while its sheet closes, so the sheet keeps its content.
  const [picker, setPicker] = useState<Picker>('startDay');
  const [picking, setPicking] = useState(false);
  const [currentYear] = useState(() => localDay(new Date()).year);

  const issues = eventFormIssues(form);
  const people = [...members].sort(
    (a, b) =>
      Number(b.userId === userId) - Number(a.userId === userId) ||
      a.displayName.localeCompare(b.displayName),
  );

  const dayText = (day: CalendarDay) => formatDayCompact(day, i18n.language, currentYear);
  const timeText = (time: ClockTime) =>
    formatTime(toLocalDate(form.startDay, time.hours, time.minutes), i18n.language);

  function open(next: Picker) {
    setPicker(next);
    setPicking(true);
  }

  function handleSubmit() {
    setSubmitted(true);
    if (isEventFormValid(issues)) {
      onSubmit(toEventDraft(form, new Set(members.map((member) => member.userId))));
    }
  }

  const pickingDay = picker === 'startDay' || picker === 'endDay';
  const pickingStart = picker === 'startDay' || picker === 'startTime';

  return (
    <View style={styles.form}>
      <TextField
        label={t('events.form.title')}
        value={form.title}
        onChangeText={(title) => setForm({ ...form, title })}
        error={submitted ? fieldIssueMessage(t, issues.title) : undefined}
        autoCapitalize="sentences"
        returnKeyType="done"
      />

      <View style={styles.group}>
        <View style={styles.switchRow}>
          <AppText variant="label" style={styles.switchLabel}>
            {t('events.form.allDay')}
          </AppText>
          <Switch
            accessibilityLabel={t('events.form.allDay')}
            value={form.allDay}
            onValueChange={(allDay) => setForm(setAllDay(form, allDay))}
            trackColor={{ false: colors.borderStrong, true: colors.brand }}
            thumbColor={colors.surface}
            // The web build draws the switch with these two.
            {...{ activeThumbColor: colors.surface, activeTrackColor: colors.brand }}
          />
        </View>

        <Moment
          label={t('events.form.starts')}
          day={dayText(form.startDay)}
          dayLabel={t('events.form.startDate', { value: dayText(form.startDay) })}
          onDay={() => open('startDay')}
          time={form.allDay ? undefined : timeText(form.startTime)}
          timeLabel={t('events.form.startTime', { value: timeText(form.startTime) })}
          onTime={() => open('startTime')}
        />
        <Moment
          label={t('events.form.ends')}
          day={dayText(form.endDay)}
          dayLabel={t('events.form.endDate', { value: dayText(form.endDay) })}
          onDay={() => open('endDay')}
          time={form.allDay ? undefined : timeText(form.endTime)}
          timeLabel={t('events.form.endTime', { value: timeText(form.endTime) })}
          onTime={() => open('endTime')}
          invalid={issues.period !== null}
        />
        {issues.period !== null ? (
          <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
            {t(issues.period === 'tooLong' ? 'events.form.tooLong' : 'events.form.endBeforeStart')}
          </AppText>
        ) : null}
        {warnWhenPeriodChanges && issues.period === null && isPeriodChanged(initial, form) ? (
          <InlineMessage tone="info">{t('events.form.timeChangeNotice')}</InlineMessage>
        ) : null}
      </View>

      <View style={styles.group}>
        <View style={styles.groupHeader}>
          <AppText variant="label">{t('events.form.people')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t('events.form.peopleHelper')}
          </AppText>
        </View>
        <View style={styles.people}>
          {people.map((member, index) => {
            const included = form.participantIds.includes(member.userId);
            const responsible = form.responsibleIds.includes(member.userId);
            const name =
              member.userId === userId
                ? t('family.memberYou', { name: member.displayName })
                : member.displayName;
            return (
              <View key={member.userId} style={[styles.person, index > 0 && styles.personDivider]}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={t('events.form.includes', { name })}
                  aria-checked={included}
                  onPress={() => setForm(toggleParticipant(form, member.userId))}
                  style={({ pressed }) => [styles.include, pressed && styles.pressed]}
                >
                  <Ionicons
                    name={included ? 'checkbox' : 'square-outline'}
                    size={24}
                    color={included ? colors.brand : colors.textSecondary}
                  />
                  <AppText variant="bodyStrong" numberOfLines={2} style={styles.personName}>
                    {name}
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={t('events.form.responsibleFor', { name })}
                  aria-checked={responsible}
                  onPress={() => setForm(toggleResponsible(form, member.userId))}
                  style={styles.responsibleTouch}
                >
                  {({ pressed }) => (
                    <View
                      style={[
                        styles.responsible,
                        pressed && styles.pressed,
                        responsible && styles.responsibleOn,
                      ]}
                    >
                      <AppText variant="caption" color={responsible ? 'textOnBrand' : 'brand'}>
                        {t('events.form.responsible')}
                      </AppText>
                    </View>
                  )}
                </Pressable>
              </View>
            );
          })}
        </View>
      </View>

      <TextField
        label={t('events.form.location')}
        helper={t('events.form.locationHelper')}
        value={form.locationLabel}
        onChangeText={(locationLabel) => setForm({ ...form, locationLabel })}
        error={submitted ? fieldIssueMessage(t, issues.locationLabel) : undefined}
        autoCapitalize="sentences"
        returnKeyType="done"
      />
      <TextField
        label={t('events.form.notes')}
        helper={t('events.form.notesHelper')}
        value={form.description}
        onChangeText={(description) => setForm({ ...form, description })}
        error={submitted ? fieldIssueMessage(t, issues.description) : undefined}
        autoCapitalize="sentences"
        multiline
      />

      {error !== null && error !== undefined ? (
        <InlineMessage tone="error">{t(`errors.${toAppErrorCode(error)}`)}</InlineMessage>
      ) : null}
      <Button label={submitLabel} loading={pending} onPress={handleSubmit} />

      <DayPickerSheet
        visible={picking && pickingDay}
        title={t('events.form.pickDay')}
        value={pickingStart ? form.startDay : form.endDay}
        onSelect={(day) =>
          setForm(pickingStart ? moveStart(form, { day }) : { ...form, endDay: day })
        }
        onClose={() => setPicking(false)}
      />
      <TimePickerSheet
        visible={picking && !pickingDay}
        title={t('events.form.pickTime')}
        value={pickingStart ? form.startTime : form.endTime}
        onChange={(time) =>
          setForm(pickingStart ? moveStart(form, { time }) : { ...form, endTime: time })
        }
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

/** One end of the event: its day, and its time unless the event takes the whole day. */
function Moment({
  label,
  day,
  dayLabel,
  onDay,
  time,
  timeLabel,
  onTime,
  invalid = false,
}: {
  label: string;
  day: string;
  dayLabel: string;
  onDay: () => void;
  time?: string;
  timeLabel: string;
  onTime: () => void;
  invalid?: boolean;
}) {
  return (
    <View style={styles.moment}>
      <AppText color="textSecondary" style={styles.momentLabel}>
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dayLabel}
        onPress={onDay}
        style={({ pressed }) => [
          styles.value,
          styles.valueDay,
          invalid && styles.valueInvalid,
          pressed && styles.pressed,
        ]}
      >
        <AppText variant="label" numberOfLines={1}>
          {day}
        </AppText>
      </Pressable>
      {time !== undefined ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={timeLabel}
          onPress={onTime}
          style={({ pressed }) => [
            styles.value,
            styles.valueTime,
            invalid && styles.valueInvalid,
            pressed && styles.pressed,
          ]}
        >
          <AppText variant="label" numberOfLines={1}>
            {time}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.xl,
  },
  group: {
    gap: spacing.md,
  },
  groupHeader: {
    gap: spacing.xxs,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTouchTarget,
    gap: spacing.md,
  },
  switchLabel: {
    flex: 1,
  },
  moment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  momentLabel: {
    width: 76,
  },
  value: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  valueDay: {
    flex: 1,
    alignItems: 'flex-start',
  },
  // Wide enough for both ends to line up whatever the digits are.
  valueTime: {
    minWidth: 88,
  },
  valueInvalid: {
    borderColor: colors.error,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  people: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  personDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  include: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  personName: {
    flex: 1,
  },
  responsibleTouch: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  responsible: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.brand,
  },
  responsibleOn: {
    backgroundColor: colors.brand,
  },
});
