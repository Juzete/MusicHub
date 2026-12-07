import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{selected: active}}
      onPress={onPress}
      style={[styles.chip, active && styles.active]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: colors.control,
  },
  active: {backgroundColor: colors.primary},
  text: {color: colors.textPrimary, fontSize: typography.label},
});
