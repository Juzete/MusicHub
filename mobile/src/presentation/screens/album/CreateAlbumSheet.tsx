import React, {useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';
import {colors, typography} from '../../../app/theme/tokens';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';

/** Создание альбома: название обязательно, тег настроения — нет (SCOPE S2). */
export function CreateAlbumSheet({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (title: string, moodTag?: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [mood, setMood] = useState('');

  const submit = () => {
    const value = title.trim();
    if (value.length === 0) {
      return;
    }
    onCreate(value, mood.trim() || undefined);
  };

  return (
    <Sheet title="Новый альбом" onClose={onClose}>
      <Text style={styles.label}>Название</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Например, «Ночная дорога»"
        placeholderTextColor={colors.textPlaceholder}
        style={styles.input}
        autoFocus
      />
      <Text style={styles.label}>Настроение (необязательно)</Text>
      <TextInput
        value={mood}
        onChangeText={setMood}
        placeholder="бодро / грустно / фокус"
        placeholderTextColor={colors.textPlaceholder}
        style={styles.input}
      />
      <View style={styles.buttonRow}>
        <WideButton
          label="Создать"
          variant="primary"
          onPress={submit}
          disabled={title.trim().length === 0}
        />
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
  buttonRow: {flexDirection: 'row', marginTop: 10},
});
