import React, {useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';
import {Hint} from '../../components/Hint';

export function AddTrackSheet({
  onClose,
  onOpenCookies,
}: {
  onClose: () => void;
  onOpenCookies: () => void;
}) {
  const {busy, cookies} = useAppState();
  const {importer} = useAppServices();
  const [link, setLink] = useState('');

  const paste = async () => {
    const text = await importer.readClipboard();
    if (text) {
      setLink(text);
    }
  };

  const add = async () => {
    const url = link.trim();
    if (url.length === 0) {
      return;
    }
    setLink('');
    onClose();
    await importer.resolveLink(url);
  };

  return (
    <Sheet title="Добавить трек" onClose={onClose}>
      <Text style={styles.label}>Ссылка</Text>
      <TextInput
        value={link}
        onChangeText={setLink}
        placeholder="https://..."
        placeholderTextColor={colors.textPlaceholder}
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <View style={styles.buttonRow}>
        <WideButton label="Вставить из буфера" onPress={paste} />
        <WideButton
          label="Добавить"
          variant="primary"
          onPress={add}
          disabled={link.trim().length === 0 || busy}
        />
      </View>
      <Hint>
        Ссылку можно скопировать в TikTok или YouTube. Для TikTok приложение откроет страницу и
        заберёт видео само — обычно это пара секунд.
      </Hint>

      <Text style={styles.label}>Файл</Text>
      <Hint>
        Поделись видео или аудиофайлом в Juzete MusicHub из галереи или другого приложения — трек
        появится здесь автоматически.
      </Hint>

      <Text style={styles.label}>Cookies</Text>
      <Hint>
        {cookies.present
          ? `Подключены: ${cookies.cookies} строк${cookies.hasTiktok ? ', TikTok есть' : ''}`
          : 'Не подключены. Нужны сайтам, которые требуют вход.'}
      </Hint>
      <View style={styles.buttonRow}>
        <WideButton label={cookies.present ? 'Обновить' : 'Получить'} onPress={onOpenCookies} />
        {cookies.present && <WideButton label="Убрать" onPress={() => importer.clearCookies()} />}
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
