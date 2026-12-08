import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Sheet} from './Sheet';
import {Hint} from './Hint';
import {WideButton} from './WideButton';

/**
 * Подтверждение удаления: либо «только из альбома» (трек остаётся в библиотеке), либо
 * «с устройства» (трек исчезает из библиотеки, всех альбомов и с диска).
 */
export function ConfirmDeleteSheet({
  title,
  hint,
  secondaryLabel,
  onSecondary,
  onClose,
  onDelete,
}: {
  title: string;
  hint: string;
  /** Дополнительный безопасный вариант, например «Удалить из альбома». */
  secondaryLabel?: string;
  onSecondary?: () => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose} closeLabel={null}>
      <Hint>{hint}</Hint>
      <View style={styles.actions}>
        {secondaryLabel && onSecondary ? (
          <WideButton label={secondaryLabel} onPress={onSecondary} />
        ) : null}
        <WideButton label="Удалить с устройства" variant="danger" onPress={onDelete} />
        <WideButton label="Отмена" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: {gap: 10, marginTop: 12},
});
