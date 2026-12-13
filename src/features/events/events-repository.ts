import { AppError } from '@/lib/errors';
import { getDeviceTimezone } from '@/lib/i18n/device';
import { supabase } from '@/lib/supabase/client';
import { toDataAppError } from '@/lib/supabase/data-errors';

import {
  toAttendanceStatus,
  type AttendanceAnswer,
  type EventDraft,
  type FamilyEvent,
} from './types';

const eventColumns =
  'id, family_id, created_by, title, description, starts_at, ends_at, all_day, location_label, ' +
  'event_participants (user_id, attendance_status, is_responsible)';

type EventRow = {
  id: string;
  family_id: string;
  created_by: string | null;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  location_label: string | null;
  event_participants: { user_id: string; attendance_status: string; is_responsible: boolean }[];
};

function toEvent(row: EventRow): FamilyEvent {
  return {
    id: row.id,
    familyId: row.family_id,
    createdBy: row.created_by,
    title: row.title,
    description: row.description,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day,
    locationLabel: row.location_label,
    participants: row.event_participants.map((participant) => ({
      userId: participant.user_id,
      status: toAttendanceStatus(participant.attendance_status),
      isResponsible: participant.is_responsible,
    })),
  };
}

/** Every event of the family that overlaps the period, which is given as two instants. */
export async function listEvents(
  familyId: string,
  from: string,
  to: string,
): Promise<FamilyEvent[]> {
  const { data, error } = await supabase
    .from('events')
    .select(eventColumns)
    .eq('family_id', familyId)
    .lt('starts_at', to)
    .gt('ends_at', from)
    .order('starts_at')
    .overrideTypes<EventRow[], { merge: false }>();
  if (error) {
    throw toDataAppError(error);
  }
  return data.map(toEvent);
}

/** The first event of the family that has not ended at the given instant, if there is one. */
export async function getNextEvent(familyId: string, after: string): Promise<FamilyEvent | null> {
  const { data, error } = await supabase
    .from('events')
    .select(eventColumns)
    .eq('family_id', familyId)
    .gt('ends_at', after)
    .order('starts_at')
    .limit(1)
    .overrideTypes<EventRow[], { merge: false }>();
  if (error) {
    throw toDataAppError(error);
  }
  const row = data[0];
  return row !== undefined ? toEvent(row) : null;
}

export async function getEvent(eventId: string): Promise<FamilyEvent> {
  const { data, error } = await supabase
    .from('events')
    .select(eventColumns)
    .eq('id', eventId)
    .maybeSingle()
    .overrideTypes<EventRow, { merge: false }>();
  if (error) {
    throw toDataAppError(error);
  }
  // Row Level Security hides an event of another family exactly as if it did not exist.
  if (data === null) {
    throw new AppError('event_not_found');
  }
  return toEvent(data);
}

/** The database turns empty optional text into "no value", so blanks are sent as they are. */
function eventArguments(draft: EventDraft) {
  return {
    p_title: draft.title,
    p_description: draft.description,
    p_starts_at: draft.startsAt,
    p_ends_at: draft.endsAt,
    p_all_day: draft.allDay,
    // An all-day event is a date, not an instant: it has no zone.
    p_timezone: draft.allDay ? '' : (getDeviceTimezone() ?? ''),
    p_location_label: draft.locationLabel,
    p_participant_ids: draft.participantIds,
    p_responsible_ids: draft.responsibleIds,
  };
}

export async function createEvent(familyId: string, draft: EventDraft): Promise<string> {
  const { data, error } = await supabase.rpc('create_event', {
    p_family_id: familyId,
    ...eventArguments(draft),
  });
  if (error) {
    throw toDataAppError(error);
  }
  return data;
}

export async function updateEvent(eventId: string, draft: EventDraft): Promise<void> {
  const { error } = await supabase.rpc('update_event', {
    p_event_id: eventId,
    ...eventArguments(draft),
  });
  if (error) {
    throw toDataAppError(error);
  }
}

export async function deleteEvent(eventId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_event', { p_event_id: eventId });
  if (error) {
    throw toDataAppError(error);
  }
}

/** Records the caller's own answer. Nobody can answer for someone else. */
export async function respondToEvent(eventId: string, answer: AttendanceAnswer): Promise<void> {
  const { error } = await supabase.rpc('respond_to_event', {
    p_event_id: eventId,
    p_status: answer,
  });
  if (error) {
    throw toDataAppError(error);
  }
}

/**
 * Puts the caller in charge of an event, joining it if they were not part of it. It
 * also records them as going. Nobody can be put in charge by someone else this way.
 */
export async function takeEventCharge(eventId: string): Promise<void> {
  const { error } = await supabase.rpc('take_event_charge', { p_event_id: eventId });
  if (error) {
    throw toDataAppError(error);
  }
}
