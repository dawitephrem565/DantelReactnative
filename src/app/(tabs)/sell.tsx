import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';
import SellScreen from '@/components/screens/SellScreen';
import { useAuth } from '@/context/AuthContext';
import { setPendingRedirect } from '@/lib/authGate';
import { useTheme } from '@/hooks/use-theme';

export default function Sell() {
  const router = useRouter();
  const theme = useTheme() as any;
  const { isSignedIn, loading } = useAuth();

  useEffect(() => {
    if (loading || isSignedIn) return;
    setPendingRedirect('/sell');
    router.push('/(auth)/login');
  }, [loading, isSignedIn, router]);

  if (loading || !isSignedIn) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme?.background || '#F9FAFB' }}>
        <ActivityIndicator size="large" color={theme?.primary || '#155EEF'} />
      </View>
    );
  }

  return <SellScreen />;
}
