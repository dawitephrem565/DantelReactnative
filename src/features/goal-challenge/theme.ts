import type { ColorSchemeName } from 'react-native';

import { Typography } from '@/constants/theme';

export const space = (units: number) => units * 4;

export const gcRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const gcType = {
  reward: {
    fontFamily: 'Inter_700Bold',
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.4,
  },
  hero: {
    fontFamily: 'Inter_700Bold',
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.3,
  },
  title: Typography.titleMd,
  label: Typography.labelSm,
  body: Typography.bodySm,
} as const;

export const gcLayout = {
  gutter: space(4),
  cardPadding: space(4),
  minTouch: 48,
  skeletonRadius: gcRadius.md,
} as const;

/** Reward-card navy from the approved mockup; deeper than the app's primary blue. */
export const gcChrome = {
  navy: '#12275C',
  navyRaised: '#1B3670',
  onNavy: '#FFFFFF',
  onNavyMuted: '#C3CFEA',
  divider: 'rgba(255,255,255,0.16)',
} as const;

type Scheme = ColorSchemeName;

const TILE_TINTS = [
  { light: 'rgba(21,94,239,0.10)', dark: 'rgba(147,180,255,0.18)', iconLight: '#155EEF', iconDark: '#93B4FF' },
  { light: 'rgba(14,159,154,0.10)', dark: 'rgba(94,234,212,0.18)', iconLight: '#0E9F9A', iconDark: '#5EEAD4' },
  { light: 'rgba(194,84,10,0.10)', dark: 'rgba(253,186,116,0.18)', iconLight: '#C2540A', iconDark: '#FDBA74' },
  { light: 'rgba(109,40,217,0.10)', dark: 'rgba(196,181,253,0.18)', iconLight: '#6D28D9', iconDark: '#C4B5FD' },
  { light: 'rgba(21,94,239,0.10)', dark: 'rgba(147,180,255,0.18)', iconLight: '#155EEF', iconDark: '#93B4FF' },
] as const;

export const TILE_ICONS = [
  'rocket-launch-outline',
  'star-four-points-outline',
  'fire',
  'diamond-stone',
  'trophy-outline',
] as const;

export function tileTint(index: number, scheme: Scheme) {
  const tint = TILE_TINTS[index % TILE_TINTS.length];
  const dark = scheme === 'dark';
  return { background: dark ? tint.dark : tint.light, icon: dark ? tint.iconDark : tint.iconLight };
}

export const gcMint = {
  lightBg: 'rgba(11,122,75,0.12)',
  darkBg: 'rgba(52,211,153,0.18)',
  lightText: '#0B7A4B',
  darkText: '#6EE7B7',
};

export const gcAmber = {
  lightBg: 'rgba(194,84,10,0.12)',
  darkBg: 'rgba(253,186,116,0.18)',
  lightText: '#B2540B',
  darkText: '#FDBA74',
};

export function softTint(token: { lightBg: string; darkBg: string; lightText: string; darkText: string }, scheme: Scheme) {
  const dark = scheme === 'dark';
  return { background: dark ? token.darkBg : token.lightBg, text: dark ? token.darkText : token.lightText };
}
