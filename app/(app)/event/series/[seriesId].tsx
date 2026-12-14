import { useLocalSearchParams } from 'expo-router';

import { EditSeriesScreen } from '@/features/events/event-form-screens';

export default function EditSeries() {
  const { seriesId } = useLocalSearchParams<{ seriesId: string }>();
  return <EditSeriesScreen seriesId={seriesId} />;
}
