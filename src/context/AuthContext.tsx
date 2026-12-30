import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabaseClient';
import { registerPushToken, clearPushToken } from '@/lib/registerPushToken';

// ⚡ Only import native Firebase on native platforms
let auth: any = null;
let GoogleSignin: any = null;
let isSuccessResponse: any = null;
let AppleAuthentication: any = null;
let crashlytics: any = null;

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
    // Lazy require so the Firebase JS SDK is not evaluated on iOS/Android
    // (it conflicts with @react-native-firebase at launch).
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { initializeApp, getApps, getApp } = require('firebase/app');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { getAuth } = require('firebase/auth');
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    webAuth = getAuth(app);
  } catch (err) {
    console.error("Web Firebase initialization error:", err);
  }
} else {
  try { auth = require('@react-native-firebase/auth').default; } catch {}
  try { crashlytics = require('@react-native-firebase/crashlytics').default; } catch {}
  try {
    const googleSignin = require('@react-native-google-signin/google-signin');
    GoogleSignin = googleSignin.GoogleSignin;
    isSuccessResponse = googleSignin.isSuccessResponse;
  } catch {}
  try { AppleAuthentication = require('expo-apple-authentication'); } catch {}

  if (GoogleSignin) {
    try {
      GoogleSignin.configure({
        webClientId: '733904599357-aq8m8ahbik8co433nv9a3pe71fbu9s8f.apps.googleusercontent.com',
        iosClientId: '733904599357-7ga4s8vv0fr2kaqqvfand8v2h69otnr6.apps.googleusercontent.com',
      });
    } catch {}
  }
}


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
  signInWithTelegramSession: (accessToken: string, refreshToken: string, userData: any) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Best-effort bridge so Firebase-authenticated users also get a Supabase
 * session (needed for RLS-scoped RPCs). Never blocks or fails sign-in.
 */
async function bridgeSupabaseSession(provider: 'google' | 'apple', token: string) {
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session) return;
    const { error } = await supabase.auth.signInWithIdToken({ provider, token });
    if (error) console.warn('[Auth] Supabase bridge skipped:', error.message);
  } catch (error) {
    console.warn('[Auth] Supabase bridge failed:', error);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  // Ref to track current user inside onAuthStateChange closure (avoids stale-closure bug)
  const userRef = useRef<any | null>(null);
  useEffect(() => { userRef.current = user; }, [user]);
  const firebaseListenerRef = useRef<(() => void) | null>(null);

  // 🔄 Listen to native Firebase auth state updates (native only)
  useEffect(() => {
    let mounted = true;

    // First, check for an existing Supabase session (Telegram users)
    const restoreSupabaseSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (mounted && session?.user) {
          const u = {
            uid: session.user.id,
            id: session.user.id,
            email: session.user.email,
            ...session.user.user_metadata,
          };
          setUser(u);
          setIsSignedIn(true);
          setLoading(false);
          registerPushToken(session.user.id);
          return true;
        }
      } catch {}
      return false;
    };

    const restoreFirebase = () => {
      // Guard: if already subscribed, don't re-subscribe (prevents duplicate listeners)
      if (firebaseListenerRef.current) return firebaseListenerRef.current;

      if (Platform.OS === 'web') {
        if (!webAuth) {
          setLoading(false);
          return null;
        }
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { onAuthStateChanged } = require('firebase/auth');
        const unsubscribe = onAuthStateChanged(webAuth, (firebaseUser: any) => {
          setUser(firebaseUser);
          setIsSignedIn(!!firebaseUser);
          setLoading(false);
        });
        firebaseListenerRef.current = unsubscribe;
        return unsubscribe;
      } else {
        if (!auth) {
          setLoading(false);
          return null;
        }
        const unsubscribe = auth().onAuthStateChanged((firebaseUser: any) => {
          setUser(firebaseUser);
          setIsSignedIn(!!firebaseUser);
          setLoading(false);
          if (firebaseUser?.uid) {
            registerPushToken(firebaseUser.uid);
            if (crashlytics) {
              try { crashlytics().setUserId(firebaseUser.uid); } catch {}
            }
          }
        });
        firebaseListenerRef.current = unsubscribe;
        return unsubscribe;
      }
    };

    restoreSupabaseSession().then((hasSupaSession) => {
      if (mounted && !hasSupaSession) {
        restoreFirebase();
      }
    });

    // Listen for Supabase auth state changes (token refresh etc.)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const u = {
          uid: session.user.id,
          id: session.user.id,
          email: session.user.email,
          ...session.user.user_metadata,
        };
        setUser(u);
        setIsSignedIn(true);
        setLoading(false);
        registerPushToken(session.user.id);
      } else {
        // Use userRef to avoid stale closure; only fall back to Firebase if no user
        if (!userRef.current) {
          restoreFirebase();
        }
      }
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
      if (firebaseListenerRef.current) {
        try { firebaseListenerRef.current(); } catch {}
        firebaseListenerRef.current = null;
      }
    };
  }, []);

  // 1. Native & Web Email & Password Sign In
  const signIn = async (email?: string, password?: string) => {
    if (!email || !password) return;
    setLoading(true);
    try {
      if (Platform.OS === 'web') {
        if (!webAuth) throw new Error("Web Firebase Auth not initialized");
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { signInWithEmailAndPassword } = require('firebase/auth');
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

  // 2. Google Sign-In (native + web popup)
  const signInWithGoogle = async () => {
    if (Platform.OS === 'web') {
      if (!webAuth) { console.warn('Web Firebase Auth not initialized'); return; }
      setLoading(true);
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { GoogleAuthProvider, signInWithPopup } = require('firebase/auth');
        const result = await signInWithPopup(webAuth, new GoogleAuthProvider());
        const idToken = await result.user.getIdToken();
        await bridgeSupabaseSession('google', idToken);
      } catch (error: any) {
        if (error?.code !== 'auth/popup-closed-by-user' && error?.code !== 'auth/cancelled-popup-request') {
          console.error('Google web sign-in failed:', error);
        }
      } finally {
        setLoading(false);
      }
      return;
    }
    if (!auth || !GoogleSignin) {
      console.warn('Google sign-in is not available in this build.');
      return;
    }
    setLoading(true);
    try {
      const response = await GoogleSignin.signIn();
      if (isSuccessResponse(response) && response.data?.idToken) {
        const idToken = response.data.idToken;
        const googleCredential = auth.GoogleAuthProvider.credential(idToken);
        await auth().signInWithCredential(googleCredential);
        await bridgeSupabaseSession('google', idToken);
      } else {
        console.log('Google Sign-In cancelled or missing tokens.');
        setLoading(false);
      }
    } catch (error) {
      console.error('Google sign in failed:', error);
      setLoading(false);
    }
  };

  // 3. Apple Sign-In (native + web popup)
  const signInWithApple = async () => {
    if (Platform.OS === 'web') {
      if (!webAuth) { console.warn('Web Firebase Auth not initialized'); return; }
      setLoading(true);
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { AppleAuthProvider, signInWithPopup } = require('firebase/auth');
        const result = await signInWithPopup(webAuth, new AppleAuthProvider());
        const idToken = await result.user.getIdToken();
        await bridgeSupabaseSession('apple', idToken);
      } catch (error: any) {
        if (error?.code !== 'auth/popup-closed-by-user' && error?.code !== 'auth/cancelled-popup-request') {
          console.error('Apple web sign-in failed:', error);
        }
      } finally {
        setLoading(false);
      }
      return;
    }
    if (!auth || !AppleAuthentication) {
      console.warn('Apple sign-in is not available in this build.');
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
        await bridgeSupabaseSession('apple', credential.identityToken);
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

  // 4. Telegram Sign-In (called from WebView modal after Edge Function returns session)
  const signInWithTelegram = async () => {
    // Handled entirely in SignInScreen WebView modal
    // This is a no-op placeholder for the interface contract
  };

  // 5. Save Telegram session received from Edge Function
  const signInWithTelegramSession = useCallback(async (
    accessToken: string,
    refreshToken: string,
    userData: any,
  ) => {
    setLoading(true);
    try {
      await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      setUser({
        uid: userData.id,
        id: userData.id,
        email: userData.email,
        ...userData.user_metadata,
      });
      setIsSignedIn(true);
      registerPushToken(userData.id);
      if (crashlytics) {
        try { crashlytics().setUserId(userData.id); } catch {}
      }
    } catch (error) {
      console.error('Telegram session save failed:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = async () => {
    try {
      if (user?.uid || user?.id) {
        clearPushToken(user.uid || user.id).catch(() => {});
      }
      await supabase.auth.signOut();
      if (Platform.OS === 'web') {
        if (webAuth) {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const { signOut: firebaseSignOut } = require('firebase/auth');
          await firebaseSignOut(webAuth);
        }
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
        signInWithTelegramSession,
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