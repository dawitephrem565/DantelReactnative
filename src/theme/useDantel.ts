import { useColorScheme } from '@/hooks/use-color-scheme';
import { colors, radius, spacing, typography, fontFamily, brand, type Scheme } from './dantel';

/**
 * Returns the Dantel design tokens for the active color scheme.
 * Pass `override` to force 'light' | 'dark' (the design ships both);
 * otherwise follows the system.
 */
export function useDantel(override?: Scheme | null) {
  const system = useColorScheme();
  const scheme: Scheme = override ?? (system === 'dark' ? 'dark' : 'light');
  return {
    scheme,
    c: colors[scheme],
    radius,
    spacing,
    typography,
    font: fontFamily,
    brand,
  };
}

export type DantelTheme = ReturnType<typeof useDantel>;
