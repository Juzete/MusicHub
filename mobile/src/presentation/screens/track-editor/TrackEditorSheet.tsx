import React, {useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {seconds} from '../../../domain/album/duration';
import {EQ_BANDS, type EqBandKey, type EqBandValues} from '../../../domain/eq/bands';
import {EQ_MAX_DB, EQ_MIN_DB, EQ_STEP_DB, type EqPreset} from '../../../domain/eq/presets';
import {trimReset} from '../../../domain/trim/rules';
import {colors, sizes, spacing, type} from '../../../app/theme/tokens';
import {useAppSelector, useAppServices} from '../../../app/providers';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';
import {Chip} from '../../components/Chip';
import {Hint} from '../../components/Hint';
import {SegmentedTabs} from '../../components/SegmentedTabs';
import {VerticalSlider} from '../../components/VerticalSlider';
import {EqResponseGraph} from '../../components/EqResponseGraph';
import {WaveformTrim} from '../../components/WaveformTrim';
import type {EqPatch} from '../../../ports/player-port';

const TAB_ITEMS = [
  {key: 'trim', label: 'Трим'},
  {key: 'eq', label: 'Эквалайзер'},
];

const PRESETS: {key: EqPreset; label: string}[] = [
  {key: 'flat', label: 'Ровно'},
  {key: 'bass', label: 'Бас'},
  {key: 'vocal', label: 'Вокал'},
  {key: 'treble', label: 'Верх'},
];

function formatDb(value: number): string {
  return `${value > 0 ? '+' : ''}${value} дБ`;
}

function bandPatch(key: EqBandKey, value: number): EqPatch {
  switch (key) {
    case 'low':
      return {low: value};
    case 'lowMid':
      return {lowMid: value};
    case 'mid':
      return {mid: value};
    case 'high':
      return {high: value};
  }
}

/**
 * Редактор трека: одна высокая шторка с фиксированной шапкой и транспортом. Содержимое
 * вкладок прокручивается внутри, поэтому переключение «Трим ↔ Эквалайзер» не меняет высоту.
 */
export function TrackEditorSheet({index, onClose}: {index: number; onClose: () => void}) {
  const {playback, store} = useAppServices();
  const [tab, setTab] = useState('trim');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const queue = useAppSelector(state => state.queue);
  const loadedPath = useAppSelector(state =>
    state.player ? state.playingTracks[state.player.index]?.path : undefined,
  );
  const isPlaying = useAppSelector(state => state.player?.isPlaying === true);
  const previewIndex = useAppSelector(state => state.previewIndex);
  const trim = useAppSelector(state => state.trim);
  const eq = useAppSelector(state => state.eq);
  const waveform = useAppSelector(state => state.waveform);
  const track = queue[index];
  const trackLoaded = loadedPath !== undefined && loadedPath === track?.path;
  const isPreviewing = previewIndex === index && trackLoaded;
  const isPlayingTrack = trackLoaded && isPlaying;
  const durationMs = trim?.durationMs ?? track?.durationMs ?? 0;

  const togglePreview = async () => {
    const positionMs = store.getState().player?.positionMs ?? trim?.startMs ?? 0;
    if (isPlayingTrack || isPreviewing) {
      await playback.toggle();
      return;
    }
    await playback.previewTrackAt(index, positionMs);
  };

  const remove = async () => {
    await playback.removeTrack(index);
    onClose();
  };

  const eqBandValues: EqBandValues = {
    low: eq?.low ?? 0,
    lowMid: eq?.lowMid ?? 0,
    mid: eq?.mid ?? 0,
    high: eq?.high ?? 0,
  };

  return (
    <Sheet title={track?.title ?? 'Трек'} onClose={onClose} height="large">
      <SegmentedTabs items={TAB_ITEMS} active={tab} onChange={setTab} />
      <View style={styles.transport}>
        <View style={styles.transportButton}>
          <WideButton
            label={isPlayingTrack ? 'Пауза' : 'Прослушать'}
            variant="primary"
            onPress={togglePreview}
            disabled={!track}
          />
        </View>
        <TransportPosition
          positionMs={isPlayingTrack ? undefined : trim?.startMs}
          durationMs={durationMs}
        />
      </View>

      {tab === 'trim' ? (
        <>
          {trim ? (
            <>
              <WaveformWithPosition
                durationMs={trim.durationMs}
                onSeek={position => playback.previewTrackAt(index, position)}
                onCommit={(startMs, endMs) => playback.applyTrim({startMs, endMs})}
              />
              {waveform?.loading ? <Hint>Строю волну…</Hint> : null}
              {waveform?.error ? <Hint>Волна недоступна — обрезка всё равно работает.</Hint> : null}
              <Text style={styles.note}>
                Играет {seconds(trim.effectiveMs)} с из {seconds(trim.durationMs)}
                {trim.isCurrent ? ' · применяется сразу' : ''}
              </Text>
              <WideButton
                label="Сбросить трим"
                onPress={() => playback.applyTrim(trimReset(trim.durationMs))}
              />
            </>
          ) : (
            <Hint>Загрузка…</Hint>
          )}
        </>
      ) : (
        <>
          <EqResponseGraph values={eqBandValues} />
          <View style={styles.chipRow}>
            {PRESETS.map(preset => (
              <Chip
                key={preset.key}
                label={preset.label}
                active={eq?.preset === preset.key}
                onPress={() => playback.applyEq({preset: preset.key})}
              />
            ))}
          </View>
          <View style={styles.sliders}>
            {EQ_BANDS.map(band => {
              const value = eqBandValues[band.key];
              return (
                <View key={band.key} style={styles.band}>
                  <Text style={styles.db} numberOfLines={1}>
                    {formatDb(value)}
                  </Text>
                  <VerticalSlider
                    value={value}
                    min={EQ_MIN_DB}
                    max={EQ_MAX_DB}
                    step={EQ_STEP_DB}
                    height={sizes.slider}
                    accessibilityLabel={`Полоса ${band.label}`}
                    valueText={formatDb(value)}
                    onChange={next => playback.applyEq(bandPatch(band.key, next), {commit: false})}
                    onCommit={next => playback.applyEq(bandPatch(band.key, next))}
                  />
                  <Text style={styles.frequency} numberOfLines={1}>
                    {band.label}
                  </Text>
                </View>
              );
            })}
          </View>
          {eq && !eq.available && (
            <Hint>
              На этом устройстве нет аудиоэффектов: настройки сохранятся, но звук не изменится.
            </Hint>
          )}
        </>
      )}

      {confirmRemove ? (
        <View style={styles.confirm}>
          <Hint>Трек будет убран из этого альбома. Файл останется в библиотеке.</Hint>
          <View style={styles.confirmRow}>
            <View style={styles.flex}>
              <WideButton label="Отмена" onPress={() => setConfirmRemove(false)} />
            </View>
            <View style={styles.flex}>
              <WideButton label="Убрать" variant="danger" onPress={remove} />
            </View>
          </View>
        </View>
      ) : (
        <WideButton label="Удалить трек" variant="ghost" onPress={() => setConfirmRemove(true)} />
      )}
    </Sheet>
  );
}

/** Подпись времени обновляется независимо от остального редактора. */
function TransportPosition({positionMs, durationMs}: {positionMs?: number; durationMs: number}) {
  const livePosition = useAppSelector(state => state.player?.positionMs ?? 0);
  const current = positionMs ?? livePosition;
  return (
    <View style={styles.positionSlot}>
      <Text style={styles.position} numberOfLines={1}>
        {seconds(current)} / {seconds(durationMs)} с
      </Text>
    </View>
  );
}

/** Playhead волны подписан на позицию отдельно, чтобы тик не перерисовывал вкладки и ползунки. */
function WaveformWithPosition({
  durationMs,
  onSeek,
  onCommit,
}: {
  durationMs: number;
  onSeek: (positionMs: number) => void;
  onCommit: (startMs: number, endMs: number) => void;
}) {
  const trim = useAppSelector(state => state.trim);
  const waveform = useAppSelector(state => state.waveform);
  const positionMs = useAppSelector(state => state.player?.positionMs ?? state.trim?.startMs ?? 0);
  if (!trim) {
    return null;
  }
  return (
    <WaveformTrim
      peaks={waveform?.peaks ?? []}
      durationMs={durationMs}
      startMs={trim.startMs}
      endMs={trim.endMs}
      positionMs={positionMs}
      onSeek={onSeek}
      onCommit={onCommit}
    />
  );
}

const styles = StyleSheet.create({
  confirm: {gap: spacing.sm},
  confirmRow: {flexDirection: 'row', gap: spacing.sm},
  flex: {flex: 1},
  transport: {flexDirection: 'row', alignItems: 'center', gap: spacing.md, height: sizes.touch},
  transportButton: {flex: 1},
  positionSlot: {width: 108, alignItems: 'flex-end'},
  position: {
    ...type.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  note: {...type.caption, color: colors.textMuted},
  chipRow: {flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap'},
  sliders: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    paddingTop: spacing.xs,
  },
  band: {alignItems: 'center', gap: spacing.xs, flex: 1},
  db: {
    ...type.caption,
    color: colors.textPrimary,
    fontWeight: '600',
    width: 64,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  frequency: {
    ...type.micro,
    color: colors.textMuted,
    width: 64,
    textAlign: 'center',
  },
});
