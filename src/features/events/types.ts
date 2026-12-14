export const attendanceStatuses = ['pending', 'going', 'not_going', 'maybe'] as const;

export type AttendanceStatus = (typeof attendanceStatuses)[number];

/** The answers a person can give. `pending` is the absence of an answer. */
export const attendanceAnswers = ['going', 'maybe', 'not_going'] as const;

export type AttendanceAnswer = (typeof attendanceAnswers)[number];

/** Status values from the server that the app does not know count as no answer yet. */
export function toAttendanceStatus(value: string): AttendanceStatus {
  return attendanceStatuses.find((status) => status === value) ?? 'pending';
}

export type EventParticipant = {
  userId: string;
  status: AttendanceStatus;
  isResponsible: boolean;
};

export type FamilyEvent = {
  id: string;
  familyId: string;
  createdBy: string | null;
  title: string;
  description: string | null;
  /** ISO instants. For an all-day event they are whole UTC days: read them with `eventSpan`. */
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  locationLabel: string | null;
  /** The repeating event this is one time of, if it is. */
  seriesId: string | null;
  participants: EventParticipant[];
};

/** What a person fills in to create or change an event. */
export type EventDraft = {
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  locationLabel: string;
  participantIds: string[];
  responsibleIds: string[];
};
