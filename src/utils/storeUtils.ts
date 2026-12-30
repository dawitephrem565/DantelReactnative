import Constants from 'expo-constants';
import * as StoreReview from 'expo-store-review';
import { Alert, Linking, Platform } from 'react-native';

const LOOKUP_TIMEOUT_MS = 10_000;

function parseVersion(version: string | null | undefined): number[] | null {
  if (!version) return null;
  const parts = version.trim().split('.').map((part) => parseInt(part, 10));
  if (!parts.length || parts.some(Number.isNaN)) return null;
  return parts;
}

function isNewerVersion(remote: number[], local: number[]): boolean {
  const length = Math.max(remote.length, local.length);
  for (let i = 0; i < length; i += 1) {
    const r = remote[i] ?? 0;
    const l = local[i] ?? 0;
    if (r !== l) return r > l;
  }
  return false;
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getStoreVersion(): Promise<{ version: string; storeUrl: string } | null> {
  const config = Constants.expoConfig;

  if (Platform.OS === 'ios') {
    const bundleId = config?.ios?.bundleIdentifier;
    if (!bundleId) return null;
    const res = await fetchWithTimeout(
      `https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(bundleId)}&country=us`,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      resultCount?: number;
      results?: { version?: string; trackViewUrl?: string }[];
    };
    const result = json.results?.[0];
    if (!result?.version) return null;
    return { version: result.version, storeUrl: result.trackViewUrl ?? 'itms-apps://apps.apple.com' };
  }

  if (Platform.OS === 'android') {
    const packageName = config?.android?.package;
    if (!packageName) return null;
    const res = await fetchWithTimeout(
      `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageName)}&hl=en&gl=US`,
    );
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/\[\[\["(\d+(?:\.\d+)*)"\]\]\]/);
    if (!match) return null;
    return { version: match[1], storeUrl: `market://details?id=${packageName}` };
  }

  return null;
}

/**
 * Check if there is an update available on the Play Store or App Store.
 * Prompts the user to update if a newer version is found.
 */
export const checkForUpdate = async () => {
  try {
    const localVersion = parseVersion(Constants.expoConfig?.version);
    if (!localVersion) return;

    const store = await getStoreVersion();
    if (!store) return;

    const remoteVersion = parseVersion(store.version);
    if (!remoteVersion || !isNewerVersion(remoteVersion, localVersion)) return;

    Alert.alert(
      'Update Available',
      `A new version of the app is released. Please update to version ${store.version}.`,
      [
        { text: 'Later', style: 'cancel' },
        {
          text: 'Update Now',
          onPress: () => {
            Linking.openURL(store.storeUrl).catch((err) =>
              console.error('An error occurred trying to open the store URL:', err),
            );
          },
        },
      ],
      { cancelable: false },
    );
  } catch (error) {
    console.warn('Update check skipped:', error);
  }
};

/**
 * Prompt the user for an app review using Expo's Store Review API.
 */
export const triggerAppReview = async () => {
  try {
    if (await StoreReview.hasAction()) {
      await StoreReview.requestReview();
    } else {
      console.log('Store review action is not available on this device/platform.');
    }
  } catch (error) {
    console.error('Error triggering app review:', error);
  }
};
