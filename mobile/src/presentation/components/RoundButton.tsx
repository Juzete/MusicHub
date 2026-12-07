import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';

export function RoundButton({
  label,
  onPress,
  variant = 'default',
}: {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'add';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.button, variant === 'add' && styles.add]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {backgroundColor: colors.primary},
  text: {color: colors.textPrimary, fontSize: typography.body, fontWeight: '600'},
});
