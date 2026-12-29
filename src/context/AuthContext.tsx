import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut as firebaseSignOut } from 'firebase/auth';

// ⚡ Only import native Firebase on native platforms
let auth: any = null;
let GoogleSignin: any = null;
let isSuccessResponse: any = null;
let AppleAuthentication: any = null;

const firebaseConfig = {
  apiKey: "AIzaSyAB1_Zxg6-9CffKS4rE31wYHZqXmteXwNg",
  appId: "1:733904599357:web:d4f01165371a1651f7ed54",
  projectId: "adey-dc43b",
  databaseURL: "https://adey-dc43b.firebaseio.com",
  authDomain: "adey-dc43b.firebaseapp.com",
  storageBucket: "adey-dc43b.appspot.com",
  messagingSenderId: "733904599357",
};

let webAuth: any = null;

if (Platform.OS === 'web') {
  try {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    webAuth = getAuth(app);
  } catch (err) {
    console.error("Web Firebase initialization error:", err);
  }
} else {
  auth = require('@react-native-firebase/auth').default;
  const googleSignin = require('@react-native-google-signin/google-signin');
  GoogleSignin = googleSignin.GoogleSignin;
  isSuccessResponse = googleSignin.isSuccessResponse;
  AppleAuthentication = require('expo-apple-authentication');

  // Initialize Google Sign-In
  GoogleSignin.configure({
    webClientId: '733904599357-aq8m8ahbik8co433nv9a3pe71fbu9s8f.apps.googleusercontent.com', // Replace with your actual Web Client ID
    iosClientId: '733904599357-7ga4s8vv0fr2kaqqvfand8v2h69otnr6.apps.googleusercontent.com', // Replace with your actual iOS Client ID
  });
}

WebBrowser.maybeCompleteAuthSession();

// Use 'any' for user type to avoid importing native-only FirebaseAuthTypes on web
interface AuthContextType {
  user: any | null;
  isSignedIn: boolean;
  loading: boolean;
  signIn: (email?: string, password?: string) => Promise<void>;
  signOut: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signInWithTelegram: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  // 🔄 Listen to native Firebase auth state updates (native only)
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (!webAuth) {
        setLoading(false);
        return;
      }
      const unsubscribe = onAuthStateChanged(webAuth, (firebaseUser) => {
        setUser(firebaseUser);
        setIsSignedIn(!!firebaseUser);
        setLoading(false);
      });
      return unsubscribe;
    } else {
      if (!auth) {
        setLoading(false);
        return;
      }
      const unsubscribe = auth().onAuthStateChanged((firebaseUser: any) => {
        setUser(firebaseUser);
        setIsSignedIn(!!firebaseUser);
        setLoading(false);
      });
      return unsubscribe;
    }
  }, []);

  // 1. Native & Web Email & Password Sign In
  const signIn = async (email?: string, password?: string) => {
    if (!email || !password) return;
    setLoading(true);
    try {
      if (Platform.OS === 'web') {
        if (!webAuth) throw new Error("Web Firebase Auth not initialized");
        await signInWithEmailAndPassword(webAuth, email, password);
      } else {
        if (!auth) throw new Error("Native Firebase Auth not initialized");
        await auth().signInWithEmailAndPassword(email, password);
      }
    } catch (error: any) {
      console.error('Login failed:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // 2. Native Google Sign-In
  const signInWithGoogle = async () => {
    if (Platform.OS === 'web' || !auth || !GoogleSignin) {
      console.warn('Google sign-in is not supported on web in this build.');
      return;
    }
    setLoading(true);
    try {
      const response = await GoogleSignin.signIn();
      if (isSuccessResponse(response) && response.data?.idToken) {
        const idToken = response.data.idToken;
        const googleCredential = auth.GoogleAuthProvider.credential(idToken);
        await auth().signInWithCredential(googleCredential);
      } else {
        console.log('Google Sign-In cancelled or missing tokens.');
        setLoading(false);
      }
    } catch (error) {
      console.error('Google sign in failed:', error);
      setLoading(false);
    }
  };

  // 3. Native Apple Sign-In
  const signInWithApple = async () => {
    if (Platform.OS === 'web' || !auth || !AppleAuthentication) {
      console.warn('Apple sign-in is not supported on web in this build.');
      return;
    }
    setLoading(true);
    try {
      const isAvailable = await AppleAuthentication.isAvailableAsync();
      if (!isAvailable) {
        alert('Apple Sign-In is not available on this device.');
        setLoading(false);
        return;
      }

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (credential.identityToken) {
        const appleCredential = auth.AppleAuthProvider.credential(credential.identityToken);
        await auth().signInWithCredential(appleCredential);
      }
    } catch (error: any) {
      if (error.code !== 'ERR_REQUEST_CANCELED') {
        console.error('Apple Sign-In failed:', error);
      } else {
        console.log('Apple Sign-In cancelled.');
      }
    } finally {
      setLoading(false);
    }
  };

  // 4. Telegram Sign-In Redirection Gateway
  const signInWithTelegram = async () => {
    setLoading(true);
    try {
      console.log('Redirecting to Telegram...');
      const telegramAuthUrl = 'https://t.me/dantel_offical_bot?start=login';
      const supported = await Linking.canOpenURL(telegramAuthUrl);
      if (supported) {
        await Linking.openURL(telegramAuthUrl);
      } else {
        await WebBrowser.openBrowserAsync(telegramAuthUrl);
      }
      setIsSignedIn(true);
    } catch (error) {
      console.error('Telegram sign in failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      if (Platform.OS === 'web') {
        if (webAuth) await firebaseSignOut(webAuth);
      } else {
        if (auth) await auth().signOut();
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      setIsSignedIn(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isSignedIn,
        loading,
        signIn,
        signOut,
        signInWithGoogle,
        signInWithApple,
        signInWithTelegram,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}