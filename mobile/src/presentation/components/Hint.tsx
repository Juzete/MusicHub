import React from 'react';
import {StyleSheet, Text} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';

export function Hint({children}: {children: React.ReactNode}) {
  return <Text style={styles.hint}>{children}</Text>;
}

const styles = StyleSheet.create({
  hint: {color: colors.textMuted, fontSize: typography.caption, lineHeight: 18},
});
