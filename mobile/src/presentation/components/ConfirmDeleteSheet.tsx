import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, radius, spacing, type} from '../../app/theme/tokens';
import {WideButton} from './WideButton';
import {absoluteFill} from '../../app/theme/layout';

/**
 * Подтверждение разрушительного действия внутри общего слоя, а не отдельное нативное окно.
 * Контекст остаётся виден за затемнением, а кнопки не меняют размер при разной длине подписи.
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
  secondaryLabel?: string;
  onSecondary?: () => void;
  onClose: () => void;
  onDelete: () => void;
  deleteLabel?: string;
}) {
  return (
    <View style={styles.layer}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Закрыть"
      />
      <View accessibilityViewIsModal style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
        <View style={styles.actions}>
          {secondaryLabel && onSecondary ? (
            <WideButton label={secondaryLabel} onPress={onSecondary} />
          ) : null}
          <WideButton label={deleteLabel} variant="danger" onPress={onDelete} />
          <WideButton label="Отмена" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...absoluteFill,
    zIndex: 60,
    elevation: 60,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.10)',
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: {...type.title, color: colors.textPrimary},
  hint: {...type.caption, color: colors.textSecondary},
  actions: {gap: spacing.sm, marginTop: spacing.xs},
});
