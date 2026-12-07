import React from 'react';
import {SafeAreaView, StyleSheet, type StyleProp, type ViewStyle} from 'react-native';
import {colors} from '../../app/theme/tokens';

export function Screen({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <SafeAreaView style={[styles.root, style]}>{children}</SafeAreaView>;
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.background},
});
