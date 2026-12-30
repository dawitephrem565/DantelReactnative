import { router, type Href } from 'expo-router';

/**
 * Navigate back to the previous screen when possible.
 * Falls back to the Find This For Me home when there is no back history,
 * so the user is never dumped on the app's main/initial screen.
 */
export function goBackOrFallback(fallback: Href = '/find-this-for-me') {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}