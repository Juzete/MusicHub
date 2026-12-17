import React, {useEffect, useRef} from 'react';
import {
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, motion, radius, spacing, type} from '../../app/theme/tokens';
import {absoluteFill} from '../../app/theme/layout';
import {useReducedMotion} from '../hooks/useReducedMotion';

/**
 * Шторка внутри дерева приложения, а не отдельное нативное окно. Поэтому затемнение, анимация
 * и уведомления живут в одном слое, а фон остаётся смонтированным. Высота задаётся пресетом и
 * не зависит от содержимого: переключение вкладок и ошибки полей не меняют размер листа.
 */
export function Sheet({
  title,
  onClose,
  onRequestClose,
  children,
  scroll = true,
  height = 'large',
}: {
  title: string;
  onClose: () => void;
  onRequestClose?: () => void;
  children: React.ReactNode;
  scroll?: boolean;
  height?: 'compact' | 'large' | 'full';
}) {
  const {height: windowHeight} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) {
      slide.setValue(1);
      return;
    }
    Animated.spring(slide, {
      toValue: 1,
      useNativeDriver: true,
      stiffness: motion.spring.stiffness,
      damping: motion.spring.damping,
    }).start();
  }, [slide, reduced]);

  const close = onRequestClose ?? onClose;

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [close]);

  const sheetHeight =
    height === 'full'
      ? windowHeight
      : height === 'large'
      ? Math.round(windowHeight * 0.9)
      : Math.round(windowHeight * 0.62);

  const translateY = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [Math.min(sheetHeight, 520), 0],
  });
  const frame = {
    height: sheetHeight,
    paddingTop: height === 'full' ? insets.top : 0,
    paddingBottom: Math.max(insets.bottom, spacing.lg),
  };

  return (
    <View style={styles.layer} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Закрыть"
        onPress={close}
        style={styles.backdrop}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none"
        style={styles.keyboard}
      >
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            height === 'full' && styles.full,
            frame,
            {opacity: slide, transform: [{translateY}]},
          ]}
        >
          {height !== 'full' ? <View style={styles.handle} /> : null}
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Готово"
              onPress={onClose}
              hitSlop={8}
              style={styles.close}
            >
              <Text style={styles.closeLabel}>Готово</Text>
            </Pressable>
          </View>
          {scroll ? (
            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={styles.flex}>{children}</View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...absoluteFill,
    zIndex: 50,
    elevation: 50,
    justifyContent: 'flex-end',
  },
  backdrop: {...absoluteFill, backgroundColor: colors.scrim},
  keyboard: {justifyContent: 'flex-end', flex: 1},
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.10)',
    overflow: 'hidden',
  },
  full: {borderTopLeftRadius: 0, borderTopRightRadius: 0, borderTopWidth: 0},
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.20)',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
  },
  title: {...type.heading, color: colors.textPrimary, flex: 1, marginRight: spacing.md},
  close: {paddingVertical: spacing.sm, paddingHorizontal: spacing.xs},
  closeLabel: {...type.labelStrong, color: colors.accent},
  content: {paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.lg},
  flex: {flex: 1},
});
