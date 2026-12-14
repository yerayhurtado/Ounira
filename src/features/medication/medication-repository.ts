import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

import type {
  Intake,
  IntakeItem,
  IntakeStatus,
  Medication,
  MedicationDraft,
} from './medication-model';

type MedicationRow = {
  id: string;
  family_id: string;
  user_id: string;
  name: string;
  dose: string;
  times: string[];
  weekdays: number[];
  timezone: string;
  ends_on: string | null;
  out_of_stock_at: string | null;
};

function toMedication(row: MedicationRow): Medication {
  return {
    id: row.id,
    familyId: row.family_id,
    userId: row.user_id,
    name: row.name,
    dose: row.dose,
    // The database says `09:00:00`.
    times: row.times.map((time) => time.slice(0, 5)),
    weekdays: row.weekdays,
    timezone: row.timezone,
    endsOn: row.ends_on,
    outOfStockAt: row.out_of_stock_at,
  };
}

/** Reads what was due out of what the database stored, trusting nothing about its shape. */
function toItems(raw: unknown): IntakeItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.flatMap((item: unknown) => {
    if (typeof item !== 'object' || item === null) {
      return [];
    }
    const { id, name, dose } = item as Record<string, unknown>;
    return typeof id === 'string' && typeof name === 'string' && typeof dose === 'string'
      ? [{ id, name, dose }]
      : [];
  });
}

/**
 * The medicines of a family that the caller may see: all of them for an adult of the
 * family, only their own for someone the family looks after. The database decides.
 */
export async function listMedications(familyId: string): Promise<Medication[]> {
  const { data, error } = await supabase
    .from('medications')
    .select(
      'id, family_id, user_id, name, dose, times, weekdays, timezone, ends_on, out_of_stock_at',
    )
    .eq('family_id', familyId)
    .order('name')
    .overrideTypes<MedicationRow[], { merge: false }>();
  if (error) {
    throw toDataAppError(error);
  }
  return data.map(toMedication);
}

/** The intakes of a family between two moments, as far as the caller may see them. */
export async function listIntakes(familyId: string, from: Date, to: Date): Promise<Intake[]> {
  const { data, error } = await supabase
    .from('medication_intakes')
    .select('id, family_id, user_id, due_at, items, status')
    .eq('family_id', familyId)
    .gte('due_at', from.toISOString())
    .lt('due_at', to.toISOString())
    .order('due_at');
  if (error) {
    throw toDataAppError(error);
  }
  return data.map((row) => ({
    id: row.id,
    familyId: row.family_id,
    userId: row.user_id,
    dueAt: row.due_at,
    items: toItems(row.items),
    status: row.status === 'taken' || row.status === 'skipped' ? row.status : null,
  }));
}

/** Writes a medicine down, or changes the one with `id`. Answers its id. */
export async function saveMedication(
  familyId: string,
  id: string | null,
  draft: MedicationDraft,
  timezone: string,
): Promise<string> {
  const { data, error } = await supabase.rpc('save_medication', {
    // The generated types do not know that a new medicine has no id yet.
    p_id: id as string,
    p_family_id: familyId,
    p_user_id: draft.userId,
    p_name: draft.name,
    p_dose: draft.dose,
    p_times: draft.times,
    p_weekdays: draft.weekdays,
    p_timezone: timezone,
    // The generated types do not know that a medicine may have no last day.
    p_ends_on: draft.endsOn as string,
  });
  if (error) {
    throw toDataAppError(error);
  }
  return data;
}

export async function deleteMedication(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_medication', { p_id: id });
  if (error) {
    throw toDataAppError(error);
  }
}

/** Says a medicine has run out, or that there is some again. */
export async function setMedicationStock(id: string, out: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_medication_stock', { p_id: id, p_out: out });
  if (error) {
    throw toDataAppError(error);
  }
}

/** The caller's answer to whether they took what was due. */
export async function answerIntake(id: string, status: IntakeStatus): Promise<void> {
  const { error } = await supabase.rpc('answer_intake', { p_id: id, p_status: status });
  if (error) {
    throw toDataAppError(error);
  }
}

/**
 * Tells the server which medication reminders this phone has set on its own clock, so
 * that it does not ring the phone for them too.
 */
export async function reportScheduledIntakes(token: string, due: readonly Date[]): Promise<void> {
  const { error } = await supabase.rpc('report_scheduled_intakes', {
    p_token: token,
    p_due: due.map((instant) => instant.toISOString()),
  });
  if (error) {
    throw toDataAppError(error);
  }
}
