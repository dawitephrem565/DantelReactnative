import { useLocalSearchParams } from 'expo-router';
import ChallengeFriendDetailScreen from '@/components/screens/challenge-friend/ChallengeFriendDetailScreen';

export default function ChallengeFriendDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChallengeFriendDetailScreen challengeId={String(id)} />;
}
