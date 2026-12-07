// =============================================
// HASS - Card Component (APK Safe)
// =============================================

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Spacing, Radius } from '../theme';

interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'elevated' | 'outlined' | 'filled';
  padding?: 'none' | 'small' | 'medium' | 'large';
  style?: ViewStyle;
}

export function Card({
  children,
  variant = 'default',
  padding = 'medium',
  style,
}: CardProps) {
  return (
    <View style={[styles.base, getVariantStyle(variant), getPaddingStyle(padding), style]}>
      {children}
    </View>
  );
}

function getVariantStyle(variant: string): ViewStyle {
  switch (variant) {
    case 'elevated':
      return {
        backgroundColor: Colors.surfaceContainer,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 4,
      };
    case 'outlined':
      return {
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: Colors.outline,
      };
    case 'filled':
      return {
        backgroundColor: Colors.surfaceContainerHigh,
      };
    default:
      return {
        backgroundColor: Colors.surfaceContainer,
      };
  }
}

function getPaddingStyle(padding: string): ViewStyle {
  switch (padding) {
    case 'none':
      return { padding: 0 };
    case 'small':
      return { padding: Spacing.sm };
    case 'large':
      return { padding: Spacing.lg };
    default:
      return { padding: Spacing.base };
  }
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
});
