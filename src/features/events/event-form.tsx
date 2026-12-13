import { Ionicons } from '@expo/vector-icons';
import { useRef, useState, type ComponentProps, type ComponentRef, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, InlineMessage } from '@/components/ui';
import type { FamilyMember } from '@/features/families/types';
import { toAppErrorCode } from '@/lib/errors';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import {
  colors,
  fontFamily,
  gradients,
  minTouchTarget,
  radii,
  shadows,
  spacing,
  useDisplayScale,
} from '@/theme';

import { localDay, toLocalDate, type CalendarDay } from './calendar-dates';
import { DayPickerSheet } from './day-picker-sheet';
import {
  eventFormIssues,
  formDuration,
  includeEveryone,
  isEventFormValid,
  isPeriodChanged,
  moveStart,
  setAllDay,
  toEventDraft,
  toggleParticipant,
  toggleResponsible,
  type ClockTime,
  type EventFormState,
  type FormDuration,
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
  /** A small picture of what the button does. */
  submitIcon?: IconName;
  pending: boolean;
  /** The failure of the last attempt, if any. */
  error: unknown;
  /** When editing an event people have already answered, warn that moving it asks them again. */
  warnWhenPeriodChanges?: boolean;
  /** For a new event: start by naming it. */
  autoFocusTitle?: boolean;
  onSubmit: (draft: EventDraft) => void;
};

type Picker = 'startDay' | 'startTime' | 'endDay' | 'endTime';
type IconName = ComponentProps<typeof Ionicons>['name'];
type TitleInput = ComponentRef<typeof TextInput>;

/**
 * The whole screen for creating or editing an event. It reads from top to bottom as
 * the event itself: what it is, when, who, and the details. The one action that
 * completes it stays at the bottom edge.
 */
export function EventForm({
  initial,
  members,
  userId,
  submitLabel,
  submitIcon,
  pending,
  error,
  warnWhenPeriodChanges = false,
  autoFocusTitle = false,
  onSubmit,
}: EventFormProps) {
  const { t, i18n } = useTranslation();
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  // Which picker is meant stays set while its sheet closes, so the sheet keeps its content.
  const [picker, setPicker] = useState<Picker>('startDay');
  const [picking, setPicking] = useState(false);
  const [currentYear] = useState(() => localDay(new Date()).year);
  const titleInput = useRef<TitleInput>(null);

  const issues = eventFormIssues(form);
  const duration = formDuration(form);
  const people = [...members].sort(
    (a, b) =>
      Number(b.userId === userId) - Number(a.userId === userId) ||
      a.displayName.localeCompare(b.displayName),
  );
  const everyoneIncluded = members.every((member) => form.participantIds.includes(member.userId));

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
    } else if (issues.title !== null) {
      // The button is always in reach, so the field that stops it may be off screen.
      titleInput.current?.focus();
    }
  }

  const pickingDay = picker === 'startDay' || picker === 'endDay';
  const pickingStart = picker === 'startDay' || picker === 'startTime';

  return (
    <Screen
      scroll
      hasHeader
      footer={
        <>
          {error !== null && error !== undefined ? (
            <InlineMessage tone="error">{t(`errors.${toAppErrorCode(error)}`)}</InlineMessage>
          ) : null}
          <Button label={submitLabel} icon={submitIcon} loading={pending} onPress={handleSubmit} />
        </>
      }
    >
      <View style={styles.form}>
        <TitleField
          ref={titleInput}
          label={t('events.form.title')}
          placeholder={t('events.form.titlePlaceholder')}
          value={form.title}
          onChangeText={(title) => setForm({ ...form, title })}
          error={submitted ? fieldIssueMessage(t, issues.title) : undefined}
          autoFocus={autoFocusTitle}
        />

        <View style={styles.block}>
          <View style={styles.card}>
            <View style={styles.switchRow}>
              <Ionicons name="calendar-outline" size={22} color={colors.brand} />
              <AppText variant="bodyStrong" style={styles.switchLabel}>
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

            {/* Start and end joined by a line, with how long the event lasts between them. */}
            <View style={styles.period}>
              <Moment
                part="start"
                label={t('events.form.starts')}
                day={dayText(form.startDay)}
                dayLabel={t('events.form.startDate', { value: dayText(form.startDay) })}
                onDay={() => open('startDay')}
                time={form.allDay ? undefined : timeText(form.startTime)}
                timeLabel={t('events.form.startTime', { value: timeText(form.startTime) })}
                onTime={() => open('startTime')}
              />
              <View style={styles.momentRow}>
                <Rail part="between" />
                <View style={styles.between}>
                  {issues.period !== null ? (
                    <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
                      {t(
                        issues.period === 'tooLong'
                          ? 'events.form.tooLong'
                          : 'events.form.endBeforeStart',
                      )}
                    </AppText>
                  ) : duration !== null ? (
                    <AppText variant="caption" color="textSecondary">
                      {durationText(duration, t)}
                    </AppText>
                  ) : null}
                </View>
              </View>
              <Moment
                part="end"
                label={t('events.form.ends')}
                day={dayText(form.endDay)}
                dayLabel={t('events.form.endDate', { value: dayText(form.endDay) })}
                onDay={() => open('endDay')}
                time={form.allDay ? undefined : timeText(form.endTime)}
                timeLabel={t('events.form.endTime', { value: timeText(form.endTime) })}
                onTime={() => open('endTime')}
                invalid={issues.period !== null}
              />
            </View>
          </View>
          {warnWhenPeriodChanges && issues.period === null && isPeriodChanged(initial, form) ? (
            <InlineMessage tone="info">{t('events.form.timeChangeNotice')}</InlineMessage>
          ) : null}
        </View>

        <View style={styles.block}>
          <View style={styles.blockHeader}>
            <View style={styles.blockTitle}>
              <View style={styles.blockName}>
                <Ionicons name="people" size={22} color={colors.brand} />
                <AppText variant="heading" accessibilityRole="header">
                  {t('events.form.people')}
                </AppText>
              </View>
              <AppText variant="caption" color="textSecondary">
                {t('events.form.peopleHelper')}
              </AppText>
            </View>
            {!everyoneIncluded && members.length > 1 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  setForm(
                    includeEveryone(
                      form,
                      people.map((member) => member.userId),
                    ),
                  )
                }
                hitSlop={spacing.sm}
                style={({ pressed }) => [styles.includeAll, pressed && styles.pressedSubtle]}
              >
                <AppText variant="label" color="brand">
                  {t('events.form.includeAll')}
                </AppText>
              </Pressable>
            ) : null}
          </View>
          <View>
            {people.map((member) => {
              const included = form.participantIds.includes(member.userId);
              const responsible = form.responsibleIds.includes(member.userId);
              const name =
                member.userId === userId
                  ? t('family.memberYou', { name: member.displayName })
                  : member.displayName;
              return (
                <View key={member.userId} style={styles.person}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={t('events.form.includes', { name })}
                    aria-checked={included}
                    onPress={() => setForm(toggleParticipant(form, member.userId))}
                    style={({ pressed }) => [styles.include, pressed && styles.pressedSubtle]}
                  >
                    <View style={[styles.avatar, included && styles.avatarOn]}>
                      <AppText
                        variant="bodyStrong"
                        color={included ? 'textOnBrand' : 'textSecondary'}
                      >
                        {member.displayName.trim().charAt(0).toLocaleUpperCase()}
                      </AppText>
                      {included ? (
                        <View style={styles.badge}>
                          <Ionicons name="checkmark" size={12} color={colors.brand} />
                        </View>
                      ) : null}
                    </View>
                    <AppText
                      variant="bodyStrong"
                      color={included ? 'text' : 'textSecondary'}
                      numberOfLines={2}
                      style={styles.personName}
                    >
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
                          pressed && styles.pressedSubtle,
                          responsible && styles.responsibleOn,
                        ]}
                      >
                        {responsible ? (
                          <Ionicons name="checkmark" size={16} color={colors.brand} />
                        ) : null}
                        <AppText
                          variant="caption"
                          color={responsible ? 'brand' : 'textSecondary'}
                          style={styles.responsibleText}
                        >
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

        <View style={styles.card}>
          <DetailField
            icon="location-outline"
            label={t('events.form.location')}
            placeholder={t('events.form.optional')}
            value={form.locationLabel}
            onChangeText={(locationLabel) => setForm({ ...form, locationLabel })}
            error={submitted ? fieldIssueMessage(t, issues.locationLabel) : undefined}
            returnKeyType="done"
          />
          <View style={styles.divider} />
          <DetailField
            icon="reader-outline"
            label={t('events.form.notes')}
            placeholder={t('events.form.optional')}
            value={form.description}
            onChangeText={(description) => setForm({ ...form, description })}
            error={submitted ? fieldIssueMessage(t, issues.description) : undefined}
            multiline
          />
        </View>
      </View>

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
    </Screen>
  );
}

function durationText(duration: FormDuration, t: ReturnType<typeof useTranslation>['t']): string {
  if (duration.kind === 'days') {
    return t('events.form.duration.days', { count: duration.days });
  }
  if (duration.hours === 0) {
    return t('events.form.duration.minutes', { minutes: duration.minutes });
  }
  return duration.minutes === 0
    ? t('events.form.duration.hours', { hours: duration.hours })
    : t('events.form.duration.hoursMinutes', duration);
}

// The web build would draw the browser's focus ring. The label and the rule show focus instead.
const noBrowserRing = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/**
 * The event's name, in a field of its own at the top: it is what the event will be
 * called everywhere else. It wraps instead of scrolling sideways.
 */
function TitleField({
  ref,
  label,
  placeholder,
  value,
  onChangeText,
  error,
  autoFocus,
}: {
  ref: Ref<TitleInput>;
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  autoFocus: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const scale = useDisplayScale();

  return (
    <View style={styles.titleField}>
      <AppText
        variant="caption"
        color={error !== undefined ? 'error' : focused ? 'brand' : 'textSecondary'}
      >
        {label}
      </AppText>
      <View
        style={[
          styles.titleBox,
          focused && styles.titleBoxFocused,
          error !== undefined && styles.titleBoxError,
        ]}
      >
        <Ionicons
          name="create-outline"
          size={20}
          color={error !== undefined ? colors.error : colors.brand}
        />
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error}
          value={value}
          // A name is one line of meaning, however many lines it takes on screen.
          onChangeText={(text) => onChangeText(text.replace(/\s*\n\s*/g, ' '))}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="sentences"
          autoFocus={autoFocus}
          // The web build cannot grow a text area with its content, so there it stays on one line.
          multiline={Platform.OS !== 'web'}
          submitBehavior="blurAndSubmit"
          returnKeyType="done"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.titleInput, scaled(styles.titleInput, scale), noBrowserRing]}
        />
      </View>
      {error !== undefined ? (
        <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

/** The line that joins the start to the end. Decoration: the words beside it say the same. */
function Rail({ part }: { part: 'start' | 'between' | 'end' }) {
  return (
    <View style={styles.rail} importantForAccessibility="no-hide-descendants" aria-hidden>
      {part === 'between' ? (
        <View style={[styles.railStretch, styles.railLine]} />
      ) : (
        <>
          <View style={[styles.railLead, part === 'end' && styles.railLine]} />
          <View style={[styles.railDot, part === 'end' && styles.railDotEnd]} />
          <View style={[styles.railStretch, part === 'start' && styles.railLine]} />
        </>
      )}
    </View>
  );
}

/** One end of the event: its day, and its time unless the event takes the whole day. */
function Moment({
  part,
  label,
  day,
  dayLabel,
  onDay,
  time,
  timeLabel,
  onTime,
  invalid = false,
}: {
  part: 'start' | 'end';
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
    <View style={styles.momentRow}>
      <Rail part={part} />
      <View style={styles.moment}>
        <View style={styles.momentLabel}>
          <AppText color="textSecondary">{label}</AppText>
        </View>
        <View style={styles.values}>
          <Value label={day} spokenLabel={dayLabel} invalid={invalid} onPress={onDay} />
          {time !== undefined ? (
            <Value label={time} spokenLabel={timeLabel} invalid={invalid} onPress={onTime} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Value({
  label,
  spokenLabel,
  invalid,
  onPress,
}: {
  label: string;
  spokenLabel: string;
  invalid: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenLabel}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [
        styles.value,
        invalid && styles.valueInvalid,
        pressed && styles.valuePressed,
      ]}
    >
      <AppText variant="label" color={invalid ? 'error' : 'text'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** A quiet field inside a card: an icon, its name always in view, and the text. */
function DetailField({
  icon,
  label,
  error,
  multiline = false,
  ...input
}: {
  icon: IconName;
  label: string;
  error?: string;
} & Pick<
  TextInputProps,
  'value' | 'onChangeText' | 'placeholder' | 'multiline' | 'returnKeyType'
>) {
  const [focused, setFocused] = useState(false);
  const scale = useDisplayScale();
  const [height, setHeight] = useState(0);

  return (
    <View style={styles.detail}>
      <Ionicons name={icon} size={20} color={colors.brand} style={styles.detailIcon} />
      <View style={styles.detailBody}>
        <AppText
          variant="caption"
          color={error !== undefined ? 'error' : focused ? 'brand' : 'textSecondary'}
        >
          {label}
        </AppText>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor={colors.borderStrong}
          autoCapitalize="sentences"
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onContentSizeChange={(event) => setHeight(event.nativeEvent.contentSize.height)}
          {...input}
          style={[
            styles.detailInput,
            scaled(styles.detailInput, scale),
            noBrowserRing,
            multiline && styles.detailInputLong,
            multiline && Platform.OS === 'web' && { height: Math.max(72, height) },
          ]}
        />
        {error !== undefined ? (
          <AppText variant="caption" color="error" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const valueHeight = 40;
const dot = 10;

/** The writing in a field at the display scale in use: its size and, where set, its line height. */
function scaled(style: { fontSize: number; lineHeight?: number }, scale: number) {
  return {
    fontSize: style.fontSize * scale,
    lineHeight: style.lineHeight !== undefined ? style.lineHeight * scale : undefined,
  };
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.xl,
  },
  block: {
    gap: spacing.md,
  },
  blockHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  blockTitle: {
    flex: 1,
    gap: spacing.xxs,
  },
  blockName: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  includeAll: {
    paddingVertical: spacing.xxs,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
  },
  pressedSubtle: {
    backgroundColor: colors.surfaceBrandSubtle,
  },

  titleField: {
    gap: spacing.sm,
  },
  titleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 58,
    paddingHorizontal: spacing.lg,
    borderRadius: 29,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  titleBoxFocused: {
    borderColor: colors.brand,
  },
  titleBoxError: {
    borderColor: colors.error,
  },
  titleInput: {
    flex: 1,
    padding: 0,
    paddingVertical: spacing.lg,
    fontFamily: fontFamily.medium,
    fontSize: 17,
    lineHeight: 24,
    color: colors.text,
  },

  card: {
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.lg + 20 + spacing.md,
    backgroundColor: colors.border,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  switchLabel: {
    flex: 1,
  },

  period: {
    paddingVertical: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
  },
  momentRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rail: {
    width: dot,
    alignItems: 'center',
  },
  railLead: {
    width: 2,
    height: (valueHeight - dot) / 2,
  },
  railStretch: {
    flex: 1,
    width: 2,
  },
  railLine: {
    backgroundColor: colors.brand,
    opacity: 0.3,
  },
  railDot: {
    width: dot,
    height: dot,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  railDotEnd: {
    borderWidth: 2,
    borderColor: colors.brand,
    backgroundColor: colors.surface,
  },
  moment: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
  },
  momentLabel: {
    height: valueHeight,
    justifyContent: 'center',
  },
  values: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  between: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 28,
    paddingVertical: spacing.xs,
  },
  value: {
    height: valueHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  valueInvalid: {
    backgroundColor: colors.errorSurface,
  },
  valuePressed: {
    backgroundColor: colors.border,
  },

  person: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  include: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingVertical: spacing.sm,
    paddingRight: spacing.sm,
    borderRadius: radii.lg,
  },
  avatar: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  avatarOn: {
    backgroundColor: colors.brand,
    backgroundImage: gradients.brand,
  },
  badge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.background,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  personName: {
    flex: 1,
  },
  responsibleTouch: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    paddingLeft: spacing.sm,
  },
  responsible: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  responsibleOn: {
    borderColor: colors.brand,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  responsibleText: {
    fontFamily: fontFamily.medium,
  },

  detail: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  detailIcon: {
    marginTop: spacing.xxs,
  },
  detailBody: {
    flex: 1,
    gap: spacing.xxs,
  },
  detailInput: {
    padding: 0,
    minHeight: 28,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
  detailInputLong: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
});
