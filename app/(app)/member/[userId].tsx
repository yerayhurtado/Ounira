import { useLocalSearchParams } from 'expo-router';

import { MemberScreen } from '@/features/families/member-screen';

export default function Member() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <MemberScreen memberId={userId} />;
}
