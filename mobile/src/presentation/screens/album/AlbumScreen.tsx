import React from 'react';
import {FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import {durationLabel} from '../../../domain/album/duration';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppState} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {StatusText} from '../../components/StatusText';
import {CoverArt} from '../../components/CoverArt';
import {PlayerBar} from '../player/PlayerBar';

/** Деталь альбома: треки открытого альбома, запуск/правка. */
export function AlbumScreen({
  albumId,
  onBack,
  onAdd,
  onOpenTrack,
}: {
  albumId: string;
  onBack: () => void;
  onAdd: () => void;
  onOpenTrack: (index: number) => void;
}) {
  const {queue, player, status, albums} = useAppState();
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
      </View>

      <FlatList
        data={queue}
        keyExtractor={(item, index) => `${item.path}-${index}`}
        contentContainerStyle={queue.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={
          <Text style={styles.muted}>
            Альбом пуст. Добавь трек кнопкой «+» — ссылкой, файлом через «Поделиться» или cookies.
          </Text>
        }
        renderItem={({item, index}) => {
          const isCurrent = player?.index === index;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => onOpenTrack(index)}
              style={[styles.row, isCurrent && styles.rowCurrent]}
            >
              <Text style={[styles.rowIndex, isCurrent && styles.rowIndexCurrent]}>
                {isCurrent && player?.isPlaying ? '▶' : index + 1}
              </Text>
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.rowMeta}>
                  {durationLabel(item)} · {item.eqPreset}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />

      <PlayerBar onAdd={onAdd} />
    </Screen>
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
  list: {paddingHorizontal: 12, paddingBottom: 12},
  emptyList: {flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  rowCurrent: {backgroundColor: colors.currentRow},
  rowIndex: {
    color: colors.textPlaceholder,
    width: 22,
    textAlign: 'center',
    fontSize: typography.label,
  },
  rowIndexCurrent: {color: colors.accent},
  rowBody: {flex: 1},
  rowTitle: {color: colors.textPrimary, fontSize: typography.body},
  rowMeta: {color: colors.textSecondary, fontSize: typography.tiny, marginTop: 2},
  muted: {color: colors.textSecondary, fontSize: typography.label, textAlign: 'center'},
});
