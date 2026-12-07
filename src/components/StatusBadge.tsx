// =============================================
// HASS - Status Badge Component (APK Safe)
// =============================================

import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Typography, Spacing, Radius } from '../theme';

type StatusType = 'safe' | 'warning' | 'sos' | 'info' | 'offline';

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  showDot?: boolean;
  size?: 'small' | 'medium' | 'large';
  style?: ViewStyle;
}

export function StatusBadge({
  status,
  label,
  showDot = true,
  size = 'medium',
  style,
}: StatusBadgeProps) {
  const { backgroundColor, textColor, dotColor, defaultLabel } = getStatusColors(status);
  const { paddingH, paddingV, fontSize, dotSize } = getSizeStyles(size);

  return (
    <View style={[styles.container, { backgroundColor }, style]}>
      {showDot && (
        <View style={[styles.dot, { backgroundColor: dotColor, width: dotSize, height: dotSize }]} />
      )}
      <Text style={[styles.text, { color: textColor, fontSize }]}>
        {label || defaultLabel}
      </Text>
    </View>
  );
}

function getStatusColors(status: StatusType) {
  switch (status) {
    case 'safe':
      return {
        backgroundColor: Colors.safe,
        textColor: Colors.success,
        dotColor: Colors.success,
        defaultLabel: 'SAFE',
      };
    case 'warning':
      return {
        backgroundColor: Colors.warningBg,
        textColor: Colors.warning,
        dotColor: Colors.warning,
        defaultLabel: 'WARNING',
      };
    case 'sos':
      return {
        backgroundColor: Colors.sos,
        textColor: Colors.danger,
        dotColor: Colors.danger,
        defaultLabel: 'SOS ACTIVE',
      };
    case 'info':
      return {
        backgroundColor: 'rgba(79, 195, 247, 0.15)',
        textColor: Colors.info,
        dotColor: Colors.info,
        defaultLabel: 'INFO',
      };
    case 'offline':
      return {
        backgroundColor: 'rgba(154, 154, 168, 0.15)',
        textColor: Colors.onSurfaceVariant,
        dotColor: Colors.onSurfaceVariant,
        defaultLabel: 'OFFLINE',
      };
    default:
      return {
        backgroundColor: Colors.surfaceContainer,
        textColor: Colors.onSurfaceVariant,
        dotColor: Colors.onSurfaceVariant,
        defaultLabel: '',
      };
  }
}

function getSizeStyles(size: string) {
  switch (size) {
    case 'small':
      return {
        paddingH: Spacing.sm,
        paddingV: Spacing.xs,
        fontSize: 10,
        dotSize: 6,
      };
    case 'large':
      return {
        paddingH: Spacing.lg,
        paddingV: Spacing.md,
        fontSize: 14,
        dotSize: 10,
      };
    default:
      return {
        paddingH: Spacing.md,
        paddingV: Spacing.sm,
        fontSize: 12,
        dotSize: 8,
      };
  }
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  dot: {
    borderRadius: 4,
    marginRight: Spacing.sm,
  },
  text: {
    ...Typography.labelCaps,
  },
});
