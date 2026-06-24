import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Slot, useRouter, useSegments } from 'expo-router';
import { Alert } from 'react-native';
// Import Platform to conditionally use React Native Firebase
import { Platform } from 'react-native';
import { checkForUpdate } from '@/utils/storeUtils';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, useColorScheme, View } from 'react-native';
import {
  useFonts,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_400Regular,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  Inter_400Regular,
  Inter_500Medium,
} from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';

SplashScreen.preventAutoHideAsync();

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { NavigationProvider } from '@/context/NavigationContext';
import { ShippingProvider } from '@/context/ShippingContext';

// 1. --- IMPORT NATIVE FIREBASE ABSOLUTE FIRST ---
let firebase: any = null;
let messaging: any = null;

if (Platform.OS !== 'web') {
  firebase = require('@react-native-firebase/app').default;
  messaging = require('@react-native-firebase/messaging').default;
}

// @ts-ignore
if (typeof global.setImmediate === 'undefined') { global.setImmediate = setTimeout; }

// Synchronous top-level initialization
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

// Register background handler for Firebase Messaging
if (Platform.OS !== 'web' && messaging) {
  messaging().setBackgroundMessageHandler(async (remoteMessage: any) => {
    console.log('Message handled in the background!', remoteMessage);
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
    // Check for app updates
    checkForUpdate();

    // Request notification permissions
    const requestUserPermission = async () => {
      if (Platform.OS === 'web' || !messaging) return;
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;
      if (enabled) {
        console.log('Authorization status:', authStatus);
      }
    };
    requestUserPermission();

    // Foreground message handler
    let unsubscribe = () => {};
    if (Platform.OS !== 'web' && messaging) {
      unsubscribe = messaging().onMessage(async (remoteMessage: any) => {
        Alert.alert(
          remoteMessage.notification?.title || 'New Notification',
          remoteMessage.notification?.body || JSON.stringify(remoteMessage.data)
        );
      });
    }

    return unsubscribe;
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
        <NavigationProvider>
          <ShippingProvider>
            <RootLayoutNav />
            <StatusBar style="dark" />
          </ShippingProvider>
        </NavigationProvider>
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
