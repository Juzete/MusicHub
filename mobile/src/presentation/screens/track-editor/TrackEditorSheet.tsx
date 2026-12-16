import React, {useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {seconds} from '../../../domain/album/duration';
import {EQ_BANDS, type EqBandKey, type EqBandValues} from '../../../domain/eq/bands';
import {EQ_MAX_DB, EQ_MIN_DB, EQ_STEP_DB, type EqPreset} from '../../../domain/eq/presets';
import {trimReset} from '../../../domain/trim/rules';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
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

export function TrackEditorSheet({index, onClose}: {index: number; onClose: () => void}) {
  const {queue, eq, trim, waveform, player, playingTracks, previewIndex} = useAppState();
  const {playback} = useAppServices();
  const [tab, setTab] = useState('trim');
  const track = queue[index];
  const loadedTrackPath = player ? playingTracks[player.index]?.path : undefined;
  const trackLoaded = player != null && loadedTrackPath === track?.path;
  const isPreviewing = previewIndex === index && trackLoaded;
  const isPlayingTrack = trackLoaded && player?.isPlaying === true;
  const positionMs = trackLoaded ? player?.positionMs ?? 0 : trim?.startMs ?? 0;

  const togglePreview = async () => {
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
    <Sheet title={track?.title ?? 'Трек'} onClose={onClose}>
      <SegmentedTabs items={TAB_ITEMS} active={tab} onChange={setTab} />
      <View style={styles.transport}>
        <WideButton
          label={isPlayingTrack ? 'Пауза' : 'Прослушать'}
          variant="primary"
          onPress={togglePreview}
          disabled={!track}
        />
        <Text style={styles.position}>
          {seconds(positionMs)} / {seconds(trim?.durationMs ?? track?.durationMs ?? 0)} с
        </Text>
      </View>

      {tab === 'trim' ? (
        <>
          {trim ? (
            <>
              <WaveformTrim
                peaks={waveform?.peaks ?? []}
                durationMs={trim.durationMs}
                startMs={trim.startMs}
                endMs={trim.endMs}
                positionMs={positionMs}
                onSeek={position => playback.previewTrackAt(index, position)}
                onCommit={(startMs, endMs) => playback.applyTrim({startMs, endMs})}
              />
              {waveform?.loading ? <Hint>Строю волну…</Hint> : null}
              {waveform?.error ? <Hint>Волна недоступна — обрезка всё равно работает.</Hint> : null}
              <Hint>
                Играет {seconds(trim.effectiveMs)} с из {seconds(trim.durationMs)}
                {trim.isCurrent ? ' · применяется сразу' : ''}
              </Hint>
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
                  <Text style={styles.db}>{formatDb(value)}</Text>
                  <VerticalSlider
                    value={value}
                    min={EQ_MIN_DB}
                    max={EQ_MAX_DB}
                    step={EQ_STEP_DB}
                    accessibilityLabel={`Полоса ${band.label}`}
                    valueText={formatDb(value)}
                    onChange={next => playback.applyEq(bandPatch(band.key, next), {commit: false})}
                    onCommit={next => playback.applyEq(bandPatch(band.key, next))}
                  />
                  <Text style={styles.frequency}>{band.label}</Text>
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

      <WideButton label="Удалить трек" variant="danger" onPress={remove} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  transport: {flexDirection: 'row', alignItems: 'center', gap: 12},
  position: {color: colors.textSecondary, fontSize: typography.caption},
  chipRow: {flexDirection: 'row', gap: 8, flexWrap: 'wrap'},
  sliders: {flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end'},
  band: {alignItems: 'center', gap: 6, flex: 1},
  db: {color: colors.textPrimary, fontSize: typography.tiny, fontWeight: '600'},
  frequency: {color: colors.textSecondary, fontSize: typography.tiny},
});
