import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors} from '../../app/theme/tokens';

export function Stepper({
  label,
  value,
  onMinus,
  onPlus,
}: {
  label: string;
  value: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: минус`}
        style={styles.button}
        onPress={onMinus}
      >
        <Text style={styles.symbol}>−</Text>
      </Pressable>
      <Text style={styles.value}>{value}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: плюс`}
        style={styles.button}
        onPress={onPlus}
      >
        <Text style={styles.symbol}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  label: {color: colors.textSecondary, width: 90},
  button: {
    backgroundColor: colors.control,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  symbol: {color: colors.textPrimary, fontSize: 18},
  value: {color: colors.textPrimary, width: 110, textAlign: 'center'},
});
