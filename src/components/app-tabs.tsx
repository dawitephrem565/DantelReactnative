import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';

export default function AppTabs() {
  const scheme = useColorScheme();

  // Force cast the theme lookup context to bypass the "type never" type checker breakdown
  const colors = (Colors as any)[scheme === 'unspecified' || !scheme ? 'light' : scheme] || (Colors as any).light;

  // Safeguard color resolution with absolute string fallbacks
  const backgroundColor = colors.background || '#ffffff';
  const activeTabIndicatorColor = colors.surfaceVariant || colors.surfaceDim || '#dadadc';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor }} edges={["bottom"]}>
      <NativeTabs
        backgroundColor={backgroundColor}
        indicatorColor={activeTabIndicatorColor}
      >

        {/* --- Home Tab --- */}
        <NativeTabs.Trigger name="index">
          <View style={{ alignItems: 'center', paddingTop: 6, paddingBottom: 2 }}>
            <NativeTabs.Trigger.Icon
              src={require('@/assets/images/tabIcons/home.png')}
              renderingMode="template"
            />
            <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
          </View>
        </NativeTabs.Trigger>

        {/* --- Explore Tab --- */}
        <NativeTabs.Trigger name="explore">
          <View style={{ alignItems: 'center', paddingTop: 6, paddingBottom: 2 }}>
            <NativeTabs.Trigger.Icon
              src={require('@/assets/images/tabIcons/explore.png')}
              renderingMode="template"
            />
            <NativeTabs.Trigger.Label>Explore</NativeTabs.Trigger.Label>
          </View>
        </NativeTabs.Trigger>

      </NativeTabs>
    </SafeAreaView>
  );
}