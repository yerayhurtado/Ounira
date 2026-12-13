import { useLocalSearchParams } from 'expo-router';

import { EventDetailScreen } from '@/features/events/event-detail-screen';

export default function EventDetail() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  return <EventDetailScreen eventId={eventId} />;
}
