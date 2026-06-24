/**
 * Indigo Emerald Modernist Design Tokens
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    surface: '#f9f9fc',
    surfaceDim: '#dadadc',
    surfaceBright: '#f9f9fc',
    surfaceContainerLowest: '#ffffff',
    surfaceContainerLow: '#f3f3f6',
    surfaceContainer: '#eeeef0',
    surfaceContainerHigh: '#e8e8ea',
    surfaceContainerHighest: '#e2e2e5',
    onSurface: '#1a1c1e',
    onSurfaceVariant: '#41474f',
    inverseSurface: '#2f3133',
    inverseOnSurface: '#f0f0f3',
    outline: '#717880',
    outlineVariant: '#c0c7d0',
    surfaceTint: '#136396',
    primary: '#00446b',
    onPrimary: '#ffffff',
    primaryContainer: '#005c8f',
    onPrimaryContainer: '#a5d3ff',
    inversePrimary: '#95ccff',
    secondary: '#5b5f61',
    onSecondary: '#ffffff',
    secondaryContainer: '#dde0e2',
    onSecondaryContainer: '#5f6365',
    tertiary: '#870004',
    onTertiary: '#ffffff',
    tertiaryContainer: '#b30009',
    onTertiaryContainer: '#ffbeb5',
    error: '#ba1a1a',
    onError: '#ffffff',
    errorContainer: '#ffdad6',
    onErrorContainer: '#93000a',
    primaryFixed: '#cde5ff',
    primaryFixedDim: '#95ccff',
    onPrimaryFixed: '#001d32',
    onPrimaryFixedVariant: '#004a75',
    secondaryFixed: '#e0e3e5',
    secondaryFixedDim: '#c4c7c9',
    onSecondaryFixed: '#181c1e',
    onSecondaryFixedVariant: '#434749',
    tertiaryFixed: '#ffdad5',
    tertiaryFixedDim: '#ffb4aa',
    onTertiaryFixed: '#410001',
    onTertiaryFixedVariant: '#930005',
    background: '#f9f9fc',
    onBackground: '#1a1c1e',
    surfaceVariant: '#e2e2e5',
  },
  dark: {
    surface: '#11121d',
    surfaceDim: '#11121d',
    surfaceBright: '#373845',
    surfaceContainerLowest: '#0a0a14',
    surfaceContainerLow: '#151622',
    surfaceContainer: '#191b26',
    surfaceContainerHigh: '#242531',
    surfaceContainerHighest: '#2e303c',
    onSurface: '#e1e2ec',
    onSurfaceVariant: '#c7c4d8',
    inverseSurface: '#e1e2ec',
    inverseOnSurface: '#2a313d',
    outline: '#908d9e',
    outlineVariant: '#464555',
    surfaceTint: '#95ccff',
    primary: '#95ccff',
    onPrimary: '#003351',
    primaryContainer: '#004a75',
    onPrimaryContainer: '#cde5ff',
    inversePrimary: '#00629d',
    secondary: '#c4c7c9',
    onSecondary: '#2d3133',
    secondaryContainer: '#434749',
    onSecondaryContainer: '#e0e3e5',
    tertiary: '#ffb4aa',
    onTertiary: '#690005',
    tertiaryContainer: '#93000a',
    onTertiaryContainer: '#ffdad6',
    error: '#ffb4ab',
    onError: '#690005',
    errorContainer: '#93000a',
    onErrorContainer: '#ffdad6',
    primaryFixed: '#cde5ff',
    primaryFixedDim: '#95ccff',
    onPrimaryFixed: '#001d32',
    onPrimaryFixedVariant: '#004a75',
    secondaryFixed: '#e0e3e5',
    secondaryFixedDim: '#c4c7c9',
    onSecondaryFixed: '#181c1e',
    onSecondaryFixedVariant: '#434749',
    tertiaryFixed: '#ffdad5',
    tertiaryFixedDim: '#ffb4aa',
    onTertiaryFixed: '#410001',
    onTertiaryFixedVariant: '#930005',
    background: '#0a0a14',
    onBackground: '#e1e2ec',
    surfaceVariant: '#464555',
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
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: -0.02 * 36,
  },
  headlineLg: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.01 * 28,
  },
  headlineLgMobile: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 24,
    lineHeight: 32,
  },
  titleMd: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 18,
    lineHeight: 24,
  },
  bodyMd: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
  },
  bodySm: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  labelLg: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.01 * 14,
  },
  labelSm: {
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 12,
    lineHeight: 16,
  },

  // Legacy aliases to prevent breaking immediately before refactor finishes
  display: {
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 36,
    lineHeight: 44,
  },
  headline: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 24,
    lineHeight: 32,
  },
  title: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 18,
    lineHeight: 24,
  },
  body: {
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontFamily: 'PlusJakartaSans_500Medium',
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
  DEFAULT: 8,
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

