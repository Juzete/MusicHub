import React, {useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';
import {colors, radius, spacing, type} from '../../../app/theme/tokens';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';
import {Hint} from '../../components/Hint';

/**
 * Действия над альбомом. Переименование — шаг этой же шторки: после сохранения возвращаемся
 * к списку действий, не открывая второе окно поверх первого.
 */
export function AlbumActionsSheet({
  albumTitle,
  onClose,
  onRename,
  onChangeCover,
  onDelete,
}: {
  albumTitle: string;
  onClose: () => void;
  onRename: (title: string) => void | Promise<void>;
  onChangeCover: () => void;
  onDelete: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [value, setValue] = useState(albumTitle);
  const next = value.trim();
  const canSave = next.length > 0 && next !== albumTitle.trim();

  if (renaming) {
    return (
      <Sheet title="Переименовать альбом" onClose={onClose} height="large">
        <Text style={styles.label}>Название</Text>
        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder="Как назвать альбом"
          placeholderTextColor={colors.textPlaceholder}
          accessibilityLabel="Название альбома"
          style={styles.input}
          autoFocus
          selectTextOnFocus
        />
        <Hint>Название видно на плитке и в шапке альбома.</Hint>
        <View style={styles.row}>
          <View style={styles.flex}>
            <WideButton label="Назад" onPress={() => setRenaming(false)} />
          </View>
          <View style={styles.flex}>
            <WideButton
              label="Сохранить"
              variant="primary"
              disabled={!canSave}
              onPress={() => Promise.resolve(onRename(next)).then(onClose)}
            />
          </View>
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet title={albumTitle} onClose={onClose} height="compact">
      <WideButton label="Переименовать" onPress={() => setRenaming(true)} />
      <WideButton label="Изменить обложку" onPress={onChangeCover} />
      <WideButton label="Удалить альбом" variant="danger" onPress={onDelete} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: {
    ...type.micro,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  input: {
    ...type.body,
    minHeight: 48,
    backgroundColor: colors.surfaceRaised,
    color: colors.textPrimary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
  },
  row: {flexDirection: 'row', gap: spacing.sm},
  flex: {flex: 1},
});
