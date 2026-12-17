import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, radius, spacing, type} from '../../../app/theme/tokens';
import {useAppSelector} from '../../../app/providers';
import {Sheet} from '../../components/Sheet';
import {Hint} from '../../components/Hint';
import {CoverArt} from '../../components/CoverArt';
import {Icon} from '../../components/Icon';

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
  const albums = useAppSelector(state => state.albums);
  const albumCounts = useAppSelector(state => state.albumCounts);

  return (
    <Sheet title={title} onClose={onClose} height="large">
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
            style={({pressed}) => [styles.row, pressed && styles.pressed]}
          >
            <CoverArt
              seed={album.id}
              title={album.title}
              size={44}
              color={album.coverColor}
              imageUri={album.coverPath}
              rounded={radius.md}
            />
            <View style={styles.body}>
              <Text style={styles.title} numberOfLines={1}>
                {album.title}
              </Text>
              <Text style={styles.meta}>{albumCounts[album.id] ?? 0} тр.</Text>
            </View>
            <Icon name="chevronRight" size={18} color={colors.textMuted} />
          </Pressable>
        ))
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  pressed: {opacity: 0.7},
  body: {flex: 1, minWidth: 0},
  title: {...type.body, color: colors.textPrimary},
  meta: {...type.caption, color: colors.textMuted, marginTop: 1},
});
