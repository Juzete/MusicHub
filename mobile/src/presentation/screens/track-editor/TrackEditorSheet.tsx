import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {seconds} from '../../../domain/album/duration';
import {eqStep} from '../../../domain/eq/presets';
import {
  trimReset,
  trimStepEndMinus,
  trimStepEndPlus,
  trimStepStartMinus,
  trimStepStartPlus,
} from '../../../domain/trim/rules';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
import {Sheet} from '../../components/Sheet';
import {Stepper} from '../../components/Stepper';
import {Chip} from '../../components/Chip';
import {Hint} from '../../components/Hint';
import {WideButton} from '../../components/WideButton';

const PRESETS = [
  {key: 'flat', label: 'Ровно'},
  {key: 'bass', label: 'Бас'},
  {key: 'vocal', label: 'Вокал'},
  {key: 'treble', label: 'Верх'},
];

const BANDS: {key: 'low' | 'mid' | 'high'; label: string}[] = [
  {key: 'low', label: 'Низ'},
  {key: 'mid', label: 'Середина'},
  {key: 'high', label: 'Верх'},
];

export function TrackEditorSheet({index, onClose}: {index: number; onClose: () => void}) {
  const {queue, eq, trim} = useAppState();
  const {playback} = useAppServices();
  const track = queue[index];

  const remove = async () => {
    await playback.removeTrack(index);
    onClose();
  };

  return (
    <Sheet title={track?.title ?? 'Трек'} onClose={onClose}>
      <Text style={styles.label}>Трим</Text>
      {trim ? (
        <>
          <Stepper
            label="Начало"
            value={`${seconds(trim.startMs)} с`}
            onMinus={() => playback.applyTrim({startMs: trimStepStartMinus(trim.startMs)})}
            onPlus={() =>
              playback.applyTrim({startMs: trimStepStartPlus(trim.startMs, trim.endMs)})
            }
          />
          <Stepper
            label="Конец"
            value={`${seconds(trim.endMs)} с`}
            onMinus={() => playback.applyTrim({endMs: trimStepEndMinus(trim.startMs, trim.endMs)})}
            onPlus={() => playback.applyTrim({endMs: trimStepEndPlus(trim.endMs, trim.durationMs)})}
          />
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

      <Text style={styles.label}>Эквалайзер</Text>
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
      {BANDS.map(band => (
        <Stepper
          key={band.key}
          label={band.label}
          value={`${(eq?.[band.key] ?? 0) > 0 ? '+' : ''}${eq?.[band.key] ?? 0} дБ`}
          onMinus={() => playback.applyEq({[band.key]: eqStep(eq?.[band.key] ?? 0, -3)})}
          onPlus={() => playback.applyEq({[band.key]: eqStep(eq?.[band.key] ?? 0, 3)})}
        />
      ))}
      {eq && !eq.available && (
        <Hint>
          На этом устройстве нет аудиоэффектов: настройки сохранятся, но звук не изменится.
        </Hint>
      )}

      <WideButton label="Удалить трек" variant="danger" onPress={remove} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: {
    color: colors.textSecondary,
    fontSize: typography.tiny,
    textTransform: 'uppercase',
    marginTop: 14,
  },
  chipRow: {flexDirection: 'row', gap: 8, flexWrap: 'wrap'},
});
