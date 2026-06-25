import { checkForUpdate } from '@/utils/storeUtils';
import {
  Inter_400Regular,
  Inter_500Medium,
} from '@expo-google-fonts/inter';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as FileSystem from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import { Slot, useRouter, useSegments } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, useColorScheme, View } from 'react-native';

SplashScreen.preventAutoHideAsync();

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { NavigationProvider } from '@/context/NavigationContext';
import { ShippingProvider } from '@/context/ShippingContext';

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
const NOTIFICATION_COLOR = '#208AEF';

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

let firebase: any = null;
let messaging: any = null;

if (Platform.OS !== 'web') {
  firebase = require('@react-native-firebase/app').default;
  messaging = require('@react-native-firebase/messaging').default;
}

// @ts-ignore
if (typeof global.setImmediate === 'undefined') { global.setImmediate = setTimeout; }

if (Platform.OS !== 'web' && firebase && firebase.apps.length === 0) {
  try {
    firebase.initializeApp({
      apiKey: "AIzaSyAB1_Zxg6-9CffKS4rE31wYHZqXmteXwNg",
      appId: "1:733904599357:web:d4f01165371a1651f7ed54",
      projectId: "adey-dc43b",
      databaseURL: "https://adey-dc43b.firebaseio.com",
      authDomain: "adey-dc43b.firebaseapp.com",
      storageBucket: "adey-dc43b.appspot.com",
      messagingSenderId: "733904599357",
    });
    console.log("Firebase initialized successfully at root layer.");
  } catch (error) {
    console.error("Firebase initialization failed:", error);
  }
}

if (Platform.OS !== 'web' && messaging) {
  messaging().setBackgroundMessageHandler(async (remoteMessage: any) => {
    console.log('Message handled in the background/quit state:', remoteMessage);
    await scheduleRemoteNotification(remoteMessage);
  });
}

function RootLayoutNav() {
  const { isSignedIn } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), 150);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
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

    if (Platform.OS !== 'web' && messaging) {
      unsubscribeMessage = messaging().onMessage(async (remoteMessage: any) => {
        console.log('Foreground message received:', remoteMessage);
        await scheduleRemoteNotification(remoteMessage);
      });

      unsubscribeTokenRefresh = messaging().onTokenRefresh((token: string) => {
        console.log('FCM Token Refreshed:', token);
      });

      messaging().onNotificationOpenedApp((remoteMessage: any) => {
        console.log('Notification caused app to open from background state:', remoteMessage);
      });

      messaging().getInitialNotification().then((remoteMessage: any) => {
        if (remoteMessage) {
          console.log('Notification caused app to open from quit state:', remoteMessage);
        }
      });
    }

    return () => {
      unsubscribeMessage();
      unsubscribeTokenRefresh();
    };
  }, []);

  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;

  useEffect(() => {
    if (!isReady) return;
    const inAuthGroup = segmentsRef.current[0] === '(auth)';
    if (!isSignedIn && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isSignedIn && inAuthGroup) {
      router.replace('/');
    }
  }, [isSignedIn, isReady]);

  if (!isReady) {
    return (
      <View style={styles.centeredLoader}>
        <ActivityIndicator size="large" color="#0c1b3a" />
      </View>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_700Bold,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_400Regular,
    Inter_400Regular,
    Inter_500Medium,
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
          <NavigationProvider>
            <ShippingProvider>
              <RootLayoutNav />
              <StatusBar style="dark" />
            </ShippingProvider>
          </NavigationProvider>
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