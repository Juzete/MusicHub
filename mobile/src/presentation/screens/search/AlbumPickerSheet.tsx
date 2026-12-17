import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppState} from '../../../app/providers';
import {Sheet} from '../../components/Sheet';
import {Hint} from '../../components/Hint';
import {CoverArt} from '../../components/CoverArt';

/** Выбор альбома назначения: для треков из поиска и для файла/ссылки из «Поделиться». */
export function AlbumPickerSheet({
  onClose,
  onPick,
  title = 'В альбом',
  hint = 'Выберите альбом, в который хотите добавить треки.',
}: {
  onClose: () => void;
  onPick: (albumId: string) => void;
  title?: string;
  hint?: string;
}) {
  const {albums, albumCounts} = useAppState();

  return (
    <Sheet title={title} onClose={onClose}>
      <Hint>{hint}</Hint>
      {albums.length === 0 ? (
        <Hint>Альбомов пока нет — создайте первый на главной.</Hint>
      ) : (
        albums.map(album => (
          <Pressable
            key={album.id}
            accessibilityRole="button"
            accessibilityLabel={album.title}
            onPress={() => onPick(album.id)}
            style={styles.row}
          >
            <CoverArt
              seed={album.id}
              title={album.title}
              size={40}
              color={album.coverColor}
              imageUri={album.coverPath}
            />
            <View style={styles.body}>
              <Text style={styles.title} numberOfLines={1}>
                {album.title}
              </Text>
              <Text style={styles.meta}>{albumCounts[album.id] ?? 0} тр.</Text>
            </View>
          </Pressable>
        ))
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
  },
  body: {flex: 1},
  title: {color: colors.textPrimary, fontSize: typography.body},
  meta: {color: colors.textSecondary, fontSize: typography.tiny, marginTop: 2},
});
