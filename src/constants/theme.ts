/**
 * Dantel Design Tokens
 *
 * Typography: Inter
 * Primary: Dantel Blue #155EEF
 * Secondary: Dantel Teal #0E9F9A
 * Accent / CTA: Warm Orange #FF8A34
 * Light: Background #F8FAFC / Surface #FFFFFF / Text #0F172A / Secondary text #64748B / Border #E2E8F0
 * Dark: Background #0B1220 / Surface #111827 / Text #F8FAFC / Secondary text #94A3B8 / Border #263244
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    surface: '#FFFFFF',
    surfaceDim: '#E2E8F0',
    surfaceBright: '#FFFFFF',
    surfaceContainerLowest: '#FFFFFF',
    surfaceContainerLow: '#F8FAFC',
    surfaceContainer: '#F1F5F9',
    surfaceContainerHigh: '#E2E8F0',
    surfaceContainerHighest: '#CBD5E1',
    onSurface: '#0F172A',
    onSurfaceVariant: '#64748B',
    inverseSurface: '#1E293B',
    inverseOnSurface: '#F8FAFC',
    outline: '#94A3B8',
    outlineVariant: '#E2E8F0',
    surfaceTint: '#155EEF',
    primary: '#155EEF',
    onPrimary: '#FFFFFF',
    primaryContainer: '#E0EAFF',
    onPrimaryContainer: '#123F8F',
    inversePrimary: '#AFC6FF',
    secondary: '#0E9F9A',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#CCFBF1',
    onSecondaryContainer: '#0F766E',
    tertiary: '#EA580C',
    onTertiary: '#FFFFFF',
    tertiaryContainer: '#FFEDD5',
    onTertiaryContainer: '#7C2D12',
    error: '#BA1A1A',
    onError: '#FFFFFF',
    errorContainer: '#FFDAD6',
    onErrorContainer: '#93000A',
    primaryFixed: '#E0EAFF',
    primaryFixedDim: '#AFC6FF',
    onPrimaryFixed: '#0F2A5C',
    onPrimaryFixedVariant: '#155EEF',
    secondaryFixed: '#CCFBF1',
    secondaryFixedDim: '#5EEAD4',
    onSecondaryFixed: '#042F2E',
    onSecondaryFixedVariant: '#0F766E',
    tertiaryFixed: '#FFEDD5',
    tertiaryFixedDim: '#FDBA74',
    onTertiaryFixed: '#431407',
    onTertiaryFixedVariant: '#9A3412',
    background: '#F8FAFC',
    onBackground: '#0F172A',
    surfaceVariant: '#F1F5F9',
    accent: '#FF8A34',
    onAccent: '#7C2D12',
    teal: '#0E9F9A',
  },
  dark: {
    surface: '#111827',
    surfaceDim: '#0B1220',
    surfaceBright: '#1E293B',
    surfaceContainerLowest: '#0B1220',
    surfaceContainerLow: '#131C2B',
    surfaceContainer: '#182231',
    surfaceContainerHigh: '#202B3D',
    surfaceContainerHighest: '#293548',
    onSurface: '#F8FAFC',
    onSurfaceVariant: '#94A3B8',
    inverseSurface: '#F8FAFC',
    inverseOnSurface: '#0B1220',
    outline: '#64748B',
    outlineVariant: '#263244',
    surfaceTint: '#AFC6FF',
    primary: '#155EEF',
    onPrimary: '#FFFFFF',
    primaryContainer: '#123F8F',
    onPrimaryContainer: '#D6E3FF',
    inversePrimary: '#155EEF',
    secondary: '#0E9F9A',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#0F766E',
    onSecondaryContainer: '#CCFBF1',
    tertiary: '#FDBA74',
    onTertiary: '#431407',
    tertiaryContainer: '#9A3412',
    onTertiaryContainer: '#FFEDD5',
    error: '#FFB4AB',
    onError: '#690005',
    errorContainer: '#93000A',
    onErrorContainer: '#FFDAD6',
    primaryFixed: '#E0EAFF',
    primaryFixedDim: '#AFC6FF',
    onPrimaryFixed: '#0F2A5C',
    onPrimaryFixedVariant: '#155EEF',
    secondaryFixed: '#CCFBF1',
    secondaryFixedDim: '#5EEAD4',
    onSecondaryFixed: '#042F2E',
    onSecondaryFixedVariant: '#0F766E',
    tertiaryFixed: '#FFEDD5',
    tertiaryFixedDim: '#FDBA74',
    onTertiaryFixed: '#431407',
    onTertiaryFixedVariant: '#9A3412',
    background: '#0B1220',
    onBackground: '#F8FAFC',
    surfaceVariant: '#263244',
    accent: '#FF8A34',
    onAccent: '#431407',
    teal: '#0E9F9A',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Typography = {
  headlineXl: {
    fontFamily: 'Inter_700Bold',
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: -0.02 * 36,
  },
  headlineLg: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.01 * 28,
  },
  headlineLgMobile: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 24,
    lineHeight: 32,
  },
  titleMd: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
    lineHeight: 24,
  },
  bodyMd: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    lineHeight: 24,
  },
  bodySm: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  labelLg: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.01 * 14,
  },
  labelSm: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    lineHeight: 16,
  },

  // Legacy aliases to prevent breaking immediately before refactor finishes
  display: {
    fontFamily: 'Inter_700Bold',
    fontSize: 36,
    lineHeight: 44,
  },
  headline: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 24,
    lineHeight: 32,
  },
  title: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
    lineHeight: 24,
  },
  body: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    lineHeight: 16,
  },
} as const;

export const Shapes = {
  sm: 4,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
  DEFAULT: 12,
} as const;

export const Spacing = {
  base: 4,
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48,
  gutter: 16,
  marginMobile: 20,
  marginDesktop: 64,
  // Legacy aliases
  half: 4,
  one: 8,
  two: 16,
  three: 24,
  four: 32,
  five: 48,
  six: 64,
  xxl: 64,
  xxxl: 96,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;