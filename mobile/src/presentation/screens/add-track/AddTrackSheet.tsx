import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {colors, radius, spacing, type} from '../../../app/theme/tokens';
import {useAppSelector, useAppServices} from '../../../app/providers';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';
import {Hint} from '../../components/Hint';
import {Icon} from '../../components/Icon';

/**
 * Добавление трека. Форма показывает один текущий способ; ход импорта живёт в уведомлении,
 * поэтому смена фаз не меняет высоту и положение полей.
 */
export function AddTrackSheet({
  onClose,
  onOpenCookies,
}: {
  onClose: () => void;
  onOpenCookies: () => void;
}) {
  const {importer, playback} = useAppServices();
  const busy = useAppSelector(state => state.busy);
  const cookies = useAppSelector(state => state.cookies);
  const tracks = useAppSelector(state => state.tracks);
  const queue = useAppSelector(state => state.queue);
  const [link, setLink] = useState('');
  const [title, setTitle] = useState('');

  const inAlbum = new Set(queue.map(track => track.path));
  const library = tracks.filter(track => !inAlbum.has(track.path)).slice(0, 12);

  const paste = async () => {
    const text = await importer.readClipboard();
    if (text) {
      setLink(text);
    }
  };

  const add = () => {
    const url = link.trim();
    if (url.length === 0) {
      return;
    }
    const requestedTitle = title.trim();
    setLink('');
    setTitle('');
    importer.resolveLink(url, requestedTitle || undefined);
  };

  return (
    <Sheet title="Добавить трек" onClose={onClose} height="large">
      <Text style={styles.section}>Ссылка</Text>
      <TextInput
        value={link}
        onChangeText={setLink}
        placeholder="https://..."
        placeholderTextColor={colors.textPlaceholder}
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        editable={!busy}
        accessibilityLabel="Ссылка"
      />
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Название (необязательно)"
        placeholderTextColor={colors.textPlaceholder}
        accessibilityLabel="Название трека"
        style={styles.input}
        editable={!busy}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <WideButton label="Вставить из буфера" onPress={paste} disabled={busy} />
        </View>
        <View style={styles.flex}>
          <WideButton
            label="Добавить"
            variant="primary"
            onPress={add}
            disabled={link.trim().length === 0 || busy}
          />
        </View>
      </View>
      <Hint>
        Ссылку можно скопировать в TikTok или YouTube. Приложение само заберёт видео и извлечёт
        звук; прогресс появится внизу.
      </Hint>

      {library.length > 0 ? (
        <>
          <Text style={styles.section}>Из библиотеки</Text>
          <View style={styles.library}>
            {library.map(track => (
              <Pressable
                key={track.path}
                accessibilityRole="button"
                accessibilityLabel={`Добавить ${track.title}`}
                onPress={() => playback.addLibraryTrackToAlbum(track.path)}
                style={({pressed}) => [styles.libraryRow, pressed && styles.pressed]}
              >
                <Text style={styles.libraryTitle} numberOfLines={1}>
                  {track.title}
                </Text>
                <Icon name="plus" size={18} color={colors.accent} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.section}>Файл</Text>
      <Hint>
        Поделись видео или аудиофайлом в Juzete MusicHub из галереи или другого приложения — после
        выбора альбома трек появится здесь.
      </Hint>

      <View style={styles.cookiesRow}>
        <View style={styles.flex}>
          <Text style={styles.section}>Cookies</Text>
          <Hint>
            {cookies.present
              ? `Подключены: ${cookies.cookies} строк${cookies.hasTiktok ? ', TikTok есть' : ''}`
              : 'Не подключены. Нужны сайтам, которые требуют вход.'}
          </Hint>
        </View>
        <View style={styles.cookieActions}>
          <WideButton
            label={cookies.present ? 'Обновить' : 'Получить'}
            variant="ghost"
            onPress={onOpenCookies}
          />
          {cookies.present ? (
            <WideButton label="Убрать" variant="ghost" onPress={() => importer.clearCookies()} />
          ) : null}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  section: {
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
  library: {gap: spacing.xs},
  libraryRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
  },
  libraryTitle: {...type.body, color: colors.textPrimary, flex: 1, marginRight: spacing.sm},
  pressed: {opacity: 0.7},
  cookiesRow: {flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm},
  cookieActions: {gap: spacing.xs},
});
