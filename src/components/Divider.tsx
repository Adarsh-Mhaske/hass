// =============================================
// HASS - Divider Component (APK Safe)
// =============================================

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Spacing } from '../theme';

interface DividerProps {
  vertical?: boolean;
  style?: ViewStyle;
}

export function Divider({ vertical = false, style }: DividerProps) {
  if (vertical) {
    return <View style={[styles.vertical, style]} />;
  }

  return <View style={[styles.horizontal, style]} />;
}

const styles = StyleSheet.create({
  horizontal: {
    height: 1,
    backgroundColor: Colors.divider,
    marginVertical: Spacing.base,
  },
  vertical: {
    width: 1,
    backgroundColor: Colors.divider,
    marginHorizontal: Spacing.base,
  },
});
