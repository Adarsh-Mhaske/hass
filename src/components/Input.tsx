// =============================================
// HASS - Input Component (APK Safe)
// =============================================

import React, { useState } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  ViewStyle,
  TextInputProps,
  TouchableOpacity,
} from 'react-native';
import { Colors, Typography, Spacing, Radius } from '../theme';

interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: string;
  rightIcon?: string;
  onRightIconPress?: () => void;
  containerStyle?: ViewStyle;
}

export function Input({
  label,
  error,
  hint,
  leftIcon,
  rightIcon,
  onRightIconPress,
  containerStyle,
  ...textInputProps
}: InputProps) {
  const [isFocused, setIsFocused] = useState(false);

  const inputStyle = getInputStyle(isFocused, !!error);

  return (
    <View style={[styles.container, containerStyle]}>
      {label && <Text style={styles.label}>{label}</Text>}

      <View style={[styles.inputContainer, inputStyle]}>
        {leftIcon && <Text style={styles.icon}>{leftIcon}</Text>}

        <TextInput
          style={styles.input}
          placeholderTextColor={Colors.onSurfaceVariant}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...textInputProps}
        />

        {rightIcon && (
          <TouchableOpacity onPress={onRightIconPress} style={styles.iconTouchable}>
            <Text style={styles.icon}>{rightIcon}</Text>
          </TouchableOpacity>
        )}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      {hint && !error && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

function getInputStyle(isFocused: boolean, hasError: boolean): ViewStyle {
  let borderColor: string = Colors.outline;

  if (hasError) {
    borderColor = Colors.error;
  } else if (isFocused) {
    borderColor = Colors.secondary;
  }

  return {
    borderWidth: 1.5,
    borderColor,
    backgroundColor: Colors.surfaceContainer,
  };
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.base,
  },
  label: {
    ...Typography.labelMedium,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.base,
    minHeight: 56,
  },
  input: {
    flex: 1,
    ...Typography.bodyMedium,
    color: Colors.onSurface,
    paddingVertical: Spacing.md,
  },
  icon: {
    fontSize: 20,
    marginRight: Spacing.sm,
    color: Colors.onSurfaceVariant,
  },
  iconTouchable: {
    padding: Spacing.xs,
  },
  error: {
    ...Typography.bodySmall,
    color: Colors.error,
    marginTop: Spacing.xs,
  },
  hint: {
    ...Typography.bodySmall,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.xs,
  },
});
