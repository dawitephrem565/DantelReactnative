import TreatScreen from '@/components/screens/TreatScreen';
import { useLocalSearchParams } from 'expo-router';

export default function TreatShop() {
  const { mode, goal } = useLocalSearchParams<{ mode?: string; goal?: string }>();
  return (
    <TreatScreen
      orderForOtherOnly={mode === 'order-for-other'}
      goalType={goal === 'coffee' ? 'coffee' : 'food'}
    />
  );
}
