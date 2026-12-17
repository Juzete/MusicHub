import React, {useMemo, useRef, useState} from 'react';
import {Animated, FlatList, PanResponder, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {durationLabel} from '../../../domain/album/duration';
import type {Track} from '../../../domain/album/types';
import {colors, radius, sizes, spacing, type} from '../../../app/theme/tokens';
import {useAppSelector, useAppServices} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {CoverArt} from '../../components/CoverArt';
import {Icon} from '../../components/Icon';
import {IconButton} from '../../components/IconButton';
import {WideButton} from '../../components/WideButton';
import {ConfirmDeleteSheet} from '../../components/ConfirmDeleteSheet';
import {PlayerBar} from '../player/PlayerBar';
import {AlbumActionsSheet} from './AlbumActionsSheet';
import {TrackActionsSheet} from './TrackActionsSheet';

const ROW_HEIGHT = 64;

/**
 * Альбом: обложка, явный запуск и список. Действия трека живут в шторке по долгому нажатию,
 * выбор нескольких строк заменяет только фиксированные шапку и нижнюю панель — список не едет.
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
  const {playback} = useAppServices();
  const album = useAppSelector(state => state.albums.find(item => item.id === albumId));
  const queue = useAppSelector(state => state.queue);
  const playingAlbumId = useAppSelector(state => state.playingAlbumId);
  const playingIndex = useAppSelector(state => state.player?.index ?? -1);
  const isPlaying = useAppSelector(state => state.player?.isPlaying === true);
  const isPlayingThisAlbum = playingAlbumId === albumId;

  const [selected, setSelected] = useState<number[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [actionIndex, setActionIndex] = useState<number | null>(null);
  const [albumMenuOpen, setAlbumMenuOpen] = useState(false);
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
    setActionIndex(index);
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
    if (index !== undefined) {
      onOpenTrack(index);
    }
  };

  const renameAlbum = async (title: string) => {
    if (!album) {
      return;
    }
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

  const actionTrack = actionIndex !== null ? queue[actionIndex] : undefined;
  const actionPosition = actionTrack ? queue.findIndex(item => item.path === actionTrack.path) : -1;

  return (
    <Screen>
      <View style={styles.header}>
        <IconButton icon="chevronLeft" label="Назад" tone="plain" onPress={onBack} />
        <Text style={styles.headerTitle} numberOfLines={1}>
          {selectionMode ? `Выбрано: ${selected.length}` : 'Альбом'}
        </Text>
        {selectionMode ? (
          <View style={styles.headerSpacer} />
        ) : (
          <View style={styles.headerActions}>
            <IconButton icon="search" label="Поиск" tone="plain" onPress={onSearch} />
            <IconButton
              icon="more"
              label="Действия с альбомом"
              tone="plain"
              onPress={() => setAlbumMenuOpen(true)}
            />
          </View>
        )}
      </View>

      <View style={styles.hero}>
        <CoverArt
          seed={albumId}
          title={album?.title ?? 'Альбом'}
          size={92}
          color={album?.coverColor}
          imageUri={album?.coverPath}
          rounded={radius.lg}
        />
        <View style={styles.heroCopy}>
          <View style={styles.heroTitleSlot}>
            <Text style={styles.heroTitle} numberOfLines={2}>
              {album?.title ?? 'Альбом'}
            </Text>
          </View>
          <Text style={styles.heroMeta} numberOfLines={1}>
            {queue.length > 0
              ? `${queue.length} трек${queue.length === 1 ? '' : 'ов'}`
              : 'Пока пусто'}
            {album?.moodTag ? ` · ${album.moodTag}` : ''}
          </Text>
          {queue.length > 0 ? (
            <View style={styles.playButton}>
              <WideButton label="Запустить альбом" variant="primary" onPress={onPlayAlbum} />
            </View>
          ) : null}
        </View>
      </View>

      <FlatList
        data={queue}
        keyExtractor={item => item.path}
        extraData={selected}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={queue.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.muted}>
              Альбом пуст. Добавьте трек — ссылкой, файлом или видео.
            </Text>
            <View style={styles.emptyButton}>
              <WideButton label="Добавить трек" onPress={onAdd} />
            </View>
          </View>
        }
        renderItem={({item, index}) => (
          <TrackRow
            track={item}
            index={index}
            count={queue.length}
            selected={selected.includes(index)}
            isCurrent={isPlayingThisAlbum && playingIndex === index}
            isPlaying={isPlaying}
            onPress={() => handlePress(index)}
            onLongPress={() => handleLongPress(index)}
            onMove={playback.moveTrack}
          />
        )}
      />

      {selectionMode ? (
        <SelectionBar
          selectedCount={selected.length}
          onEdit={editSelected}
          onDelete={() => setConfirmOpen(true)}
          onCancel={() => setSelected([])}
        />
      ) : (
        <PlayerBar onAdd={onAdd} onOpen={onOpenPlayer} />
      )}

      {actionTrack && actionIndex !== null ? (
        <TrackActionsSheet
          track={actionTrack}
          onClose={() => setActionIndex(null)}
          onEdit={
            actionPosition >= 0
              ? () => {
                  setActionIndex(null);
                  onOpenTrack(actionPosition);
                }
              : undefined
          }
          onRename={title => playback.renameTrack(actionTrack.path, title)}
          onSelectMore={() => {
            setActionIndex(null);
            setSelected([actionIndex]);
          }}
          onRemoveFromAlbum={
            actionPosition >= 0
              ? async () => {
                  setActionIndex(null);
                  await playback.removeTracks([actionPosition]);
                }
              : undefined
          }
          onDeleteFromDevice={async () => {
            setActionIndex(null);
            await playback.deleteLibraryTracks([actionTrack.path]);
          }}
        />
      ) : null}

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

      {albumMenuOpen && album ? (
        <AlbumActionsSheet
          albumTitle={album.title}
          onClose={() => setAlbumMenuOpen(false)}
          onRename={renameAlbum}
          onChangeCover={changeAlbumCover}
          onDelete={() => {
            setAlbumMenuOpen(false);
            setAlbumDeleteOpen(true);
          }}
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

function SelectionBar({
  selectedCount,
  onEdit,
  onDelete,
  onCancel,
}: {
  selectedCount: number;
  onEdit: () => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.selectionBar, {paddingBottom: Math.max(insets.bottom, spacing.sm)}]}>
      {selectedCount === 1 ? <BarAction label="Настроить" onPress={onEdit} /> : null}
      <BarAction label="Удалить" onPress={onDelete} tone="danger" />
      <BarAction label="Отмена" onPress={onCancel} />
    </View>
  );
}

function BarAction({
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
        styles.barAction,
        tone === 'danger' && styles.barActionDanger,
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[styles.barActionLabel, tone === 'danger' && styles.dangerText]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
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
        <Icon name="sliders" size={16} color={colors.textPlaceholder} />
      </View>
      <View style={styles.rowIndex}>
        {selected ? (
          <Icon name="check" size={16} color={colors.accent} />
        ) : isCurrent && isPlaying ? (
          <Icon name="play" size={14} color={colors.accent} />
        ) : (
          <Text style={[styles.rowNumber, isCurrent && styles.rowNumberCurrent]}>{index + 1}</Text>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={track.title}
        accessibilityState={{selected}}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={400}
        style={styles.rowBody}
      >
        <Text style={styles.rowTitle} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {durationLabel(track)}
        </Text>
      </Pressable>
    </Animated.View>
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
  headerTitle: {...type.heading, color: colors.textPrimary, flex: 1},
  headerActions: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
  headerSpacer: {width: sizes.touch},
  hero: {
    flexDirection: 'row',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  heroCopy: {flex: 1, minWidth: 0},
  heroTitleSlot: {minHeight: 50, justifyContent: 'center'},
  heroTitle: {...type.title, color: colors.textPrimary},
  heroMeta: {...type.caption, color: colors.textMuted, marginTop: 2},
  playButton: {marginTop: spacing.md},
  list: {paddingHorizontal: spacing.md, paddingBottom: spacing.lg},
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
  },
  rowCurrent: {backgroundColor: colors.currentRow},
  rowSelected: {backgroundColor: colors.surfaceRaised},
  handle: {width: 28, height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center'},
  rowIndex: {width: 24, alignItems: 'center', justifyContent: 'center'},
  rowNumber: {
    ...type.caption,
    color: colors.textPlaceholder,
    fontVariant: ['tabular-nums'],
  },
  rowNumberCurrent: {color: colors.accent},
  rowBody: {flex: 1, justifyContent: 'center'},
  rowTitle: {...type.body, color: colors.textPrimary},
  rowMeta: {...type.caption, color: colors.textMuted, marginTop: 1},
  emptyList: {flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xxxl},
  emptyBox: {alignItems: 'center', gap: spacing.md},
  muted: {...type.label, color: colors.textSecondary, textAlign: 'center'},
  emptyButton: {minWidth: 200},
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
  barAction: {
    flex: 1,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.control,
    paddingHorizontal: spacing.sm,
  },
  barActionDanger: {backgroundColor: colors.dangerSurface},
  barActionLabel: {...type.labelStrong, color: colors.textPrimary},
  dangerText: {color: colors.danger},
  pressed: {opacity: 0.72},
});
