import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import {
  addDays,
  dayKey,
  monthKey,
  monthQueryRange,
  toLocalDate,
  type CalendarDay,
  type CalendarMonth,
} from './calendar-dates';
import {
  createEvent,
  deleteEvent,
  deleteEventSeries,
  getEvent,
  getEventSeries,
  getNextEvent,
  listEvents,
  respondToEvent,
  saveEventSeries,
  takeEventCharge,
  updateEvent,
} from './events-repository';
import type { SeriesDraft } from './event-repeat-model';
import type { AttendanceAnswer, EventDraft } from './types';

/** Every list of a family's events sits under this key, so one call refreshes them all. */
export const familyEventsKey = (familyId: string) => ['events', familyId] as const;
export const eventKey = (eventId: string) => ['event', eventId] as const;

/** The events that touch the month view. The previous month stays on screen while the next loads. */
export function useMonthEvents(familyId: string, month: CalendarMonth, weekStartsOn: number) {
  return useQuery({
    queryKey: [...familyEventsKey(familyId), 'month', monthKey(month), weekStartsOn],
    queryFn: () => {
      const { from, to } = monthQueryRange(month, weekStartsOn);
      return listEvents(familyId, from, to);
    },
    placeholderData: keepPreviousData,
  });
}

/**
 * The events that touch a run of days starting on `first`. A day is added on each
 * side because all-day events are stored on UTC days.
 */
export function useEventsWindow(familyId: string, first: CalendarDay, days: number) {
  return useQuery({
    queryKey: [...familyEventsKey(familyId), 'window', dayKey(first), days],
    queryFn: () =>
      listEvents(
        familyId,
        toLocalDate(addDays(first, -1), 0).toISOString(),
        toLocalDate(addDays(first, days + 1), 0).toISOString(),
      ),
    placeholderData: keepPreviousData,
  });
}

/**
 * The next thing on the family's calendar from now on, however far away it is. Home
 * uses it when the coming days are empty, so an event next month is still in sight.
 */
export function useNextEvent(familyId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...familyEventsKey(familyId), 'next'],
    queryFn: () => getNextEvent(familyId, new Date().toISOString()),
    enabled,
  });
}

/**
 * The calendar is shared and tab screens stay alive in the background, so returning
 * to one asks again for anything that has gone stale. A load already under way is kept.
 */
export function useRefreshEventsOnFocus(familyId: string) {
  const client = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      void client.refetchQueries(
        { queryKey: familyEventsKey(familyId), stale: true, type: 'active' },
        { cancelRefetch: false },
      );
    }, [client, familyId]),
  );
}

export function useEvent(eventId: string) {
  return useQuery({ queryKey: eventKey(eventId), queryFn: () => getEvent(eventId) });
}

/**
 * Each mutation names its family and event explicitly, like the family mutations:
 * nothing reads "the active family" at the moment of writing.
 */
export function useCreateEvent(familyId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (draft: EventDraft) => createEvent(familyId, draft),
    onSuccess: () => client.invalidateQueries({ queryKey: familyEventsKey(familyId) }),
  });
}

/**
 * Edits and answers refresh the event and the family's lists whether they succeed or
 * fail: a refusal usually means the event changed meanwhile, and the screen should
 * show the current truth.
 */
function useRefreshEvent(familyId: string, eventId: string) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: eventKey(eventId) }),
      client.invalidateQueries({ queryKey: familyEventsKey(familyId) }),
    ]);
}

export function useUpdateEvent(familyId: string, eventId: string) {
  const refresh = useRefreshEvent(familyId, eventId);
  return useMutation({
    mutationFn: (draft: EventDraft) => updateEvent(eventId, draft),
    onSettled: refresh,
  });
}

export function useRespondToEvent(familyId: string, eventId: string) {
  const refresh = useRefreshEvent(familyId, eventId);
  return useMutation({
    mutationFn: (answer: AttendanceAnswer) => respondToEvent(eventId, answer),
    onSettled: refresh,
  });
}

export function useTakeEventCharge(familyId: string, eventId: string) {
  const refresh = useRefreshEvent(familyId, eventId);
  return useMutation({
    mutationFn: () => takeEventCharge(eventId),
    onSettled: refresh,
  });
}

export function useDeleteEvent(familyId: string, eventId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => deleteEvent(eventId),
    onSuccess: () => {
      client.removeQueries({ queryKey: eventKey(eventId) });
      return client.invalidateQueries({ queryKey: familyEventsKey(familyId) });
    },
  });
}

export const eventSeriesKey = (seriesId: string) => ['event-series', seriesId] as const;

/** The repeating event behind one of its times, or null for whoever cannot read it. */
export function useEventSeries(seriesId: string | null) {
  return useQuery({
    queryKey: eventSeriesKey(seriesId ?? ''),
    queryFn: () => getEventSeries(seriesId ?? ''),
    enabled: seriesId !== null,
  });
}

/**
 * Writing or removing a repeating event redraws its times, so every list of the
 * family's events is asked for again, and so is each event that was open.
 */
function useRefreshSeries(familyId: string, seriesId: string | null) {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: familyEventsKey(familyId) }),
      client.invalidateQueries({ queryKey: ['event'] }),
      ...(seriesId !== null
        ? [client.invalidateQueries({ queryKey: eventSeriesKey(seriesId) })]
        : []),
    ]);
}

export function useSaveEventSeries(familyId: string, seriesId: string | null) {
  const refresh = useRefreshSeries(familyId, seriesId);
  return useMutation({
    mutationFn: (draft: SeriesDraft) => saveEventSeries(familyId, seriesId, draft),
    onSettled: refresh,
  });
}

export function useDeleteEventSeries(familyId: string, seriesId: string) {
  const refresh = useRefreshSeries(familyId, null);
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => deleteEventSeries(seriesId),
    onSuccess: () => {
      client.removeQueries({ queryKey: eventSeriesKey(seriesId) });
      return refresh();
    },
  });
}
