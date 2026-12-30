import CampusTreatEarnScreen from '@/components/screens/CampusTreatEarnScreen';
import { CAMPUS_ONBOARDED_KEY } from '@/lib/campusOnboarding';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

export default function Treat() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.setItem(CAMPUS_ONBOARDED_KEY, 'true').catch(() => {});
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F5F6FA' }} />
    );
  }

  return <CampusTreatEarnScreen />;
}
