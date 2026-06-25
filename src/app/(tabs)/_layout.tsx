import { Tabs } from 'expo-router';
import { Platform, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

// Icons
import GlobalDrawerLayout from '@/components/ui/GlobalDrawerLayout';
import { Typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { DrawerProvider, useDrawer } from '@/context/DrawerContext';
import { useTheme } from '@/hooks/use-theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 74 : 64;

export default function TabLayout() {
  const theme = useTheme() as any;

  return (
    <SafeAreaProvider>
      <DrawerProvider>
        <DrawerHost>
          <SafeAreaView style={[styles.masterContainer, { backgroundColor: theme?.surface || '#ffffff' }]} edges={['bottom']}>
            <Tabs
              screenOptions={{
                headerShown: true,
                headerShadowVisible: false,
                headerStyle: {
                  backgroundColor: theme?.surface || '#ffffff',
                  borderBottomWidth: 1,
                  borderBottomColor: theme?.outlineVariant || '#E8EAF0',
                },
                headerTitleAlign: 'center',
                headerTitleStyle: {
                  ...Typography.titleMd,
                  color: theme?.onSurface || '#0a0d14',
                },
                tabBarShowLabel: true,
                tabBarActiveTintColor: theme?.primary || '#00446b',
                tabBarInactiveTintColor: theme?.outline || '#717880',
                tabBarLabelStyle: {
                  fontFamily: 'Inter_500Medium',
                  fontSize: 10,
                  marginTop: -4,
                },
                tabBarStyle: [styles.tabBarStyle, { backgroundColor: theme?.surface || '#ffffff', borderTopColor: theme?.outlineVariant || '#E8EAF0' }],
              }}
            >
              <Tabs.Screen
                name="index"
                options={{
                  headerTitle: () => <Text style={[styles.headerLogo, { color: theme?.onSurface }]}>DANTEL</Text>,
                  headerLeft: () => <HeaderMenuButton theme={theme} />,
                  headerRight: () => <HeaderBell theme={theme} />,
                  tabBarLabel: 'Explore',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="compass-outline" size={26} color={color} />,
                }}
              />
              <Tabs.Screen
                name="explore"
                options={{
                  headerTitle: 'Bulk Orders',
                  headerLeft: () => <HeaderMenuButton theme={theme} />,
                  headerRight: () => <HeaderBell theme={theme} />,
                  tabBarLabel: 'Bulk',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="package-variant-closed" size={26} color={color} />,
                }}
              />
              <Tabs.Screen
                name="sell"
                options={{
                  headerTitle: 'Sell',
                  headerLeft: () => <HeaderMenuButton theme={theme} />,
                  headerRight: () => <HeaderBell theme={theme} />,
                  tabBarLabel: 'Sell',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="plus-circle-outline" size={26} color={color} />,
                }}
              />
              <Tabs.Screen
                name="challenge"
                options={{
                  headerTitle: 'Challenges',
                  headerLeft: () => <HeaderMenuButton theme={theme} />,
                  headerRight: () => <HeaderBell theme={theme} />,
                  tabBarLabel: 'Challenge',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="trophy-outline" size={26} color={color} />,
                }}
              />
              <Tabs.Screen
                name="network"
                options={{
                  headerTitle: 'Profile',
                  headerLeft: () => <HeaderMenuButton theme={theme} />,
                  headerRight: () => <HeaderBell theme={theme} />,
                  tabBarLabel: 'Profile',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="account-outline" size={26} color={color} />,
                }}
              />
            </Tabs>
          </SafeAreaView>
        </DrawerHost>
      </DrawerProvider>
    </SafeAreaProvider>
  );
}

function DrawerHost({ children }: { children: React.ReactNode }) {
  const { isDrawerOpen, closeDrawer } = useDrawer();
  const { signOut } = useAuth();

  const handleActionSelect = async (routeKey: string) => {
    if (routeKey === 'sign_out') {
      closeDrawer();
      try {
        await signOut();
      } catch (error) {
        console.error('Sign out error:', error);
      }
    }
  };

  return (
    <GlobalDrawerLayout isOpen={isDrawerOpen} onClose={closeDrawer} onActionSelect={handleActionSelect}>
      {children}
    </GlobalDrawerLayout>
  );
}

function HeaderMenuButton({ theme }: { theme: any }) {
  const { openDrawer } = useDrawer();
  return (
    <TouchableOpacity style={[styles.headerIconBtn, { backgroundColor: theme?.surfaceContainerLowest || 'transparent' }]} onPress={openDrawer}>
      <MaterialCommunityIcons name="menu" color={theme?.onSurface || "#0a0d14"} size={26} />
    </TouchableOpacity>
  );
}

function HeaderBell({ theme }: { theme: any }) {
  return (
    <TouchableOpacity style={[styles.headerIconBtn, { backgroundColor: theme?.surfaceContainerLowest || 'transparent' }]}>
      <MaterialCommunityIcons name="shopping-outline" size={24} color={theme?.onSurface || "#0a0d14"} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  masterContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  headerLogo: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 22,
    letterSpacing: 2,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f1f3f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
  },
  tabBarStyle: {
    height: TAB_BAR_HEIGHT,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#E8EAF0',
    paddingTop: 6,
    // Reduced padding calculations so labels stay clean when safearea scales the container up
    paddingBottom: Platform.OS === 'ios' ? 14 : 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
});