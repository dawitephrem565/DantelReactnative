import { Tabs, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

import GlobalDrawerLayout from '@/components/ui/GlobalDrawerLayout';
import { useAuth } from '@/context/AuthContext';
import { DrawerProvider, useDrawer } from '@/context/DrawerContext';
import { CAMPUS_ONBOARDED_KEY } from '@/lib/campusOnboarding';
import { getLens, loadLens, subscribeLens, type Lens } from '@/lib/lens';
import { useDantel } from '@/theme/useDantel';
import { typography } from '@/theme/dantel';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 74 : 64;

export default function TabLayout() {
  const { c, font } = useDantel();
  const [lens, setLensState] = useState<Lens>(getLens());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadLens().then((l) => { setLensState(l); setReady(true); });
    return subscribeLens(setLensState);
  }, []);
  const isShop = lens === 'shop';
  const isEarn = lens === 'earn';
  const isSell = lens === 'sell';

  // Hold the Tabs mount until the saved lens is known, so cold start opens the
  // correct role home (Earn → reseller-market) instead of always the Shop home.
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.surface }} />;
  const initialRoute = isEarn ? 'reseller-market' : isSell ? 'seller-shop' : 'index';

  return (
    <SafeAreaProvider>
      <DrawerProvider>
        <DrawerHost>
          <SafeAreaView style={[styles.masterContainer, { backgroundColor: c.surface }]} edges={['bottom']}>
            <Tabs
              initialRouteName={initialRoute}
              screenOptions={{
                headerShown: true,
                headerShadowVisible: false,
                headerStyle: { backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.outlineVariant },
                headerTitleAlign: 'center',
                headerTitleStyle: { ...typography.headlineMd, fontFamily: font.headline, color: c.onSurface },
                tabBarShowLabel: true,
                tabBarActiveTintColor: c.primary,
                tabBarInactiveTintColor: c.onSurfaceVariant,
                tabBarLabelStyle: { fontFamily: font.label, fontSize: 11, marginTop: -2 },
                tabBarStyle: [
                  styles.tabBarStyle,
                  { backgroundColor: c.surface, borderTopColor: c.outlineVariant },
                ],
              }}
            >
              {/* Role home screens — declared first so "Home" leads the bar in Earn/Sell. */}
              <Tabs.Screen
                name="reseller-market"
                options={{
                  href: isEarn ? undefined : null,
                  title: 'Dantel',
                  headerLeft: () => <HeaderMenuButton c={c} />,
                  headerRight: () => <HeaderBell c={c} />,
                  tabBarLabel: 'Home',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="home-outline" size={24} color={color} />,
                }}
              />
              <Tabs.Screen
                name="seller-shop"
                options={{
                  href: isSell ? undefined : null,
                  title: 'Dantel',
                  headerLeft: () => <HeaderMenuButton c={c} />,
                  headerRight: () => <HeaderBell c={c} />,
                  tabBarLabel: 'Home',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="storefront-outline" size={24} color={color} />,
                }}
              />
              <Tabs.Screen
                name="index"
                options={{
                  href: isShop ? undefined : null,
                  title: 'Dantel',
                  headerTitle: () => <Text style={{ fontFamily: font.headline, fontSize: 20, fontWeight: '700', color: c.onSurface, letterSpacing: 0.5 }}>Dantel</Text>,
                  headerLeft: () => <HeaderMenuButton c={c} />,
                  headerRight: () => <HeaderBell c={c} />,
                  tabBarLabel: 'Shop',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="shopping-outline" size={24} color={color} />,
                }}
              />
              <Tabs.Screen
                name="find-this-for-me"
                options={{
                  title: isEarn ? 'Requests' : 'Find it',
                  headerLeft: () => <HeaderMenuButton c={c} />,
                  headerRight: () => <HeaderBell c={c} />,
                  tabBarLabel: isEarn ? 'Requests' : 'Find it',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="magnify" size={24} color={color} />,
                }}
              />
              <Tabs.Screen
                name="my-money"
                options={{
                  title: isShop ? 'Orders' : isEarn ? 'Wallet' : 'My money',
                  headerLeft: () => <HeaderMenuButton c={c} />,
                  headerRight: () => <HeaderBell c={c} />,
                  tabBarLabel: isShop ? 'Orders' : isEarn ? 'Wallet' : 'My money',
                  tabBarIcon: ({ color }) => (
                    <MaterialCommunityIcons name={(isShop ? 'cube-outline' : 'wallet-outline') as any} size={24} color={color} />
                  ),
                }}
              />
              <Tabs.Screen
                name="network"
                options={{
                  title: 'Me',
                  headerLeft: () => <HeaderMenuButton c={c} />,
                  headerRight: () => <HeaderBell c={c} />,
                  tabBarLabel: 'Me',
                  tabBarIcon: ({ color }) => <MaterialCommunityIcons name="account-outline" size={24} color={color} />,
                }}
              />

              {/* Kept routable (via drawer / in-app links) but not in the bottom bar */}
              <Tabs.Screen name="seller-add-product" options={{ href: null, headerShown: false }} />
              <Tabs.Screen name="sell" options={{ href: null, title: 'Sell' }} />
              <Tabs.Screen name="explore" options={{ href: null, title: 'Bulk Orders' }} />
              <Tabs.Screen name="goal-challenge" options={{ href: null, headerShown: false }} />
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
      router.replace('/(auth)/login' as never);
    }
  };

  return (
    <GlobalDrawerLayout isOpen={isDrawerOpen} onClose={closeDrawer} onActionSelect={handleActionSelect}>
      {children}
    </GlobalDrawerLayout>
  );
}

function HeaderMenuButton({ c }: { c: any }) {
  const { openDrawer } = useDrawer();
  return (
    <TouchableOpacity style={[styles.headerIconBtn, { backgroundColor: c.surfaceContainer }]} onPress={openDrawer}>
      <MaterialCommunityIcons name="menu" color={c.onSurface} size={24} />
    </TouchableOpacity>
  );
}

function HeaderBell({ c }: { c: any }) {
  const [onboarded, setOnboarded] = useState(false);
  const bounceAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    AsyncStorage.getItem(CAMPUS_ONBOARDED_KEY).then((v) => setOnboarded(!!v));
  }, []);

  useEffect(() => {
    if (!onboarded) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: -6, duration: 350, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 350, useNativeDriver: true }),
        Animated.delay(2000),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [onboarded, bounceAnim]);

  return (
    <TouchableOpacity style={[styles.headerIconBtn, { backgroundColor: c.surfaceContainer }]} onPress={() => onboarded && router.push('/treat')}>
      <Animated.View style={{ transform: [{ translateY: bounceAnim }] }}>
        <MaterialCommunityIcons name="shopping-outline" size={22} color={c.onSurface} />
      </Animated.View>
      {onboarded && <View style={styles.campusDot} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  masterContainer: { flex: 1 },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
  },
  campusDot: { position: 'absolute', top: 6, right: 6, width: 9, height: 9, borderRadius: 5, backgroundColor: '#137A55' },
  tabBarStyle: {
    height: TAB_BAR_HEIGHT,
    borderTopWidth: 1,
    paddingTop: 6,
    paddingBottom: Platform.OS === 'ios' ? 14 : 8,
    elevation: 0,
    shadowOpacity: 0,
  },
});
