import { useLocalSearchParams } from 'expo-router';
import AcceptChallengeScreen from '@/components/screens/challenge-friend/AcceptChallengeScreen';

export default function ChallengeFriendAccept() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AcceptChallengeScreen challengeId={String(id)} />;
}
