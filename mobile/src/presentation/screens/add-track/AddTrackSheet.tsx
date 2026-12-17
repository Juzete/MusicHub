import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';
import {Hint} from '../../components/Hint';
import {StatusText} from '../../components/StatusText';

function phaseLabel(phase: string | null): string {
  if (phase === 'download') {
    return 'Скачиваю видео…';
  }
  if (phase === 'extract') {
    return 'Извлекаю звук…';
  }
  return 'Готовим трек…';
}

export function AddTrackSheet({
  onClose,
  onOpenCookies,
}: {
  onClose: () => void;
  onOpenCookies: () => void;
}) {
  const {busy, cookies, tracks, queue, importProgress, importPhase, status} = useAppState();
  const {importer, playback} = useAppServices();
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
    // Keep the sheet open: it is also the place where progress and «Отмена» live.
    importer.resolveLink(url, requestedTitle || undefined);
  };

  return (
    <Sheet title="Добавить трек" onClose={onClose}>
      {busy ? (
        <View style={styles.progressBox}>
          <Text style={styles.progressLabel}>
            {phaseLabel(importPhase)}
            {importProgress != null ? ` · ${Math.round(importProgress * 100)}%` : ''}
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, {width: `${Math.round((importProgress ?? 0) * 100)}%`}]}
            />
          </View>
          <WideButton label="Отмена" onPress={() => importer.cancelImport()} />
        </View>
      ) : null}
      <StatusText status={status} />
      {library.length > 0 && (
        <>
          <Text style={styles.label}>Из библиотеки</Text>
          <View style={styles.libraryList}>
            {library.map(track => (
              <Pressable
                key={track.path}
                accessibilityRole="button"
                accessibilityLabel={`Добавить ${track.title}`}
                onPress={() => playback.addLibraryTrackToAlbum(track.path)}
                style={styles.libraryRow}
              >
                <Text style={styles.libraryTitle} numberOfLines={1}>
                  {track.title}
                </Text>
                <Text style={styles.libraryAdd}>＋</Text>
              </Pressable>
            ))}
          </View>
          <Hint>Эти файлы уже импортированы, но ещё не в этом альбоме.</Hint>
        </>
      )}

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
      <Text style={styles.label}>Название (необязательно)</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Как назвать трек"
        placeholderTextColor={colors.textPlaceholder}
        accessibilityLabel="Название трека"
        style={styles.input}
        editable={!busy}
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
        Поделись видео или аудиофайлом в Juzete MusicHub из галереи или другого приложения — после
        выбора альбома трек появится здесь автоматически.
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
  progressBox: {gap: 8, marginTop: 6},
  progressLabel: {color: colors.textSecondary, fontSize: typography.caption},
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.control,
    overflow: 'hidden',
  },
  progressFill: {height: 6, backgroundColor: colors.accent},
  libraryList: {gap: 6},
  libraryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceRaised,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  libraryTitle: {color: colors.textPrimary, fontSize: typography.body, flex: 1, marginRight: 8},
  libraryAdd: {color: colors.accent, fontSize: 18, fontWeight: '700'},
});
