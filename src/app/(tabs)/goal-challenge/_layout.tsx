import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useDrawer } from '@/context/DrawerContext';
import { useTheme } from '@/hooks/use-theme';

function MenuButton() {
  const theme = useTheme();
  const { openDrawer } = useDrawer();

  return (
    <TouchableOpacity
      style={styles.menuButton}
      onPress={openDrawer}
      accessibilityRole="button"
      accessibilityLabel="Open menu"
    >
      <MaterialCommunityIcons name="menu" size={24} color={theme.onSurface} />
    </TouchableOpacity>
  );
}

export default function GoalChallengeLayout() {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.surface },
        headerShadowVisible: false,
        headerTintColor: theme.onSurface,
        headerTitleStyle: styles.headerTitle,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: t('gc_title'), headerLeft: () => <MenuButton /> }} />
      <Stack.Screen name="progress" options={{ title: t('gc_title'), headerLeft: () => <MenuButton /> }} />
      <Stack.Screen name="tiers" options={{ title: t('gc_choose_goal'), headerLeft: () => <MenuButton /> }} />
      <Stack.Screen name="confirm" options={{ title: t('gc_confirm_title') }} />
      <Stack.Screen name="orders" options={{ title: t('gc_orders_title') }} />
      <Stack.Screen name="order/[id]" options={{ title: t('gc_order_detail') }} />
      <Stack.Screen name="order-for-buyer" options={{ title: t('gc_order_for_buyer'), presentation: 'modal' }} />
      <Stack.Screen name="qr" options={{ title: t('gc_qr_title') }} />
      <Stack.Screen name="rules" options={{ title: t('gc_rules_title') }} />
      <Stack.Screen name="leaderboard" options={{ title: t('gc_leaderboard_title') }} />
      <Stack.Screen name="result/[cycleId]" options={{ title: t('gc_result_title') }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  headerTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
