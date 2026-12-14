/**
 * The medicines a family keeps for the people it looks after, and the small rules
 * about them: how an intake reads at a given moment, what an adult is shown about each
 * person, and what makes a medicine valid to save. Free of React and of the platform,
 * so it can be tested on its own.
 */
import { dayKey, localDay, parseDayKey, type CalendarDay } from '@/features/events/calendar-dates';
import type { ClockTime } from '@/features/events/event-form-model';
import type { FamilyMember, FamilyRole, MemberKind } from '@/features/families/types';

export type Medication = {
  id: string;
  familyId: string;
  /** Who takes it. */
  userId: string;
  name: string;
  /** How much each time, in the family's own words. */
  dose: string;
  /** Times of day, as `09:00`, in the order of the day. */
  times: string[];
  /** Days of the week it is taken: 0 is Sunday. */
  weekdays: number[];
  /** The clock its times are read by: that of whoever wrote it down. */
  timezone: string;
  /** The last day it is taken, as `2027-03-10`. Null when it has no end. */
  endsOn: string | null;
  /** Set when someone has said there is none left. */
  outOfStockAt: string | null;
};

/** Whether a medicine's last day has passed, by this phone's calendar. */
export function hasEnded(medication: Medication, now: Date): boolean {
  return medication.endsOn !== null && medication.endsOn < dayKey(localDay(now));
}

export type IntakeItem = { id: string; name: string; dose: string };

export type IntakeStatus = 'taken' | 'skipped';

/** One time at which a person takes their medicines, and whether they did. */
export type Intake = {
  id: string;
  familyId: string;
  userId: string;
  dueAt: string;
  /** What was due then. */
  items: IntakeItem[];
  /** The person's answer. Null until they give one. */
  status: IntakeStatus | null;
};

/**
 * How an intake reads now. `due` from its time on; `late` once an hour has gone by
 * with no answer, which is when the adults are told.
 */
export type IntakeState = 'upcoming' | 'due' | 'late' | IntakeStatus;

const lateAfter = 60 * 60_000;

export function intakeState(intake: Intake, now: Date): IntakeState {
  if (intake.status !== null) {
    return intake.status;
  }
  const since = now.getTime() - new Date(intake.dueAt).getTime();
  return since < 0 ? 'upcoming' : since < lateAfter ? 'due' : 'late';
}

/**
 * Who says whether a dose was taken. An elder answers for themselves; a child's
 * medicine is the adults' to give, so one of them answers.
 */
export function answeredBy(kind: MemberKind): 'self' | 'adults' {
  return kind === 'child' ? 'adults' : 'self';
}

/** Whether an answer is being waited for: its time has come and nobody has said. */
export function awaitsAnswer(intake: Intake, now: Date): boolean {
  const state = intakeState(intake, now);
  return state === 'due' || state === 'late';
}

const sameLocalDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** A person's intakes of today, by this phone's clock, in the order of the day. */
export function intakesToday(intakes: readonly Intake[], userId: string, now: Date): Intake[] {
  return intakes
    .filter((intake) => intake.userId === userId && sameLocalDay(new Date(intake.dueAt), now))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

/** The one thing worth saying about a person's medication right now. */
export type MedicationSummary =
  | { kind: 'skipped' | 'late' | 'due' | 'next'; at: string }
  | { kind: 'outOfStock'; name: string }
  | { kind: 'done' }
  | { kind: 'none' };

/**
 * What matters most first: a dose the person said they did not take, one nobody has
 * confirmed, a medicine that has run out, one due now; then what is next, or that the
 * day is done.
 */
export function summarize(
  today: readonly Intake[],
  medications: readonly Medication[],
  now: Date,
): MedicationSummary {
  const latest = (state: IntakeState) =>
    [...today].reverse().find((intake) => intakeState(intake, now) === state);

  const skipped = latest('skipped');
  if (skipped !== undefined) {
    return { kind: 'skipped', at: skipped.dueAt };
  }
  const late = latest('late');
  if (late !== undefined) {
    return { kind: 'late', at: late.dueAt };
  }
  const out = medications.find(
    (medication) => medication.outOfStockAt !== null && !hasEnded(medication, now),
  );
  if (out !== undefined) {
    return { kind: 'outOfStock', name: out.name };
  }
  const due = latest('due');
  if (due !== undefined) {
    return { kind: 'due', at: due.dueAt };
  }
  const next = today.find((intake) => intakeState(intake, now) === 'upcoming');
  if (next !== undefined) {
    return { kind: 'next', at: next.dueAt };
  }
  return today.length > 0 ? { kind: 'done' } : { kind: 'none' };
}

/** Whether a summary asks for an adult's attention. */
export function needsAttention(summary: MedicationSummary): boolean {
  return summary.kind === 'skipped' || summary.kind === 'late' || summary.kind === 'outOfStock';
}

/** The people a family keeps medicines for: its children and elders. */
export function caredFor(members: readonly FamilyMember[]): FamilyMember[] {
  return members.filter((member) => member.kind !== 'adult');
}

/** What an adult is shown about one person the family looks after. */
export type PersonMedication = {
  member: FamilyMember;
  medications: Medication[];
  today: Intake[];
  summary: MedicationSummary;
};

/** A medicine that has run out, and whose it is when an adult is the one looking. */
export type ToBuy = { medication: Medication; personName?: string };

/** What a person has run out of and still takes, and so has to buy. */
export function ownToBuy(medications: readonly Medication[], now: Date): ToBuy[] {
  return medications
    .filter((medication) => medication.outOfStockAt !== null && !hasEnded(medication, now))
    .map((medication) => ({ medication }));
}

/** Everything that has run out in the family, with whose it is. */
export function familyToBuy(people: readonly PersonMedication[], now: Date): ToBuy[] {
  return people.flatMap(({ member, medications }) =>
    ownToBuy(medications, now).map(({ medication }) => ({
      medication,
      personName: member.displayName,
    })),
  );
}

/** Everyone the family keeps medicines for, whoever needs attention first. */
export function medicationBoard(
  members: readonly FamilyMember[],
  medications: readonly Medication[],
  intakes: readonly Intake[],
  now: Date,
): PersonMedication[] {
  const rows = caredFor(members)
    .map((member): PersonMedication => {
      const own = medications.filter((medication) => medication.userId === member.userId);
      const today = intakesToday(intakes, member.userId, now);
      return { member, medications: own, today, summary: summarize(today, own, now) };
    })
    .filter((row) => row.medications.length > 0);
  return [
    ...rows.filter((row) => needsAttention(row.summary)),
    ...rows.filter((row) => !needsAttention(row.summary)),
  ];
}

/**
 * Whether the interface offers writing medicines: to the adults of the family whose
 * role writes. The database decides for real.
 */
export function canWriteMedication(membership: { kind: MemberKind; role: FamilyRole }): boolean {
  return membership.kind === 'adult' && membership.role !== 'viewer';
}

// ---------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------

export const maxTimes = 8;
export const maxTextLength = 80;
export const everyDay: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

export type MedicationFormState = {
  /** Who takes it. Null until chosen. */
  userId: string | null;
  name: string;
  dose: string;
  times: ClockTime[];
  weekdays: number[];
  /** The last day it is taken. Null: until someone removes it. */
  endsOn: CalendarDay | null;
};

const minutesOf = (time: ClockTime) => time.hours * 60 + time.minutes;

const inOrder = (times: readonly ClockTime[]): ClockTime[] =>
  [...times]
    .sort((a, b) => minutesOf(a) - minutesOf(b))
    .filter((time, index, all) => index === 0 || minutesOf(time) !== minutesOf(all[index - 1]!));

export function newMedicationForm(userId: string | null): MedicationFormState {
  return {
    userId,
    name: '',
    dose: '',
    times: [{ hours: 9, minutes: 0 }],
    weekdays: [...everyDay],
    endsOn: null,
  };
}

export function parseClock(text: string): ClockTime | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(text);
  if (match === null) {
    return null;
  }
  const [hours, minutes] = [Number(match[1]), Number(match[2])];
  return hours < 24 && minutes < 60 ? { hours, minutes } : null;
}

export function clockText(time: ClockTime): string {
  return `${String(time.hours).padStart(2, '0')}:${String(time.minutes).padStart(2, '0')}`;
}

export function formFromMedication(medication: Medication): MedicationFormState {
  return {
    userId: medication.userId,
    name: medication.name,
    dose: medication.dose,
    times: inOrder(medication.times.flatMap((text) => parseClock(text) ?? [])),
    weekdays: [...medication.weekdays],
    endsOn: medication.endsOn === null ? null : parseDayKey(medication.endsOn),
  };
}

/** Sets the time at `index`, or adds one when there is no such index. Kept in order, each once. */
export function withTime(
  form: MedicationFormState,
  index: number | null,
  time: ClockTime,
): MedicationFormState {
  const times =
    index === null
      ? [...form.times, time]
      : form.times.map((old, at) => (at === index ? time : old));
  return { ...form, times: inOrder(times) };
}

export function withoutTime(form: MedicationFormState, index: number): MedicationFormState {
  return { ...form, times: form.times.filter((_, at) => at !== index) };
}

/** A time to offer when adding one: four hours after the last, or nine in the morning. */
export function nextTime(form: MedicationFormState): ClockTime {
  const last = form.times[form.times.length - 1];
  return last === undefined
    ? { hours: 9, minutes: 0 }
    : { hours: (last.hours + 4) % 24, minutes: last.minutes };
}

export function toggleWeekday(form: MedicationFormState, day: number): MedicationFormState {
  const weekdays = form.weekdays.includes(day)
    ? form.weekdays.filter((other) => other !== day)
    : [...form.weekdays, day].sort((a, b) => a - b);
  return { ...form, weekdays };
}

export type MedicationField = 'userId' | 'name' | 'dose' | 'times' | 'weekdays' | 'endsOn';

/**
 * The fields that keep the medicine from being saved. Empty when it is ready. A last
 * day cannot be one that has already passed.
 */
export function invalidFields(
  form: MedicationFormState,
  today: CalendarDay = localDay(new Date()),
): MedicationField[] {
  const fields: MedicationField[] = [];
  if (form.userId === null) {
    fields.push('userId');
  }
  if (form.name.trim().length === 0) {
    fields.push('name');
  }
  if (form.dose.trim().length === 0) {
    fields.push('dose');
  }
  if (form.times.length === 0) {
    fields.push('times');
  }
  if (form.weekdays.length === 0) {
    fields.push('weekdays');
  }
  if (form.endsOn !== null && dayKey(form.endsOn) < dayKey(today)) {
    fields.push('endsOn');
  }
  return fields;
}

export type MedicationDraft = {
  userId: string;
  name: string;
  dose: string;
  times: string[];
  weekdays: number[];
  endsOn: string | null;
};

export function toMedicationDraft(
  form: MedicationFormState,
  today: CalendarDay = localDay(new Date()),
): MedicationDraft | null {
  if (form.userId === null || invalidFields(form, today).length > 0) {
    return null;
  }
  return {
    userId: form.userId,
    name: form.name.trim(),
    dose: form.dose.trim(),
    times: inOrder(form.times).map(clockText),
    weekdays: [...form.weekdays].sort((a, b) => a - b),
    endsOn: form.endsOn === null ? null : dayKey(form.endsOn),
  };
}

/** The days of the week in the order the person's calendar shows them. */
export function weekOrder(firstWeekday: number): number[] {
  return everyDay.map((_, index) => (firstWeekday + index) % 7);
}
