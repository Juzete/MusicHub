import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';

export function WideButton({
  label,
  onPress,
  variant = 'default',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'primary' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        variant === 'primary' && styles.primary,
        variant === 'danger' && styles.danger,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    backgroundColor: colors.control,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primary: {backgroundColor: colors.primary},
  danger: {backgroundColor: colors.danger, marginTop: 24},
  disabled: {opacity: 0.5},
  text: {color: colors.textPrimary, fontSize: typography.label},
});
