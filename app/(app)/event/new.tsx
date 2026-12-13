import { useLocalSearchParams } from 'expo-router';

import { NewEventScreen } from '@/features/events/event-form-screens';

export default function NewEvent() {
  const { day } = useLocalSearchParams<{ day?: string }>();
  return <NewEventScreen day={day} />;
}
