import React, {useMemo, useRef, useState} from 'react';
import {Animated, FlatList, PanResponder, Pressable, StyleSheet, Text, View} from 'react-native';
import {durationLabel} from '../../../domain/album/duration';
import type {Track} from '../../../domain/album/types';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {StatusText} from '../../components/StatusText';
import {CoverArt} from '../../components/CoverArt';
import {ConfirmDeleteSheet} from '../../components/ConfirmDeleteSheet';
import {PlayerBar} from '../player/PlayerBar';
import {RenameTrackSheet} from '../rename-track/RenameTrackSheet';
import {RenameAlbumSheet} from '../rename-album/RenameAlbumSheet';
import {AlbumActionsSheet} from './AlbumActionsSheet';

const ROW_HEIGHT = 64;

/**
 * Деталь альбома: просмотр/правка. Тап по треку играет его, long-press — выбор трека(ов),
 * перетаскивание за ручку ≡ меняет порядок. «Запустить альбом» — явный старт.
 */
export function AlbumScreen({
  albumId,
  onBack,
  onAdd,
  onSearch,
  onOpenPlayer,
  onPlayAlbum,
  onPlayTrack,
  onOpenTrack,
}: {
  albumId: string;
  onBack: () => void;
  onAdd: () => void;
  onSearch: () => void;
  onOpenPlayer: () => void;
  onPlayAlbum: () => void;
  onPlayTrack: (index: number) => void;
  onOpenTrack: (index: number) => void;
}) {
  const {queue, player, status, albums, playingAlbumId} = useAppState();
  const {playback} = useAppServices();
  const album = albums.find(item => item.id === albumId);
  const isPlayingThisAlbum = playingAlbumId === albumId;

  const [selected, setSelected] = useState<number[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<{path: string; title: string} | null>(null);
  const [albumMenuOpen, setAlbumMenuOpen] = useState(false);
  const [albumRenameOpen, setAlbumRenameOpen] = useState(false);
  const [albumDeleteOpen, setAlbumDeleteOpen] = useState(false);
  const selectionMode = selected.length > 0;

  const toggleSelection = (index: number) => {
    setSelected(previous =>
      previous.includes(index) ? previous.filter(item => item !== index) : [...previous, index],
    );
  };

  const handlePress = (index: number) => {
    if (selectionMode) {
      toggleSelection(index);
    } else {
      onPlayTrack(index);
    }
  };

  const handleLongPress = (index: number) => {
    toggleSelection(index);
  };

  const removeFromAlbum = async () => {
    const indices = [...selected].sort((a, b) => a - b);
    setSelected([]);
    setConfirmOpen(false);
    await playback.removeTracks(indices);
  };

  const deleteFromDevice = async () => {
    const paths = selected
      .map(index => queue[index]?.path)
      .filter((path): path is string => typeof path === 'string');
    setSelected([]);
    setConfirmOpen(false);
    await playback.deleteLibraryTracks(paths);
  };

  const editSelected = () => {
    const index = selected[0];
    setSelected([]);
    onOpenTrack(index);
  };

  const startRename = () => {
    const track = queue[selected[0]];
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

  const startAlbumRename = () => {
    setAlbumMenuOpen(false);
    setAlbumRenameOpen(true);
  };

  const renameAlbum = async (title: string) => {
    if (!album) {
      return;
    }
    setAlbumRenameOpen(false);
    await playback.renameAlbum(album.id, title);
  };

  const changeAlbumCover = async () => {
    if (!album) {
      return;
    }
    setAlbumMenuOpen(false);
    await playback.changeAlbumCover(album.id);
  };

  const deleteAlbumFromDevice = async () => {
    if (!album) {
      return;
    }
    setAlbumDeleteOpen(false);
    const removed = await playback.deleteAlbum(album.id);
    if (removed) {
      onBack();
    }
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
        <CoverArt
          seed={albumId}
          title={album?.title ?? 'Альбом'}
          size={44}
          color={album?.coverColor}
          imageUri={album?.coverPath}
        />
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>
            {album?.title ?? 'Альбом'}
          </Text>
          {album?.moodTag ? <Text style={styles.mood}>{album.moodTag}</Text> : null}
          <StatusText status={status} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Поиск"
          onPress={onSearch}
          style={styles.searchButton}
        >
          <Text style={styles.searchLabel}>🔍</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Действия с альбомом"
          onPress={() => {
            setSelected([]);
            setAlbumMenuOpen(true);
          }}
          style={styles.searchButton}
        >
          <Text style={styles.searchLabel}>⋯</Text>
        </Pressable>
      </View>

      {selectionMode ? (
        <View style={styles.selectionBar}>
          <Text style={styles.selectionTitle}>Выбрано: {selected.length}</Text>
          <View style={styles.selectionActions}>
            {selected.length === 1 ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Настроить"
                  onPress={editSelected}
                  style={styles.selectionButton}
                >
                  <Text style={styles.selectionLabel}>Настроить</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Переименовать"
                  onPress={startRename}
                  style={styles.selectionButton}
                >
                  <Text style={styles.selectionLabel}>Переименовать</Text>
                </Pressable>
              </>
            ) : null}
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
      ) : queue.length > 0 ? (
        <View style={styles.playRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Запустить альбом"
            onPress={onPlayAlbum}
            style={styles.playAlbumButton}
          >
            <Text style={styles.playAlbumLabel}>▶ Запустить альбом</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={queue}
        keyExtractor={item => item.path}
        extraData={selected}
        contentContainerStyle={queue.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={
          <Text style={styles.muted}>
            Альбом пуст. Добавь трек кнопкой «+» — ссылкой, файлом через «Поделиться» или cookies.
          </Text>
        }
        renderItem={({item, index}) => (
          <TrackRow
            track={item}
            index={index}
            count={queue.length}
            selected={selected.includes(index)}
            isCurrent={isPlayingThisAlbum && player?.index === index}
            isPlaying={player?.isPlaying === true}
            onPress={() => handlePress(index)}
            onLongPress={() => handleLongPress(index)}
            onMove={playback.moveTrack}
          />
        )}
      />

      <PlayerBar onAdd={onAdd} onOpen={onOpenPlayer} />

      {confirmOpen ? (
        <ConfirmDeleteSheet
          title="Удалить треки?"
          hint="«Удалить из альбома» уберёт треки только из этого альбома — они останутся в библиотеке. «Удалить с устройства» удалит их из всех альбомов и с устройства."
          secondaryLabel="Удалить из альбома"
          onSecondary={removeFromAlbum}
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

      {albumMenuOpen && album ? (
        <AlbumActionsSheet
          albumTitle={album.title}
          onClose={() => setAlbumMenuOpen(false)}
          onRename={startAlbumRename}
          onChangeCover={changeAlbumCover}
          onDelete={() => {
            setAlbumMenuOpen(false);
            setAlbumDeleteOpen(true);
          }}
        />
      ) : null}

      {albumRenameOpen && album ? (
        <RenameAlbumSheet
          title={album.title}
          onClose={() => setAlbumRenameOpen(false)}
          onRename={renameAlbum}
        />
      ) : null}

      {albumDeleteOpen && album ? (
        <ConfirmDeleteSheet
          title="Удалить альбом?"
          hint="Треки останутся в библиотеке. Удаляется только сам альбом и его порядок."
          deleteLabel="Удалить альбом"
          onDelete={deleteAlbumFromDevice}
          onClose={() => setAlbumDeleteOpen(false)}
        />
      ) : null}
    </Screen>
  );
}

function TrackRow({
  track,
  index,
  count,
  selected,
  isCurrent,
  isPlaying,
  onPress,
  onLongPress,
  onMove,
}: {
  track: Track;
  index: number;
  count: number;
  selected: boolean;
  isCurrent: boolean;
  isPlaying: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onMove: (from: number, to: number) => void;
}) {
  const translateY = useRef(new Animated.Value(0)).current;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => translateY.setValue(0),
        onPanResponderMove: (_event, gesture) => translateY.setValue(gesture.dy),
        onPanResponderRelease: (_event, gesture) => {
          translateY.setValue(0);
          const delta = Math.round(gesture.dy / ROW_HEIGHT);
          const to = Math.max(0, Math.min(count - 1, index + delta));
          if (to !== index) {
            onMove(index, to);
          }
        },
        onPanResponderTerminate: () => translateY.setValue(0),
      }),
    [count, index, onMove, translateY],
  );

  return (
    <Animated.View
      style={[
        styles.row,
        isCurrent && styles.rowCurrent,
        selected && styles.rowSelected,
        {transform: [{translateY}]},
      ]}
    >
      <View
        {...pan.panHandlers}
        style={styles.handle}
        accessibilityRole="adjustable"
        accessibilityLabel="Переставить"
      >
        <Text style={styles.handleText}>≡</Text>
      </View>
      <Text style={[styles.rowIndex, isCurrent && styles.rowIndexCurrent]}>
        {selected ? '✓' : isCurrent && isPlaying ? '▶' : index + 1}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={track.title}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={400}
        style={styles.rowBody}
      >
        <Text style={styles.rowTitle} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.rowMeta}>
          {durationLabel(track)} · {track.eqPreset}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  backButton: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  back: {color: colors.textPrimary, fontSize: 30, lineHeight: 34},
  headerText: {flex: 1, paddingRight: 12},
  title: {color: colors.textPrimary, fontSize: typography.heading, fontWeight: '700'},
  mood: {color: colors.textSecondary, fontSize: typography.tiny, marginTop: 2},
  searchButton: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  searchLabel: {fontSize: 18},
  playRow: {paddingHorizontal: 16, paddingTop: 10},
  playAlbumButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  playAlbumLabel: {color: colors.textPrimary, fontSize: typography.label, fontWeight: '600'},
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
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  rowCurrent: {backgroundColor: colors.currentRow},
  rowSelected: {backgroundColor: colors.surfaceRaised},
  handle: {width: 32, height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center'},
  handleText: {color: colors.textPlaceholder, fontSize: 20},
  rowIndex: {
    color: colors.textPlaceholder,
    width: 20,
    textAlign: 'center',
    fontSize: typography.label,
  },
  rowIndexCurrent: {color: colors.accent},
  rowBody: {flex: 1, justifyContent: 'center'},
  rowTitle: {color: colors.textPrimary, fontSize: typography.body},
  rowMeta: {color: colors.textSecondary, fontSize: typography.tiny, marginTop: 2},
  muted: {color: colors.textSecondary, fontSize: typography.label, textAlign: 'center'},
});
