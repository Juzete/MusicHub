import React from 'react';
import {FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import type {Album} from '../../../domain/album/types';
import {colors, radius, sizes, spacing, type} from '../../../app/theme/tokens';
import {useAppSelector} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {CoverArt} from '../../components/CoverArt';
import {IconButton} from '../../components/IconButton';
import {WideButton} from '../../components/WideButton';
import {PlayerBar} from '../player/PlayerBar';

const H_PADDING = spacing.xl;
const GAP = spacing.md;

/** Главная: один вход в библиотеку, без лишних панелей и строк состояния под шапкой. */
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
  const {width} = useWindowDimensions();
  const albums = useAppSelector(state => state.albums);
  const albumCounts = useAppSelector(state => state.albumCounts);
  const tileWidth = Math.floor((width - H_PADDING * 2 - GAP) / 2);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>БИБЛИОТЕКА</Text>
          <Text style={styles.appTitle}>Моя музыка</Text>
        </View>
        <View style={styles.headerActions}>
          <IconButton icon="search" label="Поиск" tone="plain" onPress={onSearch} />
          <IconButton icon="plus" label="Создать альбом" tone="primary" onPress={onCreateAlbum} />
        </View>
      </View>

      <FlatList
        data={albums}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={[styles.list, albums.length === 0 && styles.emptyList]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Нет альбомов</Text>
            <Text style={styles.muted}>
              Создай первый альбом и добавь в него треки: ссылкой, файлом или видео.
            </Text>
            <View style={styles.emptyAction}>
              <WideButton label="Создать альбом" variant="primary" onPress={onCreateAlbum} />
            </View>
          </View>
        }
        renderItem={({item}) => (
          <AlbumTile
            album={item}
            trackCount={albumCounts[item.id] ?? 0}
            width={tileWidth}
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
  width,
  onPress,
}: {
  album: Album;
  trackCount: number;
  width: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={album.title}
      onPress={onPress}
      style={({pressed}) => [{width}, pressed && styles.pressed]}
    >
      <CoverArt
        seed={album.id}
        title={album.title}
        fill
        color={album.coverColor}
        imageUri={album.coverPath}
        rounded={radius.lg}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: H_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  headerCopy: {flex: 1, minWidth: 0},
  eyebrow: {...type.micro, color: colors.textMuted, letterSpacing: 1.2, marginBottom: 2},
  appTitle: {...type.display, color: colors.textPrimary},
  headerActions: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
  list: {paddingHorizontal: H_PADDING, paddingBottom: spacing.xl, gap: spacing.xl},
  gridRow: {gap: GAP},
  pressed: {opacity: 0.74},
  tileTitle: {...type.bodyStrong, color: colors.textPrimary, marginTop: spacing.sm},
  tileMeta: {...type.caption, color: colors.textMuted, marginTop: 2},
  emptyList: {flexGrow: 1, justifyContent: 'center'},
  emptyBox: {alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg},
  emptyTitle: {...type.title, color: colors.textPrimary},
  muted: {...type.label, color: colors.textSecondary, textAlign: 'center'},
  emptyAction: {marginTop: spacing.md, minWidth: 220, minHeight: sizes.touch},
});
