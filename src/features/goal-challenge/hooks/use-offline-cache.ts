import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { z } from 'zod';

const PREFIX = 'gc:cache:v1:';

interface CacheEntry {
  at: number;
  value: unknown;
}

export async function writeCache(key: string, value: unknown): Promise<void> {
  try {
    const entry: CacheEntry = { at: Date.now(), value };
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // Cache is best-effort; the network result is still rendered.
  }
}

export async function readCache<T>(key: string, schema: z.ZodType<T>): Promise<{ data: T; at: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry;
    const parsed = schema.safeParse(entry.value);
    if (!parsed.success) return null;
    return { data: parsed.data, at: entry.at };
  } catch {
    return null;
  }
}

export function useOfflineCache<T>(key: string, schema: z.ZodType<T>) {
  const [cached, setCached] = useState<{ data: T; at: number } | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    setHydrated(false);
    readCache(key, schema).then((entry) => {
      if (!active) return;
      setCached(entry);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [key]);

  return { cached, hydrated };
}
