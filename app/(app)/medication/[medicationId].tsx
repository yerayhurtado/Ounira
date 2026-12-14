import { useLocalSearchParams } from 'expo-router';

import { EditMedicationScreen } from '@/features/medication/medication-form-screens';

export default function EditMedication() {
  const { medicationId } = useLocalSearchParams<{ medicationId: string }>();
  return <EditMedicationScreen medicationId={medicationId} />;
}
