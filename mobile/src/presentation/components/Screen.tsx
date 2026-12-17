import React from 'react';
import {StatusBar, StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from '../../app/theme/tokens';

/**
 * Корневая оболочка экрана с учётом выреза и статус-бара. Работает и под edge-to-edge,
 * и внутри полноэкранного окна: отступы берутся из общего SafeAreaProvider.
 */
export function Screen({
  children,
  style,
  edges = 'top',
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  edges?: 'top' | 'none';
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, edges === 'top' && {paddingTop: insets.top}, style]}>
      <StatusBar barStyle="light-content" />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.background},
});
