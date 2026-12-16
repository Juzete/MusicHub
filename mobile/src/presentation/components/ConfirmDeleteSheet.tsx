import React from 'react';
import {Modal, Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';

/**
 * Компактное модальное подтверждение по центру экрана: затемнение, карточка и явные варианты.
 *
 * Полноэкранный `Sheet` для разрушительного действия выглядит как отдельный экран; здесь диалог
 * лишь перекрывает текущий, поэтому контекст (альбом или список файлов) остаётся виден.
 */
export function ConfirmDeleteSheet({
  title,
  hint,
  secondaryLabel,
  onSecondary,
  onClose,
  onDelete,
  deleteLabel = 'Удалить с устройства',
}: {
  title: string;
  hint: string;
  /** Дополнительный безопасный вариант, например «Удалить из альбома». */
  secondaryLabel?: string;
  onSecondary?: () => void;
  onClose: () => void;
  onDelete: () => void;
  /** Подпись разрушительного действия; по умолчанию — удаление файлов с устройства. */
  deleteLabel?: string;
}) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Закрыть"
        />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.hint}>{hint}</Text>
          <View style={styles.actions}>
            {secondaryLabel && onSecondary ? (
              <DialogButton label={secondaryLabel} onPress={onSecondary} />
            ) : null}
            <DialogButton label={deleteLabel} tone="danger" onPress={onDelete} />
            <DialogButton label="Отмена" tone="ghost" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function DialogButton({
  label,
  onPress,
  tone = 'default',
}: {
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger' | 'ghost';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.button,
        tone === 'danger' && styles.dangerButton,
        tone === 'ghost' && styles.ghostButton,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          tone === 'danger' && styles.dangerText,
          tone === 'ghost' && styles.ghostText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.66)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    gap: 8,
  },
  title: {color: colors.textPrimary, fontSize: typography.heading, fontWeight: '700'},
  hint: {
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 18,
    marginBottom: 6,
  },
  actions: {gap: 8},
  button: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: colors.control,
  },
  dangerButton: {backgroundColor: colors.danger},
  ghostButton: {backgroundColor: 'transparent'},
  buttonText: {color: colors.textPrimary, fontSize: typography.label, fontWeight: '600'},
  dangerText: {color: colors.textPrimary},
  ghostText: {color: colors.textSecondary},
});
