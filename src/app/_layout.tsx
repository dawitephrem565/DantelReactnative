import { checkForUpdate } from '@/utils/storeUtils';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import * as FileSystem from 'expo-file-system/legacy';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { Slot, useRouter, useSegments } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';

SplashScreen.preventAutoHideAsync();

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { consumePendingRedirect, phonePromptSeenKey } from '@/lib/authGate';
import { isOnboarded } from '@/lib/onboarding';
import { loadMode } from '@/lib/themeMode';
import { commerceApi } from '@/lib/commerceApi';
import { LanguageProvider } from '@/context/LanguageContext';
import { NavigationProvider } from '@/context/NavigationContext';
import { ShippingProvider } from '@/context/ShippingContext';
import { RootErrorBoundary } from '@/features/goal-challenge/components/ErrorBoundary';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 3,
      retryDelay: (attempt: number) => Math.min(20_000, 600 * 2 ** attempt),
      refetchOnWindowFocus: false,
    },
  },
});

// Configure foreground notification behavior globally meeting exact modern types
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const NOTIFICATION_CHANNEL = 'default_channel';
const NOTIFICATION_SMALL_ICON = 'ic_launcher';
const NOTIFICATION_COLOR = '#155EEF';

function getNotificationInfo(remoteMessage: any) {
  const title =
    remoteMessage.notification?.title ||
    remoteMessage.data?.title ||
    remoteMessage.data?.notificationTitle ||
    'New Notification';
  const body =
    remoteMessage.notification?.body ||
    remoteMessage.data?.body ||
    remoteMessage.data?.message ||
    remoteMessage.data?.notificationBody ||
    '';
  const subtitle =
    remoteMessage.notification?.subtitle ||
    remoteMessage.data?.subtitle ||
    '';
  const imageUrl =
    remoteMessage.notification?.imageUrl ||
    remoteMessage.notification?.android?.imageUrl ||
    remoteMessage.notification?.apple?.imageUrl ||
    remoteMessage.data?.imageUrl ||
    remoteMessage.data?.image ||
    remoteMessage.data?.image_url ||
    remoteMessage.data?.imageUri ||
    null;

  return { title, body, subtitle, imageUrl };
}

async function downloadNotificationImageAsync(imageUrl: string | null) {
  if (!imageUrl) {
    return null;
  }

  try {
    const fileExtension = imageUrl.split('?')[0].split('.').pop()?.toLowerCase() || 'jpg';
    const localUri = `${FileSystem.cacheDirectory}notification-image-${Date.now()}.${fileExtension}`;
    const downloadedFile = await FileSystem.downloadAsync(imageUrl, localUri);
    return downloadedFile.uri;
  } catch (error) {
    console.warn('[Notifications] image download failed:', error);
    return null;
  }
}

async function scheduleRemoteNotification(remoteMessage: any) {
  const { title, body, subtitle, imageUrl } = getNotificationInfo(remoteMessage);
  if (!title && !body) {
    console.warn('[Notifications] Notification skipped because it contains no title or body', remoteMessage);
    return;
  }

  let attachmentUri: string | null = null;
  if (imageUrl) {
    attachmentUri = await downloadNotificationImageAsync(imageUrl);
  }

  const content: any = {
    title,
    body,
    subtitle: subtitle || undefined,
    data: remoteMessage.data || {},
    sound: 'default',
    android: {
      channelId: NOTIFICATION_CHANNEL,
      smallIcon: NOTIFICATION_SMALL_ICON,
      color: NOTIFICATION_COLOR,
      pressAction: { id: 'default' },
    },
  };

  if (attachmentUri && Platform.OS === 'ios') {
    content.attachments = [{ url: attachmentUri }];
  }

  await Notifications.scheduleNotificationAsync({
    content,
    trigger: null,
  });
}

let messaging: any = null;
let crashlytics: any = null;

if (Platform.OS !== 'web') {
  try { messaging = require('@react-native-firebase/messaging').default; } catch {}
  try { crashlytics = require('@react-native-firebase/crashlytics').default; } catch {}
}

// @ts-ignore
if (typeof global.setImmediate === 'undefined') { global.setImmediate = setTimeout; }

// Native iOS/Android: never call initializeApp with JS/web credentials.
// GoogleService-Info.plist / google-services.json auto-configure the default app.
// A manual initializeApp here (wrong appId format) crashes the native Firebase SDK at launch.

if (Platform.OS !== 'web' && crashlytics) {
  try {
    crashlytics().setCrashlyticsCollectionEnabled(true);
  } catch {}
}

const originalConsoleError = console.error;
console.error = (...args: any[]) => {
  originalConsoleError(...args);
  if (Platform.OS !== 'web' && crashlytics) {
    try {
      const message = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
      crashlytics().recordError(new Error(message));
    } catch {}
  }
};

if (Platform.OS !== 'web') {
  const errorHandler = (error: any) => {
    if (crashlytics) {
      try {
        crashlytics().recordError(error);
      } catch {}
    }
  };
  const globalHandler = (event: any) => {
    errorHandler(event.error || new Error(event.message || 'Unknown error'));
  };
  if (typeof globalThis !== 'undefined') {
    (globalThis as any).ErrorUtils?.setGlobalHandler?.(globalHandler);
  }
}

if (Platform.OS !== 'web' && messaging) {
  try {
    messaging().setBackgroundMessageHandler(async (remoteMessage: any) => {
      console.log('Message handled in the background/quit state:', remoteMessage);
      await scheduleRemoteNotification(remoteMessage);
    });
  } catch {}
}

function RootLayoutNav() {
  const { user, isSignedIn, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const phoneCheckedRef = useRef<string | null>(null);
  const signedInRef = useRef(isSignedIn);
  signedInRef.current = isSignedIn;
  const [isReady, setIsReady] = useState(false);
  const lastRedirectRef = useRef<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), 150);
    return () => clearTimeout(timer);
  }, []);

  // First-run onboarding: when the flag is unset, open the wizard once.
  const onboardCheckedRef = useRef(false);
  useEffect(() => {
    if (!isReady || onboardCheckedRef.current) return;
    let cancelled = false;
    isOnboarded().then((done) => {
      if (cancelled) return;
      onboardCheckedRef.current = true;
      if (!done) router.replace('/onboarding' as never);
    });
    return () => { cancelled = true; };
  }, [isReady, router]);

  useEffect(() => {
    loadMode();
    checkForUpdate();

    const requestUserPermission = async () => {
      if (Platform.OS === 'web' || !messaging) return;

      const permissionResponse = await Notifications.requestPermissionsAsync();
      const enabled = permissionResponse.granted;

      if (!enabled) {
        console.warn('[Notifications] Push notification permissions denied');
        return;
      }

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL, {
          name: 'Default Channel',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#FF231F7A',
        });
      }

      try {
        await messaging().registerDeviceForRemoteMessages();
        const token = await messaging().getToken();
        console.log('FCM Token:', token);
      } catch (error) {
        console.error('Failed to fetch FCM token:', error);
      }
    };
    requestUserPermission();

    let unsubscribeMessage = () => { };
    let unsubscribeTokenRefresh = () => { };
    let unsubscribeNotificationResponse: ReturnType<typeof Notifications.addNotificationResponseReceivedListener> | null = null;
    const openNotificationTarget = (remoteMessage: any) => {
      const type = remoteMessage?.data?.type;
      if (signedInRef.current && (type === 'PRICE_REQUEST' || type === 'PRICE_ANSWERED')) {
        router.push('/price-requests' as never);
      }
    };

    if (Platform.OS !== 'web') {
      unsubscribeNotificationResponse = Notifications.addNotificationResponseReceivedListener((response) => {
        openNotificationTarget(response.notification.request.content.data);
      });
    }

    if (Platform.OS !== 'web' && messaging) {
      unsubscribeMessage = messaging().onMessage(async (remoteMessage: any) => {
        console.log('Foreground message received:', remoteMessage);
        await scheduleRemoteNotification(remoteMessage);
      });

      unsubscribeTokenRefresh = messaging().onTokenRefresh((token: string) => {
        console.log('FCM Token Refreshed:', token);
      });

      messaging().onNotificationOpenedApp((remoteMessage: any) => {
        openNotificationTarget(remoteMessage);
      });

      messaging().getInitialNotification().then((remoteMessage: any) => {
        if (remoteMessage) {
          openNotificationTarget(remoteMessage);
        }
      });
    }

    return () => {
      unsubscribeMessage();
      unsubscribeTokenRefresh();
      unsubscribeNotificationResponse?.remove();
    };
  }, []);

  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;
  const treatLandingRef = useRef(false);

  // Android QR deep-link safety net: expo-router can miss the initial URL
  // (or drop the event on warm start). Listen + recover so /treat always wins.
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const isTreatUrl = (url: string | null | undefined): boolean => {
      if (!url) return false;
      const u = url.toLowerCase();
      return u.includes('dantel.org/treat') || u.startsWith('dantel://treat') || u.includes('/treat-shop');
    };

    const goTreat = () => {
      treatLandingRef.current = true;
      router.replace('/treat');
    };

    let mounted = true;
    Linking.getInitialURL()
      .then((url) => {
        if (!mounted || !isTreatUrl(url)) return;
        goTreat();
      })
      .catch(() => {});

    const sub = Linking.addEventListener('url', ({ url }) => {
      if (isTreatUrl(url)) goTreat();
    });

    return () => {
      mounted = false;
      sub.remove();
    };
  }, [router]);

  useEffect(() => {
    if (!isReady || loading) return; // Wait until auth has settled before any redirect
    if (isSignedIn && segments[0] === '(auth)') {
      treatLandingRef.current = false;
      lastRedirectRef.current = 'home';
      router.replace((consumePendingRedirect() ?? '/') as never);
    }
  }, [isSignedIn, isReady, loading, segments, router]);

  // Signed-in users must have a phone number before checkout/joining a goal.
  useEffect(() => {
    if (!isReady || loading || !isSignedIn) {
      phoneCheckedRef.current = null;
      return;
    }
    const uid: string | undefined = user?.uid || user?.id;
    const seg0 = segments[0] as string | undefined;
    if (!uid || seg0 === 'phone' || seg0 === '(auth)' || seg0 === 'treat' || seg0 === 'treat-shop' || seg0 === 'campus-onboarding') return;
    if (phoneCheckedRef.current === uid) return;
    let cancelled = false;
    commerceApi
      .post<{ phone?: string | null }>('profile/me', {})
      .then(async (me) => {
        if (cancelled || me?.phone) return;
        const seen = await AsyncStorage.getItem(phonePromptSeenKey(uid));
        if (!cancelled && !seen) router.push('/phone');
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) phoneCheckedRef.current = uid;
      });
    return () => {
      cancelled = true;
    };
  }, [isReady, loading, isSignedIn, user?.uid, user?.id, segments, router]);

  if (!isReady) {
    return (
      <View style={styles.centeredLoader}>
        <ActivityIndicator size="large" color="#0B1220" />
      </View>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  const [fontsLoaded, fontError] = useFonts({
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    DMSans_400Regular: require('../../assets/fonts/DMSans-Regular.ttf'),
    DMSans_500Medium: require('../../assets/fonts/DMSans-Medium.ttf'),
    DMSans_600SemiBold: require('../../assets/fonts/DMSans-SemiBold.ttf'),
    DMSans_700Bold: require('../../assets/fonts/DMSans-Bold.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <LanguageProvider>
          <RootErrorBoundary>
            <QueryClientProvider client={queryClient}>
              <NavigationProvider>
                <ShippingProvider>
                  <RootLayoutNav />
                  <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
                </ShippingProvider>
              </NavigationProvider>
            </QueryClientProvider>
          </RootErrorBoundary>
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  centeredLoader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
});