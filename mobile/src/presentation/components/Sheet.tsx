import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';

/** On Android the modal draws edge-to-edge, so the status bar is inset manually. */
const androidTopInset = Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0;

/**
 * Общая оболочка модального экрана: заголовок, «Готово» и прокручиваемое содержимое.
 * `onClose` — кнопка «Готово»; `onRequestClose` — системная кнопка «назад».
 */
export function Sheet({
  title,
  onClose,
  onRequestClose,
  children,
  scroll = true,
  closeLabel = 'Готово',
}: {
  title: string;
  onClose: () => void;
  onRequestClose?: () => void;
  children: React.ReactNode;
  scroll?: boolean;
  /** Подпись кнопки в шапке; `null` — не показывать (например, в подтверждении удаления). */
  closeLabel?: string | null;
}) {
  return (
    <Modal visible animationType="slide" onRequestClose={onRequestClose ?? onClose}>
      <SafeAreaView style={[styles.root, {paddingTop: androidTopInset}]}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {closeLabel === null ? null : (
            <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}>
              <Text style={styles.close}>{closeLabel}</Text>
            </Pressable>
          )}
        </View>
        {scroll ? (
          <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
        ) : (
          children
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  title: {
    color: colors.textPrimary,
    fontSize: typography.heading,
    fontWeight: '600',
    flex: 1,
    marginRight: 12,
  },
  close: {color: colors.accent, fontSize: typography.body},
  content: {paddingHorizontal: 20, paddingBottom: 32, gap: 10},
});
