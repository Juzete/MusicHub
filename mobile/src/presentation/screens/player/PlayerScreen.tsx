import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Animated,
  BackHandler,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {seconds} from '../../../domain/album/duration';
import {albumTint} from '../../../app/theme/album-tint';
import {colors, motion, radius, sizes, spacing, type} from '../../../app/theme/tokens';
import {absoluteFill} from '../../../app/theme/layout';
import {useAppSelector, useAppServices} from '../../../app/providers';
import {CoverArt} from '../../components/CoverArt';
import {IconButton} from '../../components/IconButton';
import {useReducedMotion} from '../../hooks/useReducedMotion';

/** Полноэкранный плеер — продолжение мини-плеера, а не отдельный экран навигации. */
export function PlayerScreen({onClose}: {onClose: () => void}) {
  const insets = useSafeAreaInsets();
  const {playback} = useAppServices();
  const {width, height} = useWindowDimensions();
  const appear = useRef(new Animated.Value(0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();

  const isPlaying = useAppSelector(state => state.player?.isPlaying ?? false);
  const index = useAppSelector(state => state.player?.index ?? 0);
  const playlists = useAppSelector(state =>
    state.playingTracks.length > 0 ? state.playingTracks : state.queue,
  );
  const track = playlists[index];
  const album = useAppSelector(state =>
    state.albums.find(item => item.id === state.playingAlbumId),
  );
  const durationMs = useAppSelector(
    state =>
      state.player?.effectiveDurationMs ??
      (state.playingTracks.length > 0 ? state.playingTracks : state.queue)[state.player?.index ?? 0]
        ?.durationMs ??
      0,
  );
  const tint = albumTint(track?.coverColor ?? album?.coverColor);
  const coverSize = Math.max(160, Math.min(width - 80, height * 0.36, 320));
  const trimmed = track != null && ((track.trimStartMs ?? 0) > 0 || (track.trimEndMs ?? 0) > 0);

  useEffect(() => {
    if (reduced) {
      appear.setValue(1);
      return;
    }
    Animated.spring(appear, {
      toValue: 1,
      useNativeDriver: true,
      stiffness: motion.spring.stiffness,
      damping: motion.spring.damping,
    }).start();
  }, [appear, reduced]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [onClose]);

  const translateY = appear.interpolate({inputRange: [0, 1], outputRange: [48, 0]});

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          gesture.dy > 12 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_event, gesture) => dragY.setValue(Math.max(0, gesture.dy)),
        onPanResponderRelease: (_event, gesture) => {
          if (gesture.dy > 120) {
            onClose();
            return;
          }
          Animated.spring(dragY, {
            toValue: 0,
            useNativeDriver: true,
            stiffness: motion.spring.stiffness,
            damping: motion.spring.damping,
          }).start();
        },
        onPanResponderTerminate: () => dragY.setValue(0),
      }),
    [dragY, onClose],
  );

  return (
    <Animated.View
      {...pan.panHandlers}
      accessibilityViewIsModal
      style={[
        styles.root,
        {
          backgroundColor: tint.base,
          opacity: appear,
          transform: [{translateY: Animated.add(translateY, dragY)}],
        },
      ]}
    >
      <View style={[styles.glow, {backgroundColor: tint.strong}]} />
      <View style={styles.scrim} />
      <View style={{paddingTop: insets.top}}>
        <View style={styles.topBar}>
          <IconButton icon="chevronDown" label="Свернуть" tone="plain" onPress={onClose} />
          <Text style={styles.context} numberOfLines={1}>
            {album?.title ?? 'Плеер'}
          </Text>
          <View style={styles.topSpacer} />
        </View>
      </View>

      <View style={[styles.body, {paddingBottom: Math.max(insets.bottom, spacing.xl)}]}>
        <View style={styles.coverWrap}>
          <CoverArt
            seed={track?.path ?? album?.id ?? 'cover'}
            title={track?.title ?? album?.title ?? '♪'}
            size={coverSize}
            color={track?.coverColor ?? album?.coverColor}
            imageUri={track?.coverPath ?? album?.coverPath}
            rounded={radius.xl + 4}
          />
        </View>

        <View style={styles.titleSlot}>
          <Text style={styles.title} numberOfLines={2}>
            {track?.title ?? 'Ничего не играет'}
          </Text>
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {album?.title ?? ' '}
        </Text>
        <Text style={styles.trim} numberOfLines={1}>
          {trimmed && track
            ? `Окно ${seconds(track.trimStartMs ?? 0)}–${seconds(track.trimEndMs ?? 0)} с`
            : ' '}
        </Text>

        <View style={styles.seekArea}>
          <SeekBar durationMs={durationMs} onSeek={playback.seek} />
          <View style={styles.times}>
            <PositionLabel />
            <Text style={[styles.time, styles.duration]} numberOfLines={1}>
              {seconds(durationMs)}
            </Text>
          </View>
        </View>

        <View style={styles.controls}>
          <IconButton
            icon="prev"
            label="Предыдущий"
            tone="plain"
            size={sizes.transportSmall}
            onPress={() => playback.previous()}
          />
          <IconButton
            icon={isPlaying ? 'pause' : 'play'}
            label={isPlaying ? 'Пауза' : 'Играть'}
            tone="primary"
            size={sizes.transport}
            onPress={() => playback.toggle()}
          />
          <IconButton
            icon="next"
            label="Следующий"
            tone="plain"
            size={sizes.transportSmall}
            onPress={() => playback.next()}
          />
        </View>
      </View>
    </Animated.View>
  );
}

/** Тик позиции перерисовывает только подпись, а не весь плеер. */
function PositionLabel() {
  const positionMs = useAppSelector(state => state.player?.positionMs ?? 0);
  return (
    <Text style={[styles.time, styles.position]} numberOfLines={1}>
      {seconds(positionMs)}
    </Text>
  );
}

function SeekBar({durationMs, onSeek}: {durationMs: number; onSeek: (positionMs: number) => void}) {
  const positionMs = useAppSelector(state => state.player?.positionMs ?? 0);
  const [width, setWidth] = useState(0);
  const ratio = durationMs > 0 ? Math.max(0, Math.min(1, positionMs / durationMs)) : 0;

  return (
    <Pressable
      accessibilityRole="adjustable"
      accessibilityLabel="Перемотка"
      accessibilityValue={{
        min: 0,
        max: Math.round(durationMs / 1000),
        now: Math.round(positionMs / 1000),
        text: seconds(positionMs),
      }}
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
      <View
        pointerEvents="none"
        style={[styles.seekThumb, {left: Math.max(0, Math.round(ratio * width) - 5)}]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {...absoluteFill, zIndex: 40, elevation: 40},
  glow: {position: 'absolute', left: -80, right: -80, top: -120, height: 460, borderRadius: 400},
  scrim: {...absoluteFill, backgroundColor: 'rgba(6,7,9,0.22)'},
  topBar: {
    height: sizes.header,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  context: {...type.caption, color: colors.textSecondary, flex: 1, textAlign: 'center'},
  topSpacer: {width: sizes.iconButton},
  body: {flex: 1, alignItems: 'center', paddingHorizontal: spacing.xxl},
  coverWrap: {
    marginTop: spacing.sm,
    borderRadius: radius.xl + 4,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 28,
    shadowOffset: {width: 0, height: 16},
    elevation: 16,
  },
  titleSlot: {minHeight: 64, justifyContent: 'center', marginTop: spacing.xl},
  title: {...type.title, color: colors.textPrimary, textAlign: 'center'},
  subtitle: {...type.label, color: colors.textSecondary, marginTop: 2, textAlign: 'center'},
  trim: {...type.micro, color: colors.accent, marginTop: 4, textAlign: 'center'},
  seekArea: {width: '100%', marginTop: spacing.lg},
  seekTrack: {height: 24, justifyContent: 'center'},
  seekFill: {
    position: 'absolute',
    left: 0,
    top: 10,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  seekThumb: {
    position: 'absolute',
    top: 7,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.textPrimary,
  },
  times: {flexDirection: 'row', justifyContent: 'space-between', marginTop: 2},
  time: {
    ...type.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  position: {width: 44},
  duration: {width: 44, textAlign: 'right'},
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxl + spacing.xs,
    height: sizes.transport,
    marginTop: spacing.xl,
  },
});
