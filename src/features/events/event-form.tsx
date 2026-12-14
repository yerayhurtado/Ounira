import { Ionicons } from '@expo/vector-icons';
import type { TFunction } from 'i18next';
import {
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from 'react';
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
import { AvatarPhoto } from '@/features/profile/avatar-photo';
import { toAppErrorCode } from '@/lib/errors';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import { colors, fontFamily, gradients, radii, shadows, spacing, useDisplayScale } from '@/theme';

import { localDay, toLocalDate, type CalendarDay } from './calendar-dates';
import { DayPickerSheet } from './day-picker-sheet';
import {
  eventFormIssues,
  formDuration,
  isCarerKind,
  isEventFormValid,
  isPeriodChanged,
  moveStart,
  setAllDay,
  toEventDraft,
  toggleCarer,
  toggleFor,
  type ClockTime,
  type EventFormState,
  type FormDuration,
} from './event-form-model';
import { formatDayCompact, formatTime } from './event-format';
import { EventRepeatCard } from './event-repeat-card';
import { repeatIssue, toSeriesDraft, type SeriesDraft } from './event-repeat-model';
import { TimePickerSheet } from './time-picker-sheet';
import type { EventDraft } from './types';

export type EventFormProps = {
  initial: EventFormState;
  /**
   * The family's current members. Its children and elders are who an event can be
   * for; its adults are who can be in charge of it.
   */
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
  /**
   * Given when the event may repeat. A form that says it repeats is sent here, as the
   * repeating event it describes, and not to `onSubmit`.
   */
  onSubmitSeries?: (series: SeriesDraft) => void;
  /** Editing a repeating event: it stays one. */
  seriesOnly?: boolean;
  /**
   * The family shares the custody of its children, so a repeating event can be left
   * to whoever has them that day.
   */
  sharedCustody?: boolean;
};

type Picker = 'startDay' | 'startTime' | 'endDay' | 'endTime' | 'until';
type IconName = ComponentProps<typeof Ionicons>['name'];
type TitleInput = ComponentRef<typeof TextInput>;

/**
 * The whole screen for creating or editing an event. It reads from top to bottom as
 * the event itself: what it is, when, whose it is, who is in charge, and the details.
 * The one action that completes it stays at the bottom edge.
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
  onSubmitSeries,
  seriesOnly = false,
  sharedCustody = false,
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
  const repeats = onSubmitSeries !== undefined && form.repeat.every !== 0;
  const repeatProblem = repeats ? repeatIssue(form) : null;
  // Whoever has the children that day: only where custody is shared, and it repeats.
  const byCustody = repeats && sharedCustody && form.repeat.custody;
  const people = [...members].sort(
    (a, b) =>
      Number(b.userId === userId) - Number(a.userId === userId) ||
      a.displayName.localeCompare(b.displayName),
  );
  const lookedAfter = people.filter((member) => !isCarerKind(member.kind));
  const adults = people.filter((member) => isCarerKind(member.kind));
  const nobodyInCharge = !adults.some((member) => form.carerIds.includes(member.userId));
  const shownName = (member: FamilyMember) =>
    member.userId === userId
      ? t('family.memberYou', { name: member.displayName })
      : member.displayName;

  const dayText = (day: CalendarDay) => formatDayCompact(day, i18n.language, currentYear);
  const timeText = (time: ClockTime) =>
    formatTime(toLocalDate(form.startDay, time.hours, time.minutes), i18n.language);

  function open(next: Picker) {
    setPicker(next);
    setPicking(true);
  }

  function handleSubmit() {
    setSubmitted(true);
    if (isEventFormValid(issues) && repeatProblem === null) {
      if (repeats) {
        onSubmitSeries(toSeriesDraft(form, members));
      } else {
        onSubmit(toEventDraft(form, members));
      }
    } else if (issues.title !== null) {
      // The button is always in reach, so the field that stops it may be off screen.
      titleInput.current?.focus();
    }
  }

  const pickingDay = picker === 'startDay' || picker === 'endDay' || picker === 'until';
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

        {onSubmitSeries !== undefined ? (
          <EventRepeatCard
            form={form}
            issue={submitted ? repeatProblem : null}
            seriesOnly={seriesOnly}
            untilText={form.repeat.until !== null ? dayText(form.repeat.until) : null}
            onChange={setForm}
            onPickUntil={() => {
              if (form.repeat.until === null) {
                setForm({ ...form, repeat: { ...form.repeat, until: form.startDay } });
              }
              open('until');
            }}
          />
        ) : null}

        {/* Two separate choices: whose the event is, and which adults are in charge of it. */}
        {lookedAfter.length > 0 ? (
          <PeopleChoice
            icon="person"
            title={t('events.form.for')}
            helper={t('events.form.forHelper')}
          >
            {lookedAfter.map((member, index) => (
              <PersonChoice
                key={member.userId}
                member={member}
                name={shownName(member)}
                caption={t(`kinds.${member.kind}.label`)}
                label={t('events.form.forPerson', { name: shownName(member) })}
                selected={form.forIds.includes(member.userId)}
                first={index === 0}
                last={index === lookedAfter.length - 1}
                onPress={() => setForm(toggleFor(form, member.userId))}
              />
            ))}
          </PeopleChoice>
        ) : null}

        {adults.length > 0 ? (
          <PeopleChoice
            icon="people"
            title={t('events.form.carers')}
            helper={t('events.form.carersHelper')}
            note={
              byCustody
                ? t('events.repeat.custodyNote')
                : nobodyInCharge
                  ? t(repeats ? 'events.repeat.noCarer' : 'events.form.noCarer')
                  : undefined
            }
          >
            {repeats && sharedCustody ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={t('events.repeat.custody')}
                accessibilityHint={t('events.repeat.custodyHint')}
                aria-checked={form.repeat.custody}
                onPress={() =>
                  setForm({ ...form, repeat: { ...form.repeat, custody: !form.repeat.custody } })
                }
                style={({ pressed }) => [
                  styles.person,
                  styles.personFirst,
                  byCustody && styles.personLast,
                  pressed && styles.pressedSubtle,
                ]}
              >
                <View style={[styles.avatar, form.repeat.custody && styles.avatarOn]}>
                  <Ionicons
                    name="swap-horizontal"
                    size={20}
                    color={form.repeat.custody ? colors.textOnBrand : colors.textSecondary}
                  />
                </View>
                <View style={styles.personText}>
                  <AppText variant="bodyStrong" numberOfLines={2}>
                    {t('events.repeat.custody')}
                  </AppText>
                  <AppText variant="caption" color="textSecondary">
                    {t('events.repeat.custodyHint')}
                  </AppText>
                </View>
                <View style={[styles.mark, form.repeat.custody && styles.markOn]}>
                  {form.repeat.custody ? (
                    <Ionicons name="checkmark" size={16} color={colors.textOnBrand} />
                  ) : null}
                </View>
              </Pressable>
            ) : null}
            {(byCustody ? [] : adults).map((member, index) => (
              <PersonChoice
                key={member.userId}
                member={member}
                name={shownName(member)}
                label={t('events.form.responsibleFor', { name: shownName(member) })}
                selected={form.carerIds.includes(member.userId)}
                first={index === 0 && !(repeats && sharedCustody)}
                last={index === adults.length - 1}
                onPress={() => setForm(toggleCarer(form, member.userId))}
              />
            ))}
          </PeopleChoice>
        ) : null}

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
        value={
          picker === 'until'
            ? (form.repeat.until ?? form.startDay)
            : pickingStart
              ? form.startDay
              : form.endDay
        }
        onSelect={(day) =>
          setForm(
            picker === 'until'
              ? { ...form, repeat: { ...form.repeat, until: day } }
              : pickingStart
                ? moveStart(form, { day })
                : { ...form, endDay: day },
          )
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

function durationText(duration: FormDuration, t: TFunction): string {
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

/** One question about people, and under it the people who can be the answer. */
function PeopleChoice({
  icon,
  title,
  helper,
  note,
  children,
}: {
  icon: IconName;
  title: string;
  helper: string;
  /** What the choice as it stands will mean, when that is worth saying. */
  note?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.block}>
      <View style={styles.blockTitle}>
        <View style={styles.blockName}>
          <Ionicons name={icon} size={22} color={colors.brand} />
          <AppText variant="heading" accessibilityRole="header" style={styles.blockHeading}>
            {title}
          </AppText>
        </View>
        <AppText variant="caption" color="textSecondary">
          {helper}
        </AppText>
      </View>
      <View style={styles.card}>{children}</View>
      {note !== undefined ? (
        <AppText variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

/** A person who can be chosen: their mark, their name, and whether they are. */
function PersonChoice({
  member,
  name,
  caption,
  label,
  selected,
  first,
  last,
  onPress,
}: {
  member: FamilyMember;
  /** The name as shown, which marks the signed-in person as themselves. */
  name: string;
  caption?: string;
  /** What choosing this person means, for a screen reader. */
  label: string;
  selected: boolean;
  first: boolean;
  last: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.person,
        !first && styles.personDivider,
        first && styles.personFirst,
        last && styles.personLast,
        pressed && styles.pressedSubtle,
      ]}
    >
      <View style={[styles.avatar, selected && styles.avatarOn]}>
        <AppText variant="bodyStrong" color={selected ? 'textOnBrand' : 'textSecondary'}>
          {member.displayName.trim().charAt(0).toLocaleUpperCase()}
        </AppText>
        <AvatarPhoto path={member.avatarPath} />
      </View>
      <View style={styles.personText}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {name}
        </AppText>
        {caption !== undefined ? (
          <AppText variant="caption" color="textSecondary">
            {caption}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.mark, selected && styles.markOn]}>
        {selected ? <Ionicons name="checkmark" size={16} color={colors.textOnBrand} /> : null}
      </View>
    </Pressable>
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

const cardRadius = 24;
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
  blockTitle: {
    gap: spacing.xxs,
  },
  blockName: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  blockHeading: {
    flex: 1,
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
    borderRadius: cardRadius,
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
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  personDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  // The first and the last follow the card's corners, so that a press fills it cleanly.
  personFirst: {
    borderTopLeftRadius: cardRadius,
    borderTopRightRadius: cardRadius,
  },
  personLast: {
    borderBottomLeftRadius: cardRadius,
    borderBottomRightRadius: cardRadius,
  },
  avatar: {
    overflow: 'hidden',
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
  personText: {
    flex: 1,
    gap: spacing.xxs,
  },
  mark: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  markOn: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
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
