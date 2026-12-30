import * as Linking from 'expo-linking';

type SystemPathEvent = { initial: boolean; path: string };

function isTreatPath(value: string | null | undefined): boolean {
  if (!value) return false;
  const v = value.toLowerCase();
  return (
    v.includes('dantel.org/treat') ||
    v.startsWith('/treat') ||
    v.startsWith('treat') ||
    v.includes('/treat-shop')
  );
}

function pathFromDantelUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.hostname === 'dantel.org') {
      return `${url.pathname || '/'}${url.search || ''}`;
    }
  } catch {}
  return null;
}

function isShopPath(value: string | null | undefined): boolean {
  if (!value) return false;
  const v = value.toLowerCase();
  return v.startsWith('/u/') || v.includes('dantel.org/u/');
}

export async function redirectSystemPath({ initial, path }: SystemPathEvent): Promise<string | null> {
  try {
    if (isTreatPath(path)) {
      return '/treat';
    }
    // A scanned shop QR must open in the phone browser, even when the OS
    // routes dantel.org links into this app (iOS universal links).
    if (isShopPath(path)) {
      const target = path.startsWith('http')
        ? path
        : `https://dantel.org${path.startsWith('/') ? path : `/${path}`}`;
      Linking.openURL(target).catch(() => {});
      return '/';
    }
    if (initial) {
      // Android may race the initial-URL lookup; read it without a timeout.
      const url = await Linking.getInitialURL();
      if (isTreatPath(url)) {
        return '/treat';
      }
      if (isShopPath(url)) {
        Linking.openURL(url!).catch(() => {});
        return '/';
      }
      const recovered = pathFromDantelUrl(url);
      if (recovered) {
        return recovered;
      }
    }
    // Warm start: path may be a full URL that expo-router won't match as a route.
    if (path && path.includes('dantel.org')) {
      const recovered = pathFromDantelUrl(path.startsWith('http') ? path : `https://${path}`);
      if (recovered && isTreatPath(recovered)) {
        return '/treat';
      }
    }
    return path;
  } catch {
    return path ?? null;
  }
}
