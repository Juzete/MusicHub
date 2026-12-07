import React from 'react';
import {FlatList, Pressable, StyleSheet, Text, View} from 'react-native';
import {durationLabel} from '../../../domain/album/duration';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppState} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {StatusText} from '../../components/StatusText';
import {PlayerBar} from '../player/PlayerBar';

export function AlbumScreen({
  onAdd,
  onOpenTrack,
}: {
  onAdd: () => void;
  onOpenTrack: (index: number) => void;
}) {
  const {album, player, status} = useAppState();

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.appTitle}>Juzete MusicHub</Text>
        <StatusText status={status} />
      </View>

      <FlatList
        data={album}
        keyExtractor={(item, index) => `${item.path}-${index}`}
        contentContainerStyle={album.length === 0 ? styles.emptyList : styles.list}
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
  header: {paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8},
  appTitle: {color: colors.textPrimary, fontSize: typography.title, fontWeight: '700'},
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
  rowMeta: {
    color: colors.textSecondary,
    fontSize: typography.tiny,
    marginTop: 2,
  },
  muted: {color: colors.textSecondary, fontSize: typography.label, textAlign: 'center'},
});
