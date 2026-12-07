// =============================================
// HASS - Button Component (APK Safe)
// =============================================

import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Colors, Typography, Spacing, Radius, TouchTarget } from '../theme';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'small' | 'medium' | 'large';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: string;
  style?: ViewStyle;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  fullWidth = false,
  icon,
  style,
}: ButtonProps) {
  const buttonStyle = getButtonStyle(variant, size, disabled, fullWidth);
  const textStyle = getTextStyle(variant, size, disabled);

  return (
    <TouchableOpacity
      style={[styles.button, buttonStyle, style]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.7}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'outline' || variant === 'ghost' ? Colors.primary : Colors.onPrimary}
          size="small"
        />
      ) : (
        <>
          {icon && <Text style={[styles.icon, textStyle]}>{icon}</Text>}
          <Text style={[styles.text, textStyle]}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

function getButtonStyle(
  variant: ButtonVariant,
  size: ButtonSize,
  disabled: boolean,
  fullWidth: boolean
): ViewStyle {
  const sizeStyle = getSizeStyle(size);
  const baseStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...sizeStyle,
  };

  if (fullWidth) {
    baseStyle.width = '100%';
  }

  switch (variant) {
    case 'primary':
      return {
        ...baseStyle,
        backgroundColor: disabled ? Colors.outline : Colors.secondary,
      };
    case 'secondary':
      return {
        ...baseStyle,
        backgroundColor: disabled ? Colors.outline : Colors.primaryContainer,
      };
    case 'outline':
      return {
        ...baseStyle,
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        borderColor: disabled ? Colors.outline : Colors.secondary,
      };
    case 'ghost':
      return {
        ...baseStyle,
        backgroundColor: 'transparent',
      };
    case 'danger':
      return {
        ...baseStyle,
        backgroundColor: disabled ? Colors.outline : Colors.error,
      };
    default:
      return baseStyle;
  }
}

function getTextStyle(
  variant: ButtonVariant,
  size: ButtonSize,
  disabled: boolean
): TextStyle {
  const color =
    disabled ? Colors.onSurfaceVariant :
    variant === 'outline' || variant === 'ghost' ? Colors.secondary :
    Colors.onPrimary;

  const fontSize = size === 'large' ? 16 : size === 'small' ? 12 : 14;

  return {
    color,
    fontSize,
    fontWeight: '700',
    letterSpacing: 0.5,
  };
}

function getSizeStyle(size: ButtonSize): ViewStyle {
  switch (size) {
    case 'small':
      return {
        paddingHorizontal: Spacing.base,
        paddingVertical: Spacing.sm,
        minHeight: TouchTarget.min,
        borderRadius: Radius.sm,
      };
    case 'large':
      return {
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.base,
        minHeight: TouchTarget.button + 8,
        borderRadius: Radius.md,
      };
    default:
      return {
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        minHeight: TouchTarget.button,
        borderRadius: Radius.md,
      };
  }
}

const styles = StyleSheet.create({
  button: {
    borderRadius: Radius.md,
  },
  text: {
    textAlign: 'center',
  },
  icon: {
    marginRight: Spacing.sm,
    fontSize: 18,
  },
});
