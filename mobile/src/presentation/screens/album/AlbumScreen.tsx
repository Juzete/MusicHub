import React, {useMemo, useRef} from 'react';
import {Animated, FlatList, PanResponder, Pressable, StyleSheet, Text, View} from 'react-native';
import {durationLabel} from '../../../domain/album/duration';
import type {Track} from '../../../domain/album/types';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {StatusText} from '../../components/StatusText';
import {CoverArt} from '../../components/CoverArt';
import {PlayerBar} from '../player/PlayerBar';

const ROW_HEIGHT = 64;

/** Деталь альбома: треки, запуск/правка, перестановка перетаскиванием за ручку ≡. */
export function AlbumScreen({
  albumId,
  onBack,
  onAdd,
  onSearch,
  onOpenPlayer,
  onOpenTrack,
}: {
  albumId: string;
  onBack: () => void;
  onAdd: () => void;
  onSearch: () => void;
  onOpenPlayer: () => void;
  onOpenTrack: (index: number) => void;
}) {
  const {queue, player, status, albums} = useAppState();
  const {playback} = useAppServices();
  const album = albums.find(item => item.id === albumId);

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
      </View>

      <FlatList
        data={queue}
        keyExtractor={item => item.path}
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
            isCurrent={player?.index === index}
            isPlaying={player?.isPlaying === true}
            onOpen={() => onOpenTrack(index)}
            onMove={playback.moveTrack}
          />
        )}
      />

      <PlayerBar onAdd={onAdd} onOpen={onOpenPlayer} />
    </Screen>
  );
}

function TrackRow({
  track,
  index,
  count,
  isCurrent,
  isPlaying,
  onOpen,
  onMove,
}: {
  track: Track;
  index: number;
  count: number;
  isCurrent: boolean;
  isPlaying: boolean;
  onOpen: () => void;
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

  const duration = durationLabel(track);

  return (
    <Animated.View
      style={[styles.row, isCurrent && styles.rowCurrent, {transform: [{translateY}]}]}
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
        {isCurrent && isPlaying ? '▶' : index + 1}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={track.title}
        onPress={onOpen}
        style={styles.rowBody}
      >
        <Text style={styles.rowTitle} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.rowMeta}>
          {duration} · {track.eqPreset}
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
  searchButton: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  searchLabel: {fontSize: 18},
  title: {color: colors.textPrimary, fontSize: typography.heading, fontWeight: '700'},
  mood: {color: colors.textSecondary, fontSize: typography.tiny, marginTop: 2},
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
