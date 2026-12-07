// =============================================
// HASS Design System - Color Tokens
// Based on Stitch Material 3 dark mode
// =============================================

export const Colors = {
  // Primary colors
  primary: '#000000',
  primaryContainer: '#131B2E',
  onPrimary: '#FFFFFF',
  onPrimaryContainer: '#7C839B',

  // Secondary (Brand red - HASS emergency)
  secondary: '#E21E49',
  secondaryContainer: '#BA0035',
  onSecondary: '#FFFFFF',
  onSecondaryContainer: '#FFFBFF',
  secondaryFixed: '#FFDADA',
  secondaryFixedDim: '#FFB3B6',

  // Tertiary (Safe state - green)
  tertiary: '#4EDEA3',
  tertiaryContainer: '#009668',
  onTertiary: '#FFFFFF',
  onTertiaryContainer: '#005236',

  // Error / SOS
  error: '#BA1A1A',
  errorContainer: '#FFDAD6',
  onError: '#FFFFFF',
  onErrorContainer: '#93000A',

  // Surfaces
  background: '#0A0A0A',
  surface: '#131316',
  surfaceContainer: '#1A1A1F',
  surfaceContainerHigh: '#22222A',
  surfaceContainerHighest: '#2A2A33',
  surfaceContainerLow: '#101015',
  surfaceContainerLowest: '#0A0A0A',
  surfaceBright: '#2A2A33',
  surfaceDim: '#131316',

  // On surface (text)
  onSurface: '#FFFFFF',
  onSurfaceVariant: '#9A9AA8',
  onBackground: '#FFFFFF',

  // Outline / borders
  outline: '#3F3F47',
  outlineVariant: '#22222A',

  // Status colors
  success: '#4EDEA3',
  warning: '#FFA726',
  info: '#4FC3F7',
  danger: '#E21E49',

  // Status backgrounds (tints)
  safe: 'rgba(78, 222, 163, 0.15)',
  warningBg: 'rgba(255, 167, 38, 0.15)',
  sos: 'rgba(226, 30, 73, 0.15)',

  // Inverse
  inversePrimary: '#BEC6E0',
  inverseSurface: '#FFFFFF',
  inverseOnSurface: '#1B1B1D',

  // Tints
  surfaceTint: '#565E74',

  // Opacity helpers
  overlay: 'rgba(0, 0, 0, 0.6)',
  ripple: 'rgba(255, 255, 255, 0.08)',
  divider: 'rgba(255, 255, 255, 0.06)',
} as const;

export type ColorKey = keyof typeof Colors;
