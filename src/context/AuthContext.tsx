import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

// ⚡ Only import native Firebase on native platforms
let auth: any = null;
let GoogleSignin: any = null;
let isSuccessResponse: any = null;

if (Platform.OS !== 'web') {
  auth = require('@react-native-firebase/auth').default;
  const googleSignin = require('@react-native-google-signin/google-signin');
  GoogleSignin = googleSignin.GoogleSignin;
  isSuccessResponse = googleSignin.isSuccessResponse;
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
    if (Platform.OS === 'web' || !auth) {
      // On web: no Firebase auth, treat as not signed in
      setLoading(false);
      return;
    }

    const unsubscribe = auth().onAuthStateChanged((firebaseUser: any) => {
      setUser(firebaseUser);
      setIsSignedIn(!!firebaseUser);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // 1. Native Email & Password Sign In
  const signIn = async (email?: string, password?: string) => {
    if (!email || !password) return;
    if (Platform.OS === 'web' || !auth) {
      console.warn('Email sign-in is not supported on web in this build.');
      return;
    }
    setLoading(true);
    try {
      await auth().signInWithEmailAndPassword(email, password);
    } catch (error: any) {
      console.error('Native login failed:', error);
      setLoading(false);
      throw error;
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

  // 3. Apple Sign-In Gateway Placeholder
  const signInWithApple = async () => {
    setLoading(true);
    try {
      console.log('Initiating Apple OAuth...');
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setIsSignedIn(true);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // 4. Telegram Sign-In Redirection Gateway
  const signInWithTelegram = async () => {
    setLoading(true);
    try {
      console.log('Redirecting to Telegram...');
      const telegramAuthUrl = 'https://t.me/your_auth_bot?start=login';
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
    if (Platform.OS === 'web' || !auth) {
      setUser(null);
      setIsSignedIn(false);
      return;
    }
    try {
      await auth().signOut();
    } catch (error) {
      console.error('Logout error:', error);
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