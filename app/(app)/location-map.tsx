import { useLocalSearchParams } from 'expo-router';

import { LocationMapScreen } from '@/features/location/location-map-screen';

export default function LocationMap() {
  const { person } = useLocalSearchParams<{ person?: string }>();
  return <LocationMapScreen personId={person} />;
}
