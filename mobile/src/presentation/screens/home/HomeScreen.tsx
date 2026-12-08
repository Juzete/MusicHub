import React from 'react';
import {FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import type {Album} from '../../../domain/album/types';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppState} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {StatusText} from '../../components/StatusText';
import {CoverArt} from '../../components/CoverArt';
import {PlayerBar} from '../player/PlayerBar';

/** Главный экран: плитки моих альбомов; нажатие на плитку открывает альбом и запускает его. */
export function HomeScreen({
  onOpenAlbum,
  onCreateAlbum,
  onAddTrack,
  onSearch,
  onOpenPlayer,
}: {
  onOpenAlbum: (albumId: string) => void;
  onCreateAlbum: () => void;
  onAddTrack: () => void;
  onSearch: () => void;
  onOpenPlayer: () => void;
}) {
  const {albums, albumCounts, status} = useAppState();

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.appTitle}>Juzete MusicHub</Text>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Поиск"
              onPress={onSearch}
              style={styles.iconButton}
            >
              <Text style={styles.iconLabel}>🔍</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Создать альбом"
              onPress={onCreateAlbum}
              style={styles.addButton}
            >
              <Text style={styles.addLabel}>+</Text>
            </Pressable>
          </View>
        </View>
        <StatusText status={status} />
      </View>

      <FlatList
        data={albums}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={albums.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Нет альбомов</Text>
            <Text style={styles.muted}>
              Создай первый альбом и добавь в него треки: ссылкой, файлом или видео.
            </Text>
          </View>
        }
        renderItem={({item}) => (
          <AlbumTile
            album={item}
            trackCount={albumCounts[item.id] ?? 0}
            onPress={() => onOpenAlbum(item.id)}
          />
        )}
      />

      <PlayerBar onAdd={onAddTrack} onOpen={onOpenPlayer} />
    </Screen>
  );
}

function AlbumTile({
  album,
  trackCount,
  onPress,
}: {
  album: Album;
  trackCount: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={album.title}
      onPress={onPress}
      style={styles.tile}
    >
      <CoverArt
        seed={album.id}
        title={album.title}
        size={120}
        color={album.coverColor}
        imageUri={album.coverPath}
      />
      <Text style={styles.tileTitle} numberOfLines={1}>
        {album.title}
      </Text>
      <Text style={styles.tileMeta} numberOfLines={1}>
        {trackCount > 0 ? `${trackCount} тр.` : 'пусто'}
        {album.moodTag ? ` · ${album.moodTag}` : ''}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8},
  titleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  headerActions: {flexDirection: 'row', alignItems: 'center', gap: 6},
  appTitle: {color: colors.textPrimary, fontSize: typography.title, fontWeight: '700'},
  iconButton: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  iconLabel: {fontSize: 18},
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: {color: colors.textPrimary, fontSize: 24, fontWeight: '600', marginTop: -2},
  list: {paddingHorizontal: 12, paddingBottom: 12},
  gridRow: {justifyContent: 'space-between'},
  tile: {width: '48%', padding: 6},
  tileTitle: {
    color: colors.textPrimary,
    fontSize: typography.body,
    fontWeight: '600',
    marginTop: 8,
  },
  tileMeta: {color: colors.textSecondary, fontSize: typography.tiny, marginTop: 2},
  emptyList: {flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32},
  emptyBox: {alignItems: 'center', gap: 8},
  emptyTitle: {color: colors.textPrimary, fontSize: typography.heading, fontWeight: '600'},
  muted: {color: colors.textSecondary, fontSize: typography.label, textAlign: 'center'},
});
