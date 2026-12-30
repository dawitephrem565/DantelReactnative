import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';
import { useThemeMode } from '@/lib/themeMode';

function subscribe(cb: () => void) {
  const sub = Appearance.addChangeListener(cb);
  return () => sub.remove();
}
function getSystem(): 'light' | 'dark' {
  return (Appearance.getColorScheme() ?? 'light') as 'light' | 'dark';
}

/**
 * Resolved color scheme: manual in-app override when set, otherwise the system.
 * Drop-in replacement for react-native's useColorScheme.
 */
export function useColorScheme(): 'light' | 'dark' {
  const mode = useThemeMode();
  const system = useSyncExternalStore(subscribe, getSystem, getSystem);
  if (mode === 'system') return system;
  return mode;
}
