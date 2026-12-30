import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

// Manual color-scheme override so an in-app switcher actually changes the theme
// app-wide (additive; defaults to 'system' = previous behavior).
export type ThemeMode = 'light' | 'dark' | 'system';

const KEY = '@dantel_theme_mode';
let mode: ThemeMode = 'system';
const listeners = new Set<() => void>();

function emit() { listeners.forEach((l) => l()); }

export function getMode(): ThemeMode { return mode; }

export function setMode(m: ThemeMode): void {
  if (mode === m) return;
  mode = m;
  AsyncStorage.setItem(KEY, m).catch(() => {});
  emit();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, getMode, getMode);
}

export async function loadMode(): Promise<ThemeMode> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'system') mode = v;
  } catch {
    // keep default
  }
  emit();
  return mode;
}
