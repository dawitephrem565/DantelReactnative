import { Platform } from 'react-native';
import { supabase } from '@/lib/supabaseClient';

let messaging: any = null;
let auth: any = null;
let firestore: any = null;

if (Platform.OS !== 'web') {
  try {
    messaging = require('@react-native-firebase/messaging').default;
  } catch {}
  try {
    auth = require('@react-native-firebase/auth').default;
    firestore = require('@react-native-firebase/firestore').default;
  } catch {}
}

let lastRegisteredUid: string | null = null;
let refreshListenerInstalled = false;

async function saveTokenToFirestore(uid: string, token: string): Promise<void> {
  if (!firestore) return;
  try {
    await firestore().collection('Users').doc(uid).set(
      { fcm_token: token, fcm_token_updated: new Date().toISOString() },
      { merge: true },
    );
    console.log('[FCM] Token saved to Firestore for', uid);
  } catch (err) {
    console.warn('[FCM] Firestore save failed:', err);
  }
}

async function saveTokenToSupabase(uid: string, token: string): Promise<void> {
  try {
    await supabase
      .from('users')
      .upsert({ id: uid, fcm_token: token }, { onConflict: 'id' });
    console.log('[FCM] Token saved to Supabase for', uid);
  } catch (err) {
    console.warn('[FCM] Supabase save failed:', err);
  }
}

async function saveTokenToAll(uid: string, token: string): Promise<void> {
  await Promise.all([
    saveTokenToFirestore(uid, token),
    saveTokenToSupabase(uid, token),
  ]);
}

export async function registerPushToken(userId: string): Promise<void> {
  if (Platform.OS === 'web' || !messaging || !userId) return;

  try {
    const authStatus = await messaging().hasPermission();
    if (
      authStatus !== messaging.AuthorizationStatus.AUTHORIZED &&
      authStatus !== messaging.AuthorizationStatus.PROVISIONAL
    ) {
      await messaging().requestPermission();
    }

    const token = await messaging().getToken();
    if (!token) return;

    await saveTokenToAll(userId, token);
    lastRegisteredUid = userId;

    if (!refreshListenerInstalled) {
      refreshListenerInstalled = true;
      messaging().onTokenRefresh(async (newToken: string) => {
        const uid = auth?.()?.currentUser?.uid || lastRegisteredUid;
        if (uid && newToken) {
          console.log('[FCM] Token refreshed, saving for', uid);
          await saveTokenToAll(uid, newToken);
        }
      });
    }

    console.log('[FCM] Token registered for', userId);
  } catch (err) {
    console.warn('[FCM] Registration failed:', err);
  }
}

export async function clearPushToken(userId: string): Promise<void> {
  if (Platform.OS === 'web' || !userId) return;
  lastRegisteredUid = null;

  try {
    if (firestore) {
      await firestore().collection('Users').doc(userId).set(
        { fcm_token: null, fcm_token_updated: new Date().toISOString() },
        { merge: true },
      );
    }
    await supabase
      .from('users')
      .upsert({ id: userId, fcm_token: null }, { onConflict: 'id' });
    console.log('[FCM] Token cleared for', userId);
  } catch (err) {
    console.warn('[FCM] Clear token failed:', err);
  }
}
