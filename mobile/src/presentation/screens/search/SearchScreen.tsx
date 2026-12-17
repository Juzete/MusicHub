import React, {useMemo, useState} from 'react';
import {Pressable, SectionList, StyleSheet, Text, TextInput, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {rankSearch, recentTracks, type SearchFilter} from '../../../domain/album/search';
import type {Album, Track} from '../../../domain/album/types';
import {colors, radius, sizes, spacing, type} from '../../../app/theme/tokens';
import {useAppSelector, useAppServices} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {Chip} from '../../components/Chip';
import {CoverArt} from '../../components/CoverArt';
import {Icon} from '../../components/Icon';
import {IconButton} from '../../components/IconButton';
import {ConfirmDeleteSheet} from '../../components/ConfirmDeleteSheet';
import {PlayerBar} from '../player/PlayerBar';
import {TrackActionsSheet} from '../album/TrackActionsSheet';
import {AlbumPickerSheet} from './AlbumPickerSheet';

type ResultItem = {type: 'album'; album: Album} | {type: 'track'; track: Track};
type ResultSection = {title: string; data: ResultItem[]};

const FILTERS: {key: SearchFilter; label: string}[] = [
  {key: 'all', label: 'Всё'},
  {key: 'audio-file', label: 'Мои файлы'},
  {key: 'video', label: 'Из видео'},
];

/**
 * Поиск по библиотеке и альбомам. Долгое нажатие открывает шторку трека, а не меняет
 * раскладку: строка фильтров и нижняя панель имеют постоянную высоту.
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
  const {playback} = useAppServices();
  const tracks = useAppSelector(state => state.tracks);
  const albums = useAppSelector(state => state.albums);
  const albumCounts = useAppSelector(state => state.albumCounts);
  const currentPath = useAppSelector(state => state.playingTracks[state.player?.index ?? 0]?.path);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [actionTrack, setActionTrack] = useState<Track | null>(null);

  const selectionMode = selected.length > 0;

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

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Назад" tone="plain" onPress={onBack} />
        <View style={styles.searchField}>
          <Icon name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Треки, альбомы"
            placeholderTextColor={colors.textPlaceholder}
            style={styles.input}
            autoFocus
            autoCorrect={false}
            accessibilityLabel="Поиск"
          />
        </View>
      </View>

      <View style={styles.slot}>
        {selectionMode ? (
          <Text style={styles.selectionTitle}>Выбрано: {selected.length}</Text>
        ) : (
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
        )}
      </View>

      <SectionList<ResultItem, ResultSection>
        sections={sections}
        extraData={selected}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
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
              style={({pressed}) => [styles.row, pressed && styles.pressed]}
            >
              <CoverArt
                seed={item.album.id}
                title={item.album.title}
                size={44}
                color={item.album.coverColor}
                imageUri={item.album.coverPath}
                rounded={radius.md}
              />
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.album.title}
                </Text>
                <Text style={styles.rowMeta}>{albumCounts[item.album.id] ?? 0} тр.</Text>
              </View>
              <Icon name="chevronRight" size={18} color={colors.textMuted} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.track.title}
              accessibilityState={{selected: selected.includes(item.track.path)}}
              onPress={() => handlePress(item.track.path)}
              onLongPress={() => setActionTrack(item.track)}
              delayLongPress={400}
              style={({pressed}) => [
                styles.row,
                selected.includes(item.track.path) && styles.rowSelected,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.trackIcon}>
                <Icon
                  name={selected.includes(item.track.path) ? 'check' : 'music'}
                  size={18}
                  color={selected.includes(item.track.path) ? colors.accent : colors.textMuted}
                />
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.track.title}
                </Text>
                <Text style={styles.rowMeta}>
                  {item.track.source === 'video' ? 'из видео' : 'мой файл'}
                </Text>
              </View>
              {currentPath === item.track.path ? (
                <Icon name="play" size={16} color={colors.accent} />
              ) : null}
            </Pressable>
          )
        }
      />

      {selectionMode ? (
        <SearchSelectionBar
          onToAlbum={() => setPickerOpen(true)}
          onDelete={() => setConfirmOpen(true)}
          onCancel={() => setSelected([])}
        />
      ) : (
        <PlayerBar onOpen={onOpenPlayer} />
      )}

      {actionTrack ? (
        <TrackActionsSheet
          track={actionTrack}
          onClose={() => setActionTrack(null)}
          onRename={title => playback.renameTrack(actionTrack.path, title)}
          onSelectMore={() => {
            setActionTrack(null);
            setSelected([actionTrack.path]);
          }}
          onDeleteFromDevice={async () => {
            setActionTrack(null);
            await playback.deleteLibraryTracks([actionTrack.path]);
          }}
        />
      ) : null}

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
    </Screen>
  );
}

function SearchSelectionBar({
  onToAlbum,
  onDelete,
  onCancel,
}: {
  onToAlbum: () => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.selectionBar, {paddingBottom: Math.max(insets.bottom, spacing.sm)}]}>
      <SelectionAction label="В альбом" onPress={onToAlbum} />
      <SelectionAction label="Удалить" onPress={onDelete} tone="danger" />
      <SelectionAction label="Отмена" onPress={onCancel} />
    </View>
  );
}

function SelectionAction({
  label,
  onPress,
  tone = 'default',
}: {
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({pressed}) => [
        styles.selectionButton,
        tone === 'danger' && styles.selectionDanger,
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[styles.selectionLabel, tone === 'danger' && styles.dangerText]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    height: sizes.header,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  searchField: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  input: {
    ...type.body,
    flex: 1,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  slot: {height: 52, justifyContent: 'center', paddingHorizontal: spacing.xl},
  filters: {flexDirection: 'row', gap: spacing.sm},
  selectionTitle: {...type.labelStrong, color: colors.textPrimary},
  list: {paddingHorizontal: spacing.md, paddingBottom: spacing.lg},
  emptyList: {flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xxxl},
  sectionTitle: {
    ...type.micro,
    color: colors.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  row: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  rowSelected: {backgroundColor: colors.surfaceRaised},
  rowBody: {flex: 1, minWidth: 0},
  rowTitle: {...type.body, color: colors.textPrimary},
  rowMeta: {...type.caption, color: colors.textMuted, marginTop: 1},
  trackIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muted: {...type.label, color: colors.textSecondary, textAlign: 'center'},
  pressed: {opacity: 0.72},
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  selectionButton: {
    flex: 1,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  selectionDanger: {backgroundColor: colors.dangerSurface},
  selectionLabel: {...type.labelStrong, color: colors.textPrimary},
  dangerText: {color: colors.danger},
});
