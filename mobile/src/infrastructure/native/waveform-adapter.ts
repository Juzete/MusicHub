import type {WaveformPort} from '../../ports/waveform-port';
import {nativeCall} from '../errors';

export type WaveformNative = {
  waveform: (path: string, buckets: number) => Promise<number[]>;
};

export function createWaveformAdapter(native?: WaveformNative): WaveformPort {
  return {
    available: native != null,
    peaks: async (path, buckets) => {
      if (!native || buckets <= 0) {
        return [];
      }
      const raw = await nativeCall('WAVEFORM_FAILED', () => native.waveform(path, buckets));
      if (!Array.isArray(raw)) {
        return [];
      }
      return raw
        .slice(0, buckets)
        .map(value =>
          typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0,
        );
    },
  };
}
