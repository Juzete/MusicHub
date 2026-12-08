import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {seconds} from '../../../domain/album/duration';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
import {Screen} from '../../components/Screen';
import {CoverArt} from '../../components/CoverArt';

/** Полноэкранный плеер (S3/S6): обложка и цвет трека, прогресс с перемоткой, prev/play/next. */
export function PlayerScreen({onClose}: {onClose: () => void}) {
  const {player, queue, playingTracks, albums, playingAlbumId} = useAppState();
  const {playback} = useAppServices();
  const {width} = useWindowDimensions();

  const tracks = playingTracks.length > 0 ? playingTracks : queue;
  const track = player ? tracks[player.index] : tracks[0];
  const album = albums.find(item => item.id === playingAlbumId);
  const tint = track?.coverColor ?? album?.coverColor ?? colors.surfaceRaised;
  const durationMs = player?.effectiveDurationMs ?? track?.durationMs ?? 0;
  const positionMs = player?.positionMs ?? 0;
  const coverSize = Math.min(width - 80, 300);
  const trimmed = track != null && ((track.trimStartMs ?? 0) > 0 || (track.trimEndMs ?? 0) > 0);

  return (
    <View style={styles.root}>
      <View style={[StyleSheet.absoluteFill, {backgroundColor: tint}]} />
      <View style={[StyleSheet.absoluteFill, styles.scrim]} />
      <Screen style={styles.transparent}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Свернуть"
            onPress={onClose}
            style={styles.iconButton}
          >
            <Text style={styles.closeLabel}>⌄</Text>
          </Pressable>
          <Text style={styles.albumName} numberOfLines={1}>
            {album?.title ?? 'Плеер'}
          </Text>
          <View style={styles.iconButton} />
        </View>

        <View style={styles.body}>
          <CoverArt
            seed={track?.path ?? album?.id ?? 'cover'}
            title={track?.title ?? album?.title ?? '♪'}
            size={coverSize}
            color={track?.coverColor ?? album?.coverColor}
            imageUri={track?.coverPath ?? album?.coverPath}
          />
          <Text style={styles.title} numberOfLines={2}>
            {track?.title ?? 'Ничего не играет'}
          </Text>
          {album ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {album.title}
            </Text>
          ) : null}
          {trimmed && track ? (
            <Text style={styles.trim}>
              Окно {seconds(track.trimStartMs ?? 0)}–{seconds(track.trimEndMs ?? 0)} с
            </Text>
          ) : null}

          <SeekBar positionMs={positionMs} durationMs={durationMs} onSeek={playback.seek} />
          <View style={styles.times}>
            <Text style={styles.time}>{seconds(positionMs)}</Text>
            <Text style={styles.time}>{seconds(durationMs)}</Text>
          </View>

          <View style={styles.controls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Предыдущий"
              onPress={() => playback.previous()}
              style={styles.iconButton}
            >
              <Text style={styles.controlLabel}>⏮</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={player?.isPlaying ? 'Пауза' : 'Играть'}
              onPress={() => playback.toggle()}
              style={styles.playButton}
            >
              <Text style={styles.playLabel}>{player?.isPlaying ? '❚❚' : '▶'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Следующий"
              onPress={() => playback.next()}
              style={styles.iconButton}
            >
              <Text style={styles.controlLabel}>⏭</Text>
            </Pressable>
          </View>
        </View>
      </Screen>
    </View>
  );
}

function SeekBar({
  positionMs,
  durationMs,
  onSeek,
}: {
  positionMs: number;
  durationMs: number;
  onSeek: (positionMs: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const ratio = durationMs > 0 ? Math.max(0, Math.min(1, positionMs / durationMs)) : 0;

  return (
    <View
      style={styles.seekTrack}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderRelease={event => {
        if (durationMs <= 0 || width <= 0) {
          return;
        }
        const value = Math.max(0, Math.min(1, event.nativeEvent.locationX / width));
        onSeek(Math.round(value * durationMs));
      }}
    >
      <View style={[styles.seekFill, {width: `${Math.round(ratio * 100)}%`}]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: colors.background},
  transparent: {backgroundColor: 'transparent'},
  scrim: {backgroundColor: 'rgba(10,10,12,0.62)'},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  albumName: {
    color: colors.textSecondary,
    fontSize: typography.caption,
    flex: 1,
    textAlign: 'center',
  },
  iconButton: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  closeLabel: {color: colors.textPrimary, fontSize: 26, lineHeight: 30},
  body: {flex: 1, alignItems: 'center', paddingHorizontal: 28, paddingVertical: 20},
  title: {
    color: colors.textPrimary,
    fontSize: typography.heading,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 24,
  },
  subtitle: {color: colors.textSecondary, fontSize: typography.label, marginTop: 4},
  trim: {color: colors.accent, fontSize: typography.tiny, marginTop: 6},
  seekTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.22)',
    width: '100%',
    marginTop: 24,
    overflow: 'hidden',
  },
  seekFill: {height: 6, backgroundColor: colors.accent},
  times: {flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 6},
  time: {color: colors.textSecondary, fontSize: typography.tiny},
  controls: {flexDirection: 'row', alignItems: 'center', gap: 28, marginTop: 24},
  playButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playLabel: {color: colors.textPrimary, fontSize: 26, fontWeight: '700'},
  controlLabel: {color: colors.textPrimary, fontSize: 30},
});
