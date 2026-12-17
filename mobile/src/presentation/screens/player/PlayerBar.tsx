import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {seconds} from '../../../domain/album/duration';
import {colors, radius, spacing, type} from '../../../app/theme/tokens';
import {useAppSelector, useAppServices} from '../../../app/providers';
import {CoverArt} from '../../components/CoverArt';
import {Icon} from '../../components/Icon';
import {IconButton} from '../../components/IconButton';

/** Подпись позиции вынесена в отдельный подписчик: тик времени не перерисовывает полосу. */
function Position() {
  const positionMs = useAppSelector(state => state.player?.positionMs ?? 0);
  return (
    <Text style={styles.meta} numberOfLines={1}>
      {seconds(positionMs)} с
    </Text>
  );
}

export function PlayerBar({onAdd, onOpen}: {onAdd?: () => void; onOpen: () => void}) {
  const insets = useSafeAreaInsets();
  const {playback} = useAppServices();
  const isPlaying = useAppSelector(state => state.player?.isPlaying ?? false);
  const track = useAppSelector(state => state.playingTracks[state.player?.index ?? 0] ?? null);
  const title = useAppSelector(state => state.player?.title ?? '');
  const albumTitle = useAppSelector(
    state => state.albums.find(album => album.id === state.playingAlbumId)?.title ?? '',
  );

  return (
    <View style={[styles.bar, {paddingBottom: Math.max(insets.bottom, spacing.sm)}]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Открыть плеер"
        onPress={onOpen}
        style={styles.nowPlaying}
      >
        <CoverArt
          seed={track?.path ?? 'empty-player'}
          title={(track?.title ?? albumTitle) || '♪'}
          size={44}
          color={track?.coverColor}
          imageUri={track?.coverPath}
          rounded={radius.md}
        />
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={1}>
            {title || 'Альбом не запущен'}
          </Text>
          {track || title ? (
            <Position />
          ) : (
            <Text style={styles.meta} numberOfLines={1}>
              Выбери трек в альбоме
            </Text>
          )}
        </View>
        <Icon name="chevronRight" size={18} color={colors.textMuted} />
      </Pressable>
      <IconButton
        icon={isPlaying ? 'pause' : 'play'}
        label={isPlaying ? 'Пауза' : 'Играть'}
        tone="primary"
        size={40}
        onPress={() => playback.toggle()}
      />
      {onAdd ? (
        <IconButton icon="plus" label="Добавить трек" tone="plain" size={40} onPress={onAdd} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  nowPlaying: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minWidth: 0},
  copy: {flex: 1, minWidth: 0},
  title: {...type.labelStrong, color: colors.textPrimary},
  meta: {...type.caption, color: colors.textMuted, marginTop: 1},
});
