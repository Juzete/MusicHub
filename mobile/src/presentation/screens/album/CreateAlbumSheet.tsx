import React, {useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';
import {colors, radius, spacing, type} from '../../../app/theme/tokens';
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
    <Sheet title="Новый альбом" onClose={onClose} height="large">
      <Text style={styles.label}>Название</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Например, «Ночная дорога»"
        placeholderTextColor={colors.textPlaceholder}
        style={styles.input}
        autoFocus
        accessibilityLabel="Название альбома"
      />
      <Text style={styles.label}>Настроение (необязательно)</Text>
      <TextInput
        value={mood}
        onChangeText={setMood}
        placeholder="бодро / грустно / фокус"
        placeholderTextColor={colors.textPlaceholder}
        style={styles.input}
        accessibilityLabel="Настроение"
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
  buttonRow: {flexDirection: 'row', marginTop: spacing.xs},
});
