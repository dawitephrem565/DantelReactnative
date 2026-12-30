/**
 * Dantel design system — React Native tokens, transcribed 1:1 from
 * dantel_design_system.md / the Stitch export (Tailwind config).
 * Light + dark. Additive: nothing imports this yet; wire it in when the
 * navigation + screens are migrated.
 */

export type Scheme = 'light' | 'dark';

export const colors = {
  telegram: '#229ED9',
  onTelegram: '#2E2E2E',

  light: {
    primary: '#0843A2',
    onPrimary: '#FFFFFF',
    primaryContainer: '#EAF2FF',
    onPrimaryContainer: '#14233B',
    action: '#FF8A3D',
    onAction: '#14233B',
    secondary: '#137A55',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#E3F4EC',
    onSecondaryContainer: '#137A55',
    tertiary: '#8A5A00',
    onTertiary: '#FFFFFF',
    tertiaryContainer: '#FFF4D6',
    onTertiaryContainer: '#8A5A00',
    error: '#C81E46',
    onError: '#FFFFFF',
    errorContainer: '#FCE8ED',
    onErrorContainer: '#8A1230',
    background: '#F7F9FC',
    onBackground: '#14233B',
    surface: '#F7F9FC',
    surfaceDim: '#E1E3E5',
    surfaceBright: '#FFFFFF',
    surfaceContainerLowest: '#FFFFFF',
    surfaceContainerLow: '#F7F9FC',
    surfaceContainer: '#EAF2FF',
    surfaceContainerHigh: '#E1E3E5',
    surfaceContainerHighest: '#D4D6D9',
    onSurface: '#14233B',
    surfaceVariant: '#EAF2FF',
    onSurfaceVariant: '#5A6577',
    outline: '#64696F',
    outlineVariant: '#E1E3E5',
    inverseSurface: '#14233B',
    inverseOnSurface: '#FFFFFF',
    inversePrimary: '#5CE0B8',
  },

  dark: {
    primary: '#F1F2F3',
    onPrimary: '#1F2124',
    primaryContainer: '#2A2B2E',
    onPrimaryContainer: '#F1F2F3',
    action: '#FF8A3D',
    onAction: '#14233B',
    secondary: '#5CE0B8',
    onSecondary: '#003828',
    secondaryContainer: '#064831',
    onSecondaryContainer: '#E3F3EC',
    tertiary: '#FDBA74',
    onTertiary: '#431407',
    tertiaryContainer: '#7C2D12',
    onTertiaryContainer: '#FFEDD5',
    error: '#FFB4AB',
    onError: '#690005',
    errorContainer: '#93000A',
    onErrorContainer: '#FFDAD6',
    background: '#141517',
    onBackground: '#F1F2F3',
    surface: '#141517',
    surfaceDim: '#141517',
    surfaceBright: '#2A2B2E',
    surfaceContainerLowest: '#1F2124',
    surfaceContainerLow: '#1A1B1E',
    surfaceContainer: '#24262A',
    surfaceContainerHigh: '#2E3035',
    surfaceContainerHighest: '#3A3C42',
    onSurface: '#F1F2F3',
    surfaceVariant: '#24262A',
    onSurfaceVariant: '#A8ADB4',
    outline: '#8E939A',
    outlineVariant: '#2E3035',
    inverseSurface: '#F1F2F3',
    inverseOnSurface: '#1F2124',
    inversePrimary: '#0C6B4A',
  },
} as const;

// In dark, brand/nav stays readable but the blue is near-white per the spec;
// the logo/brand mark keeps its royal blue identity.
export const brand = { logoBlue: '#0843A2' } as const;

export const radius = { sm: 6, DEFAULT: 8, md: 8, lg: 12, xl: 16, full: 9999 } as const;

export const spacing = {
  gutterXs: 4,
  gutterSm: 8,
  gutterMd: 12,
  gutterLg: 16,
  gutterXl: 24,
  section: 28,
  pageMargin: 16,
} as const;

// DM Sans is installed from assets/fonts (wired in app/_layout.tsx).
// Noto Sans Ethiopic is used by the system for Amharic where available.
export const fontFamily = {
  display: 'DMSans_700Bold',
  headline: 'DMSans_700Bold',
  title: 'DMSans_600SemiBold',
  body: 'DMSans_400Regular',
  label: 'DMSans_600SemiBold',
  mono: 'DMSans_600SemiBold',
} as const;

export const typography = {
  displayLg: { fontSize: 32, lineHeight: 38, letterSpacing: -0.5, fontWeight: '700' },
  displayLgMobile: { fontSize: 28, lineHeight: 34, letterSpacing: -0.4, fontWeight: '700' },
  headlineLg: { fontSize: 20, lineHeight: 26, letterSpacing: -0.3, fontWeight: '700' },
  headlineMd: { fontSize: 17, lineHeight: 22, letterSpacing: -0.2, fontWeight: '700' },
  titleMd: { fontSize: 15, lineHeight: 20, letterSpacing: -0.1, fontWeight: '600' },
  bodyLg: { fontSize: 14, lineHeight: 20, letterSpacing: 0, fontWeight: '400' },
  bodyMd: { fontSize: 13, lineHeight: 18, letterSpacing: 0, fontWeight: '400' },
  bodySm: { fontSize: 12, lineHeight: 16, letterSpacing: 0, fontWeight: '400' },
  labelLg: { fontSize: 13.5, lineHeight: 18, letterSpacing: 0, fontWeight: '600' },
  labelMd: { fontSize: 12, lineHeight: 16, letterSpacing: 0, fontWeight: '600' },
  labelSm: { fontSize: 11, lineHeight: 14, letterSpacing: 0.1, fontWeight: '500' },
  monoMd: { fontSize: 13, lineHeight: 18, letterSpacing: 0, fontWeight: '600' },
  monoSm: { fontSize: 11, lineHeight: 14, letterSpacing: 0, fontWeight: '500' },
} as const;

export const motion = {
  stateChange: 100,
  surfaceEnter: 200,
  surfaceExit: 150,
} as const;

export function theme(scheme: Scheme) {
  return colors[scheme];
}
