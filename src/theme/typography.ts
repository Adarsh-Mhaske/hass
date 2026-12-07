// =============================================
// HASS Design System - Typography Tokens
// =============================================

import { TextStyle } from 'react-native';

export const Typography = {
  // Display - for SOS, big numbers
  displaySOS: {
    fontSize: 48,
    lineHeight: 56,
    fontWeight: '800',
    letterSpacing: -0.5,
  } as TextStyle,

  displayLarge: {
    fontSize: 40,
    lineHeight: 48,
    fontWeight: '900',
    letterSpacing: -0.5,
  } as TextStyle,

  // Headlines
  headlineLarge: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.3,
  } as TextStyle,

  headlineMedium: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '700',
  } as TextStyle,

  headlineSmall: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '700',
  } as TextStyle,

  // Titles
  titleLarge: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '600',
  } as TextStyle,

  titleMedium: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '600',
  } as TextStyle,

  titleSmall: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
  } as TextStyle,

  // Body
  bodyLarge: {
    fontSize: 18,
    lineHeight: 28,
    fontWeight: '400',
  } as TextStyle,

  bodyMedium: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
  } as TextStyle,

  bodySmall: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  } as TextStyle,

  // Labels (uppercase tracking)
  labelCaps: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 1,
  } as TextStyle,

  labelLarge: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: 0.1,
  } as TextStyle,

  labelMedium: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  } as TextStyle,

  labelSmall: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
  } as TextStyle,

  // Mono - for coordinates
  mono: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    fontFamily: 'monospace',
  } as TextStyle,
} as const;
