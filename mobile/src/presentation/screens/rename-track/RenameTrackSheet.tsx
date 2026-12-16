import React, {useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';
import {colors, typography} from '../../../app/theme/tokens';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';
import {Hint} from '../../components/Hint';

/** Переименование одного трека: название общее для библиотеки, альбомов и плеера. */
export function RenameTrackSheet({
  title,
  onClose,
  onRename,
  heading = 'Переименовать трек',
  hint = 'Название общее для библиотеки, всех альбомов и плеера.',
  inputLabel = 'Название трека',
  placeholder = 'Как назвать трек',
}: {
  title: string;
  onClose: () => void;
  onRename: (title: string) => void;
  heading?: string;
  hint?: string;
  inputLabel?: string;
  placeholder?: string;
}) {
  const [value, setValue] = useState(title);
  const next = value.trim();
  const canSave = next.length > 0 && next !== title.trim();

  const submit = () => {
    if (!canSave) {
      return;
    }
    onRename(next);
  };

  return (
    <Sheet title={heading} onClose={onClose}>
      <Text style={styles.label}>Название</Text>
      <TextInput
        value={value}
        onChangeText={setValue}
        placeholder={placeholder}
        placeholderTextColor={colors.textPlaceholder}
        accessibilityLabel={inputLabel}
        style={styles.input}
        autoFocus
        selectTextOnFocus
      />
      <Hint>{hint}</Hint>
      <View style={styles.buttonRow}>
        <WideButton label="Отмена" onPress={onClose} />
        <WideButton label="Сохранить" variant="primary" onPress={submit} disabled={!canSave} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: {
    color: colors.textSecondary,
    fontSize: typography.tiny,
    textTransform: 'uppercase',
    marginTop: 14,
  },
  input: {
    backgroundColor: colors.surfaceRaised,
    color: colors.textPrimary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  buttonRow: {flexDirection: 'row', gap: 10, marginTop: 10},
});
