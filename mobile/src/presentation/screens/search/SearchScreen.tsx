import React, {useMemo, useState} from 'react';
import {Pressable, SectionList, StyleSheet, Text, TextInput, View} from 'react-native';
import {rankSearch, recentTracks, type SearchFilter} from '../../../domain/album/search';
import type {Album, Track} from '../../../domain/album/types';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {Chip} from '../../components/Chip';
import {CoverArt} from '../../components/CoverArt';
import {StatusText} from '../../components/StatusText';
import {ConfirmDeleteSheet} from '../../components/ConfirmDeleteSheet';
import {PlayerBar} from '../player/PlayerBar';
import {RenameTrackSheet} from '../rename-track/RenameTrackSheet';
import {AlbumPickerSheet} from './AlbumPickerSheet';

type ResultItem = {type: 'album'; album: Album} | {type: 'track'; track: Track};
type ResultSection = {title: string; data: ResultItem[]};

const FILTERS: {key: SearchFilter; label: string}[] = [
  {key: 'all', label: 'Всё'},
  {key: 'audio-file', label: 'Мои файлы'},
  {key: 'video', label: 'Из видео'},
];

/**
 * Поиск по библиотеке и альбомам (SCOPE S5). Тап по треку играет его, long-press — выбор одного
 * или нескольких треков; выбранные можно удалить или добавить в альбом через пикер.
 */
export function SearchScreen({
  onBack,
  onOpenAlbum,
  onPlayTrack,
  onOpenPlayer,
}: {
  onBack: () => void;
  onOpenAlbum: (albumId: string) => void;
  onPlayTrack: (path: string) => void;
  onOpenPlayer: () => void;
}) {
  const {tracks, albums, albumCounts, player, playingTracks, status} = useAppState();
  const {playback} = useAppServices();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{path: string; title: string} | null>(null);

  const selectionMode = selected.length > 0;
  const currentPath = player ? playingTracks[player.index]?.path : undefined;

  const sections = useMemo<ResultSection[]>(() => {
    const normalized = query.trim();
    if (normalized.length === 0) {
      const recent = recentTracks(tracks, 10);
      return recent.length > 0
        ? [{title: 'Недавно добавленные', data: recent.map(track => ({type: 'track', track}))}]
        : [];
    }
    const result = rankSearch(normalized, {albums, tracks}, filter);
    const next: ResultSection[] = [];
    if (result.albums.length > 0) {
      next.push({title: 'Альбомы', data: result.albums.map(album => ({type: 'album', album}))});
    }
    if (result.tracks.length > 0) {
      next.push({title: 'Треки', data: result.tracks.map(track => ({type: 'track', track}))});
    }
    return next;
  }, [albums, filter, query, tracks]);

  const toggle = (path: string) => {
    setSelected(previous =>
      previous.includes(path) ? previous.filter(item => item !== path) : [...previous, path],
    );
  };

  const handlePress = (path: string) => {
    if (selectionMode) {
      toggle(path);
    } else {
      onPlayTrack(path);
    }
  };

  const addToAlbum = async (albumId: string) => {
    const paths = selected;
    setPickerOpen(false);
    setSelected([]);
    await playback.addTracksToAlbum(paths, albumId);
  };

  const deleteFromDevice = async () => {
    const paths = selected;
    setSelected([]);
    setConfirmOpen(false);
    await playback.deleteLibraryTracks(paths);
  };

  const startRename = () => {
    const track = tracks.find(item => item.path === selected[0]);
    if (!track) {
      return;
    }
    setRenameTarget({path: track.path, title: track.title});
    setSelected([]);
  };

  const renameTrack = async (title: string) => {
    if (!renameTarget) {
      return;
    }
    const path = renameTarget.path;
    setRenameTarget(null);
    await playback.renameTrack(path, title);
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Назад"
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Поиск по названию или альбому"
          placeholderTextColor={colors.textPlaceholder}
          style={styles.input}
          autoFocus
          autoCorrect={false}
        />
      </View>

      <View style={styles.filters}>
        {FILTERS.map(item => (
          <Chip
            key={item.key}
            label={item.label}
            active={filter === item.key}
            onPress={() => setFilter(item.key)}
          />
        ))}
      </View>

      <View style={styles.statusWrap}>
        <StatusText status={status} />
      </View>

      {selectionMode ? (
        <View style={styles.selectionBar}>
          <Text style={styles.selectionTitle}>Выбрано: {selected.length}</Text>
          <View style={styles.selectionActions}>
            {selected.length === 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Переименовать"
                onPress={startRename}
                style={styles.selectionButton}
              >
                <Text style={styles.selectionLabel}>Переименовать</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="В альбом"
              onPress={() => setPickerOpen(true)}
              style={styles.selectionButton}
            >
              <Text style={styles.selectionLabel}>В альбом</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Удалить"
              onPress={() => setConfirmOpen(true)}
              style={[styles.selectionButton, styles.dangerButton]}
            >
              <Text style={styles.selectionLabel}>Удалить</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Отмена"
              onPress={() => setSelected([])}
              style={styles.selectionButton}
            >
              <Text style={styles.selectionLabel}>Отмена</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <SectionList<ResultItem, ResultSection>
        sections={sections}
        extraData={selected}
        keyExtractor={(item, index) =>
          item.type === 'album'
            ? `album-${item.album.id}-${index}`
            : `track-${item.track.path}-${index}`
        }
        contentContainerStyle={sections.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={
          <Text style={styles.muted}>
            {query.trim().length === 0
              ? 'Пока нет треков. Добавь первый — и он появится здесь.'
              : 'Ничего не нашлось. Попробуй другое слово или фильтр.'}
          </Text>
        }
        renderSectionHeader={({section}) => (
          <Text style={styles.sectionTitle}>{section.title}</Text>
        )}
        renderItem={({item}) =>
          item.type === 'album' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.album.title}
              onPress={() => onOpenAlbum(item.album.id)}
              style={styles.row}
            >
              <CoverArt
                seed={item.album.id}
                title={item.album.title}
                size={44}
                color={item.album.coverColor}
                imageUri={item.album.coverPath}
              />
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.album.title}
                </Text>
                <Text style={styles.rowMeta}>{albumCounts[item.album.id] ?? 0} тр.</Text>
              </View>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.track.title}
              onPress={() => handlePress(item.track.path)}
              onLongPress={() => toggle(item.track.path)}
              delayLongPress={400}
              style={[styles.row, selected.includes(item.track.path) && styles.rowSelected]}
            >
              <View
                style={[
                  styles.trackIcon,
                  selected.includes(item.track.path) && styles.trackIconSelected,
                ]}
              >
                <Text style={styles.trackIconText}>
                  {selected.includes(item.track.path)
                    ? '✓'
                    : currentPath === item.track.path
                    ? '▶'
                    : '♪'}
                </Text>
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.track.title}
                </Text>
                <Text style={styles.rowMeta}>
                  {item.track.source === 'video' ? 'из видео' : 'мой файл'}
                </Text>
              </View>
            </Pressable>
          )
        }
      />

      <PlayerBar onOpen={onOpenPlayer} />

      {pickerOpen ? (
        <AlbumPickerSheet onClose={() => setPickerOpen(false)} onPick={addToAlbum} />
      ) : null}

      {confirmOpen ? (
        <ConfirmDeleteSheet
          title="Удалить файлы?"
          hint="Выбранные треки будут удалены из библиотеки и полностью с устройства. Это действие нельзя отменить."
          onDelete={deleteFromDevice}
          onClose={() => setConfirmOpen(false)}
        />
      ) : null}

      {renameTarget ? (
        <RenameTrackSheet
          title={renameTarget.title}
          onClose={() => setRenameTarget(null)}
          onRename={renameTrack}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  backButton: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  back: {color: colors.textPrimary, fontSize: 30, lineHeight: 34},
  input: {
    flex: 1,
    backgroundColor: colors.surfaceRaised,
    color: colors.textPrimary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  filters: {flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 12},
  statusWrap: {paddingHorizontal: 16},
  selectionBar: {
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  selectionTitle: {color: colors.textPrimary, fontSize: typography.label, fontWeight: '600'},
  selectionActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
  },
  selectionButton: {
    backgroundColor: colors.control,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  dangerButton: {backgroundColor: colors.danger},
  selectionLabel: {color: colors.textPrimary, fontSize: typography.caption},
  list: {paddingHorizontal: 12, paddingBottom: 12},
  emptyList: {flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32},
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: typography.tiny,
    textTransform: 'uppercase',
    paddingHorizontal: 8,
    paddingTop: 14,
    paddingBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  rowSelected: {backgroundColor: colors.surfaceRaised},
  rowBody: {flex: 1},
  rowTitle: {color: colors.textPrimary, fontSize: typography.body},
  rowMeta: {color: colors.textSecondary, fontSize: typography.tiny, marginTop: 2},
  trackIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackIconSelected: {backgroundColor: colors.primary},
  trackIconText: {color: colors.accent, fontSize: 20},
  muted: {color: colors.textSecondary, fontSize: typography.label, textAlign: 'center'},
});
