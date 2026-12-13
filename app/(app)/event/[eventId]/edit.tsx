import { useLocalSearchParams } from 'expo-router';

import { EditEventScreen } from '@/features/events/event-form-screens';

export default function EditEvent() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  return <EditEventScreen eventId={eventId} />;
}
