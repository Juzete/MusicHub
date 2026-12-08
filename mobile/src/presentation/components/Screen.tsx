import React from 'react';
import {
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {colors} from '../../app/theme/tokens';

/**
 * Корневая оболочка экрана. На Android применяется edge-to-edge, поэтому RN `SafeAreaView` не
 * учитывает статус-бар сам — добавляем высоту статус-бара вручную.
 */
const androidTopInset = Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0;

export function Screen({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView style={[styles.root, {paddingTop: androidTopInset}, style]}>
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.background},
});
