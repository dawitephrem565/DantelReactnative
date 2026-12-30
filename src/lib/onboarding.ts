import AsyncStorage from '@react-native-async-storage/async-storage';

// First-run onboarding gate. When false, the app shows the onboarding wizard once.
const KEY = '@dantel_onboarding_done_v2';
let cached: boolean | null = null;

export async function isOnboarded(): Promise<boolean> {
  if (cached !== null) return cached;
  try {
    const v = await AsyncStorage.getItem(KEY);
    cached = v === '1';
  } catch {
    cached = false;
  }
  return cached;
}

export async function setOnboarded(): Promise<void> {
  cached = true;
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
    // ignore
  }
}

// Allow re-testing the flow without a reinstall.
export async function resetOnboarding(): Promise<void> {
  cached = false;
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
