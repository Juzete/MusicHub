import React from 'react';
import {StyleSheet, Text} from 'react-native';
import {colors, type} from '../../app/theme/tokens';

export function Hint({children}: {children: React.ReactNode}) {
  return (
    <Text style={styles.hint} accessibilityRole="text">
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  hint: {...type.caption, color: colors.textMuted},
});
