import AsyncStorage from '@react-native-async-storage/async-storage';

// Lightweight, additive "role lens" tracker so role-aware screens (e.g. Find it)
// can render differently per actor. Persisted; defaults to 'shop'.
export type Lens = 'earn' | 'shop' | 'sell';

const KEY = '@dantel_lens';
let cache: Lens = 'shop';
const listeners = new Set<(lens: Lens) => void>();

export function setLens(lens: Lens): void {
  if (cache === lens) return;
  cache = lens;
  AsyncStorage.setItem(KEY, lens).catch(() => {});
  listeners.forEach((cb) => cb(lens));
}

export function getLens(): Lens {
  return cache;
}

export function subscribeLens(cb: (lens: Lens) => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

// Read persisted value once (hydrates the cache), safe to call repeatedly.
export async function loadLens(): Promise<Lens> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v === 'earn' || v === 'shop' || v === 'sell') {
      if (v !== cache) {
        cache = v;
        listeners.forEach((cb) => cb(v));
      }
    }
  } catch {
    // keep cache
  }
  return cache;
}
