import { useLocalSearchParams } from 'expo-router';
import ChallengeProductDetailScreen from '@/components/screens/challenge-friend/ChallengeProductDetailScreen';

export default function ChallengeProductDetail() {
  const { id, productId } = useLocalSearchParams<{ id: string; productId: string }>();
  return <ChallengeProductDetailScreen challengeId={String(id)} productId={String(productId)} />;
}
