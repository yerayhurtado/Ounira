import { useLocalSearchParams } from 'expo-router';

import { NewMedicationScreen } from '@/features/medication/medication-form-screens';

export default function NewMedication() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  return <NewMedicationScreen userId={userId} />;
}
