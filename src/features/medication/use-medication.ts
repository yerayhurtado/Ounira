import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getDeviceTimezone } from '@/lib/i18n/device';

import type { IntakeStatus, MedicationDraft } from './medication-model';
import {
  answerIntake,
  deleteMedication,
  listIntakes,
  listMedications,
  saveMedication,
  setMedicationStock,
} from './medication-repository';

export const medicationKey = ['medication'] as const;
export const medicationsKey = (familyId: string) => [...medicationKey, 'list', familyId] as const;
export const intakesKey = (familyId: string) => [...medicationKey, 'intakes', familyId] as const;

const hour = 60 * 60_000;

/** How the medicines of a family are read, for whoever needs several families at once. */
export const medicationsQuery = (familyId: string) => ({
  queryKey: medicationsKey(familyId),
  queryFn: () => listMedications(familyId),
});

export function useMedications(familyId: string, enabled = true) {
  return useQuery({ ...medicationsQuery(familyId), enabled });
}

/**
 * The intakes of today, by this phone's clock. Asked again every minute while on
 * screen: a dose is only worth showing as due at the moment it is.
 */
export const intakesQuery = (familyId: string) => ({
  queryKey: intakesKey(familyId),
  queryFn: () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return listIntakes(familyId, start, new Date(start.getTime() + 24 * hour));
  },
});

export function useIntakes(familyId: string, enabled = true) {
  return useQuery({
    ...intakesQuery(familyId),
    enabled,
    refetchInterval: 60_000,
    staleTime: 0,
  });
}

function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: medicationKey });
}

export function useSaveMedication(familyId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, draft }: { id: string | null; draft: MedicationDraft }) =>
      // The times are by the clock of whoever writes them down.
      saveMedication(familyId, id, draft, getDeviceTimezone() ?? 'UTC'),
    onSettled: refresh,
  });
}

export function useDeleteMedication() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: deleteMedication, onSettled: refresh });
}

export function useSetMedicationStock() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, out }: { id: string; out: boolean }) => setMedicationStock(id, out),
    onSettled: refresh,
  });
}

export function useAnswerIntake() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: IntakeStatus }) => answerIntake(id, status),
    onSettled: refresh,
  });
}
